import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { AiConfig, Position, ToastMessage, UiPreferences } from '../types/fishbone';
import { useFishboneStore } from '../hooks/useFishboneStore';
import {
  useCtrlSelection,
  type SelectionCapturePayload,
} from '../hooks/useCtrlSelection';
import {
  extractConversationMessages,
  getConversationFingerprint,
  isAiCurrentlyStreaming,
} from '../utils/domAdapter';
import {
  requestAiExtractStages,
  requestAiGenerateReport,
} from '../utils/aiClient';
import { exportReportToDocx } from '../utils/docxExporter';
import { matchBestStageForSelection } from '../utils/stageMatcher';
import {
  AI_CONFIG_KEY,
  getDefaultAiConfig,
  getDefaultUiPreferences,
  loadAiConfig,
  loadUiPreferences,
  pruneExpiredSessions,
  saveAiConfig,
  saveUiPreferences,
} from '../utils/storage';
import { FloatingBall } from './components/FloatingBall';
import { FishbonePanel } from './components/FishbonePanel';
import { SelectionToast } from './components/SelectionToast';

interface AppProps {
  hostElementId: string;
}

export const App: React.FC<AppProps> = ({ hostElementId }) => {
  const [prefs, setPrefs] = useState<UiPreferences>(() => getDefaultUiPreferences());
  const [aiConfig, setAiConfig] = useState<AiConfig>(() => getDefaultAiConfig());
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isExtractingStages, setIsExtractingStages] = useState(false);
  const [isExportingWord, setIsExportingWord] = useState(false);
  const [postExportPrompt, setPostExportPrompt] = useState<{
    fileName: string;
    sessionKey: string;
  } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toastDurationRef = useRef<number>(3000);

  // Pause URL polling when fishbone is closed so idle chat tabs experience zero lag
  const {
    sessionKey,
    data,
    setActiveStage,
    addStage,
    renameStage,
    deleteStage,
    addItemToStage,
    deleteItem,
    moveItem,
    clearAllItems,
    deleteCurrentSession,
    applyAiStages,
  } = useFishboneStore({ enabled: prefs.visible });

  const dataRef = useRef(data);
  dataRef.current = data;

  const aiConfigRef = useRef(aiConfig);
  aiConfigRef.current = aiConfig;

  const busyRef = useRef({ extracting: false, exporting: false });
  busyRef.current = {
    extracting: isExtractingStages,
    exporting: isExportingWord,
  };

  const scheduleToastDismiss = useCallback((durationMs: number) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastDurationRef.current = durationMs;
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  const pauseToastTimer = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }, []);

  const resumeToastTimer = useCallback(() => {
    scheduleToastDismiss(2200);
  }, [scheduleToastDismiss]);

  const showToast = useCallback(
    (
      text: string,
      type: ToastMessage['type'] = 'success',
      options?: {
        coords?: { x: number; y: number };
        durationMs?: number;
        captureMeta?: ToastMessage['captureMeta'];
      },
    ) => {
      setToast({
        id: Date.now(),
        text,
        type,
        x: options?.coords?.x,
        y: options?.coords?.y,
        captureMeta: options?.captureMeta,
      });
      scheduleToastDismiss(
        options?.durationMs ?? (options?.captureMeta ? 4200 : 2800),
      );
    },
    [scheduleToastDismiss],
  );

  useEffect(() => {
    let mounted = true;
    void loadUiPreferences().then((loaded) => {
      if (mounted) setPrefs(loaded);
    });
    void loadAiConfig().then((loaded) => {
      if (mounted) setAiConfig(loaded);
    });
    // Throttled (12h) automatic cleanup of fishbone sessions untouched for > 30 days
    void pruneExpiredSessions().then(({ removedSessionKeys }) => {
      if (
        mounted &&
        removedSessionKeys.includes(dataRef.current.sessionKey)
      ) {
        void deleteCurrentSession();
      }
    });

    if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
      const listener = (
        changes: { [key: string]: chrome.storage.StorageChange },
        areaName: string,
      ) => {
        if (areaName !== 'local') return;
        if (changes.fishbone_ui_prefs?.newValue) {
          setPrefs(changes.fishbone_ui_prefs.newValue as UiPreferences);
        }
        if (changes[AI_CONFIG_KEY]?.newValue) {
          setAiConfig(changes[AI_CONFIG_KEY].newValue as AiConfig);
        }
      };
      chrome.storage.onChanged.addListener(listener);
      return () => {
        mounted = false;
        chrome.storage.onChanged.removeListener(listener);
      };
    }

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const persistPrefs = useCallback((next: UiPreferences) => {
    setPrefs(next);
    void saveUiPreferences(next);
  }, []);

  // Dismiss post-export confirmation on Escape or when switching conversations
  useEffect(() => {
    setPostExportPrompt((prev) =>
      prev && prev.sessionKey !== sessionKey ? null : prev,
    );
  }, [sessionKey]);

  useEffect(() => {
    if (!postExportPrompt) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPostExportPrompt(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [postExportPrompt]);

  const handleCloseFishbone = useCallback(() => {
    setIsSettingsOpen(false);
    setPostExportPrompt(null);
    setPrefs((prev) => {
      const next: UiPreferences = { ...prev, visible: false };
      void saveUiPreferences(next);
      return next;
    });
    showToast('已关闭鱼骨图，按 Ctrl+M 随时召唤', 'info', { durationMs: 2200 });
  }, [showToast]);

  // Global ultra-lightweight Ctrl+M toggle shortcut (works even under Chinese IME via event.code === 'KeyM')
  useEffect(() => {
    const handleGlobalShortcut = (event: KeyboardEvent) => {
      if (
        !event.ctrlKey ||
        event.altKey ||
        event.shiftKey ||
        event.metaKey ||
        event.repeat
      ) {
        return;
      }

      const isKeyM =
        event.code === 'KeyM' ||
        (typeof event.key === 'string' && event.key.toLowerCase() === 'm');
      if (!isKeyM) return;

      event.preventDefault();
      event.stopPropagation();

      setPrefs((prev) => {
        const nextVisible = !prev.visible;
        const next: UiPreferences = nextVisible
          ? { ...prev, visible: true, collapsed: false }
          : { ...prev, visible: false };
        void saveUiPreferences(next);
        if (!nextVisible) {
          setIsSettingsOpen(false);
          showToast('已关闭鱼骨图（再按 Ctrl+M 召唤）', 'info', { durationMs: 2000 });
        } else {
          showToast('已召唤鱼骨图（按 Ctrl+M 关闭）', 'success', { durationMs: 1800 });
        }
        return next;
      });
    };

    window.addEventListener('keydown', handleGlobalShortcut, true);
    return () => {
      window.removeEventListener('keydown', handleGlobalShortcut, true);
    };
  }, [showToast]);

  const handleSaveAiConfig = useCallback(
    (next: AiConfig) => {
      setAiConfig(next);
      void saveAiConfig(next);
      showToast('AI 模型配置已保存', 'success');
    },
    [showToast],
  );

  const handleCtrlCapture = useCallback(
    (payload: SelectionCapturePayload) => {
      const current = dataRef.current;
      const matched = matchBestStageForSelection(
        current.stages,
        current.activeStageId,
        payload.text,
        {
          heading: payload.heading,
          paragraph: payload.paragraph,
        },
      );

      const added = addItemToStage(matched.stageId, payload.text, payload.heading);
      if (added) {
        showToast(`已归入「${added.stageTitle}」`, 'success', {
          coords: payload.point,
          durationMs: 4200,
          captureMeta: {
            itemId: added.itemId,
            stageId: added.stageId,
            stageTitle: added.stageTitle,
            matchReason: matched.reason,
          },
        });
      }
    },
    [addItemToStage, showToast],
  );

  const handleReassignFromToast = useCallback(
    (fromStageId: string, toStageId: string, itemId: string) => {
      const targetStage = dataRef.current.stages.find((s) => s.id === toStageId);
      if (!targetStage) return;

      moveItem(fromStageId, toStageId, itemId, { activateTarget: true });
      setToast((prev) =>
        prev
          ? {
              ...prev,
              text: `已调整至「${targetStage.title}」`,
              captureMeta: prev.captureMeta
                ? {
                    ...prev.captureMeta,
                    stageId: targetStage.id,
                    stageTitle: targetStage.title,
                    matchReason: 'active',
                  }
                : undefined,
            }
          : null,
      );
      scheduleToastDismiss(2200);
    },
    [moveItem, scheduleToastDismiss],
  );

  const handleUndoCapture = useCallback(
    (stageId: string, itemId: string) => {
      deleteItem(stageId, itemId);
      showToast('已撤销该条划词', 'info', { durationMs: 1600 });
    },
    [deleteItem, showToast],
  );

  const { isTranslucent } = useCtrlSelection({
    hostElementId,
    enabled: prefs.visible,
    onCapture: handleCtrlCapture,
  });

  const handlePanelPosChange = useCallback((pos: Position) => {
    setPrefs((prev) => ({ ...prev, panelPos: pos }));
  }, []);

  const handlePanelDragEnd = useCallback((pos: Position) => {
    setPrefs((prev) => {
      const next = { ...prev, panelPos: pos };
      void saveUiPreferences(next);
      return next;
    });
  }, []);

  const handleBallPosChange = useCallback((pos: Position) => {
    setPrefs((prev) => ({ ...prev, ballPos: pos }));
  }, []);

  const handleBallDragEnd = useCallback((pos: Position) => {
    setPrefs((prev) => {
      const next = { ...prev, ballPos: pos };
      void saveUiPreferences(next);
      return next;
    });
  }, []);

  const handleDeleteStage = useCallback(
    (stageId: string) => {
      const removed = deleteStage(stageId);
      if (!removed) {
        showToast('至少需要保留一个项目阶段', 'warning');
      }
    },
    [deleteStage, showToast],
  );

  const runAiExtractStages = useCallback(
    async (isAutoTrigger: boolean = false) => {
      if (busyRef.current.extracting) return;

      if (!aiConfigRef.current.apiKey.trim()) {
        if (!isAutoTrigger) {
          showToast('请先配置 API Key 后再使用 AI 识别阶段', 'warning');
          setIsSettingsOpen(true);
        }
        return;
      }

      const { messages } = extractConversationMessages();
      const currentData = dataRef.current;
      const totalUserNotes = currentData.stages.reduce(
        (sum, s) => sum + s.items.length,
        0,
      );

      if (messages.length === 0 && totalUserNotes === 0) {
        if (!isAutoTrigger) {
          showToast('未读取到对话内容，请先与 AI 展开讨论再识别阶段', 'warning');
        }
        return;
      }

      setIsExtractingStages(true);
      if (!isAutoTrigger) {
        showToast('正在读取对话并识别项目阶段...', 'info');
      }

      try {
        const result = await requestAiExtractStages(messages, currentData);
        if (dataRef.current.sessionKey === currentData.sessionKey) {
          applyAiStages(result);
          showToast(
            isAutoTrigger
              ? `已自动同步 ${result.stages.length} 个项目阶段`
              : `已识别 ${result.stages.length} 个阶段，原有划词已精准归类`,
            'success',
          );
        }
      } catch (err) {
        if (!isAutoTrigger) {
          showToast(
            err instanceof Error ? err.message : 'AI 识别阶段失败，请重试',
            'warning',
          );
        }
      } finally {
        setIsExtractingStages(false);
      }
    },
    [applyAiStages, showToast],
  );

  const handleExportWord = useCallback(async () => {
    if (busyRef.current.exporting) return;

    if (!aiConfigRef.current.apiKey.trim()) {
      showToast('请先配置 API Key 后再导出 Word 报告', 'warning');
      setIsSettingsOpen(true);
      return;
    }

    const { messages } = extractConversationMessages();
    const currentData = dataRef.current;
    const totalUserNotes = currentData.stages.reduce(
      (sum, s) => sum + s.items.length,
      0,
    );

    if (messages.length === 0 && totalUserNotes === 0) {
      showToast('当前暂无聊天记录或划词内容可供总结', 'warning');
      return;
    }

    setIsExportingWord(true);
    showToast('AI 正在生成结构化项目报告并构建 Word...', 'info');

    try {
      const report = await requestAiGenerateReport(messages, currentData);
      const fileName = await exportReportToDocx(report, currentData);
      // Clear loading toast so it does not overlap with the post-export confirmation bar
      pauseToastTimer();
      setToast(null);
      setPostExportPrompt({
        fileName,
        sessionKey: currentData.sessionKey,
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : '导出 Word 失败，请检查配置后重试',
        'warning',
      );
    } finally {
      setIsExportingWord(false);
    }
  }, [showToast]);

  // Optional: Debounced auto-extract stages ONLY when fishbone is visible AND user enabled auto-extract
  useEffect(() => {
    if (!prefs.visible || !aiConfig.autoExtractStages || !aiConfig.apiKey.trim()) {
      return;
    }

    let debounceTimer: number | null = null;
    let baselineReady = false;
    let lastProcessedFingerprint = '';

    const baselineTimer = window.setTimeout(() => {
      const { messages } = extractConversationMessages();
      lastProcessedFingerprint = getConversationFingerprint(messages);
      baselineReady = true;
    }, 1800);

    const scheduleCheck = () => {
      if (!baselineReady) return;
      if (debounceTimer) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        if (isAiCurrentlyStreaming()) {
          scheduleCheck();
          return;
        }
        if (busyRef.current.extracting || busyRef.current.exporting) {
          return;
        }
        const { messages } = extractConversationMessages();
        if (messages.length < 2) return;
        const fp = getConversationFingerprint(messages);
        if (fp === 'empty' || fp === lastProcessedFingerprint) return;

        lastProcessedFingerprint = fp;
        void runAiExtractStages(true);
      }, 6000);
    };

    const observer = new MutationObserver((mutations) => {
      const hasExternalChange = mutations.some((m) => {
        const target = m.target;
        if (target instanceof HTMLElement) {
          return !target.closest(`#${hostElementId}`);
        }
        return true;
      });
      if (hasExternalChange) {
        scheduleCheck();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      window.clearTimeout(baselineTimer);
      if (debounceTimer) window.clearTimeout(debounceTimer);
      observer.disconnect();
    };
  }, [
    prefs.visible,
    aiConfig.autoExtractStages,
    aiConfig.apiKey,
    hostElementId,
    runAiExtractStages,
    sessionKey,
  ]);

  const totalNotes = data.stages.reduce((sum, s) => sum + s.items.length, 0);
  const activeStageTitle =
    data.stages.find((s) => s.id === data.activeStageId)?.title ??
    data.stages[0]?.title ??
    '';

  return (
    <>
      {prefs.visible &&
        (prefs.collapsed ? (
          <FloatingBall
            position={prefs.ballPos}
            totalNotes={totalNotes}
            activeStageTitle={activeStageTitle}
            isTranslucent={isTranslucent}
            onPositionChange={handleBallPosChange}
            onDragEnd={handleBallDragEnd}
            onExpand={() => persistPrefs({ ...prefs, collapsed: false })}
            onClose={handleCloseFishbone}
          />
        ) : (
          <FishbonePanel
            data={data}
            position={prefs.panelPos}
            isTranslucent={isTranslucent}
            aiConfig={aiConfig}
            isSettingsOpen={isSettingsOpen}
            isExtractingStages={isExtractingStages}
            isExportingWord={isExportingWord}
            onPositionChange={handlePanelPosChange}
            onDragEnd={handlePanelDragEnd}
            onCollapse={() => {
              setIsSettingsOpen(false);
              persistPrefs({ ...prefs, collapsed: true });
            }}
            onClose={handleCloseFishbone}
            onToggleSettings={() => setIsSettingsOpen((prev) => !prev)}
            onSaveAiConfig={handleSaveAiConfig}
            onCloseSettings={() => setIsSettingsOpen(false)}
            onAiExtractStages={() => void runAiExtractStages(false)}
            onExportWord={() => void handleExportWord()}
            onSelectStage={setActiveStage}
            onAddStage={addStage}
            onRenameStage={renameStage}
            onDeleteStage={handleDeleteStage}
            onDeleteItem={deleteItem}
            onMoveItem={moveItem}
            onClearAllItems={clearAllItems}
          />
        ))}

      <SelectionToast
        toast={toast}
        stages={data.stages}
        onReassignStage={handleReassignFromToast}
        onUndoCapture={handleUndoCapture}
        onPauseTimer={pauseToastTimer}
        onResumeTimer={resumeToastTimer}
      />

      {/* Post-Export Pixel Confirmation Bar: Ask whether to delete current fishbone content */}
      {postExportPrompt && (
        <div
          data-no-drag="true"
          className="fb-toast-animate px-card pointer-events-auto fixed left-1/2 top-4 z-[2147483647] flex max-w-[440px] -translate-x-1/2 flex-col gap-2 bg-[#fffdf5] px-3 py-2.5 text-[11px] text-[#231942]"
        >
          <div className="font-bold leading-snug text-[#231942]">
            ★ 报告「{postExportPrompt.fileName}」已导出，是否删除当前鱼骨图内容？
          </div>
          <div className="flex items-center justify-between gap-2 text-[10px] text-[#475569]">
            <span>删除后将清空本对话的鱼骨图记录以节省空间</span>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPostExportPrompt(null)}
                className="px-btn bg-white px-2 py-0.5 text-[10px] font-bold text-[#231942]"
              >
                保留
              </button>
              <button
                type="button"
                onClick={() => {
                  setPostExportPrompt(null);
                  void deleteCurrentSession().then(() => {
                    showToast('已删除当前鱼骨图内容并重置为空白', 'info');
                  });
                }}
                className="px-btn bg-[#fb7185] px-2 py-0.5 text-[10px] font-bold text-white hover:bg-[#f43f5e]"
              >
                删除内容
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
