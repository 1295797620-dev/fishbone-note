import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { AiConfig, Position, ToastMessage, UiPreferences } from '../types/fishbone';
import { useFishboneStore } from '../hooks/useFishboneStore';
import { useCtrlSelection } from '../hooks/useCtrlSelection';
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
import {
  AI_CONFIG_KEY,
  getDefaultAiConfig,
  getDefaultUiPreferences,
  loadAiConfig,
  loadUiPreferences,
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
  const {
    sessionKey,
    data,
    setActiveStage,
    addStage,
    renameStage,
    deleteStage,
    addItemToActiveStage,
    deleteItem,
    moveItem,
    clearAllItems,
    applyAiStages,
  } = useFishboneStore();

  const [prefs, setPrefs] = useState<UiPreferences>(() => getDefaultUiPreferences());
  const [aiConfig, setAiConfig] = useState<AiConfig>(() => getDefaultAiConfig());
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isExtractingStages, setIsExtractingStages] = useState(false);
  const [isExportingWord, setIsExportingWord] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const dataRef = useRef(data);
  dataRef.current = data;

  const aiConfigRef = useRef(aiConfig);
  aiConfigRef.current = aiConfig;

  const busyRef = useRef({ extracting: false, exporting: false });
  busyRef.current = {
    extracting: isExtractingStages,
    exporting: isExportingWord,
  };

  const showToast = useCallback(
    (
      text: string,
      type: ToastMessage['type'] = 'success',
      coords?: { x: number; y: number },
    ) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: Date.now(),
        text,
        type,
        x: coords?.x,
        y: coords?.y,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 3000);
    },
    [],
  );

  useEffect(() => {
    let mounted = true;
    void loadUiPreferences().then((loaded) => {
      if (mounted) setPrefs(loaded);
    });
    void loadAiConfig().then((loaded) => {
      if (mounted) setAiConfig(loaded);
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

  const handleSaveAiConfig = useCallback(
    (next: AiConfig) => {
      setAiConfig(next);
      void saveAiConfig(next);
      showToast('AI 模型配置已保存', 'success');
    },
    [showToast],
  );

  const handleCtrlCapture = useCallback(
    (selectedText: string, point: { x: number; y: number }) => {
      const result = addItemToActiveStage(selectedText);
      if (result) {
        showToast(`已添加到「${result.stageTitle}」`, 'success', point);
      }
    },
    [addItemToActiveStage, showToast],
  );

  const { isTranslucent } = useCtrlSelection({
    hostElementId,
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
        // Guard against session switching while request was in flight
        if (dataRef.current.sessionKey === currentData.sessionKey) {
          applyAiStages(result);
          showToast(
            isAutoTrigger
              ? `已自动同步 ${result.stages.length} 个项目阶段`
              : `已识别 ${result.stages.length} 个阶段，原有划词已完整保留`,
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
      showToast(`Word 报告已导出：${fileName}`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : '导出 Word 失败，请检查配置后重试',
        'warning',
      );
    } finally {
      setIsExportingWord(false);
    }
  }, [showToast]);

  // Optional: Debounced auto-extract stages when conversation DOM updates (6s idle after streaming stops)
  useEffect(() => {
    if (!aiConfig.autoExtractStages || !aiConfig.apiKey.trim()) {
      return;
    }

    let debounceTimer: number | null = null;
    let baselineReady = false;
    let lastProcessedFingerprint = '';

    // Capture baseline fingerprint after SPA route finishes rendering so switching chats doesn't auto-spend tokens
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
  }, [aiConfig.autoExtractStages, aiConfig.apiKey, hostElementId, runAiExtractStages, sessionKey]);

  const totalNotes = data.stages.reduce((sum, s) => sum + s.items.length, 0);
  const activeStageTitle =
    data.stages.find((s) => s.id === data.activeStageId)?.title ??
    data.stages[0]?.title ??
    '';

  return (
    <>
      {prefs.collapsed ? (
        <FloatingBall
          position={prefs.ballPos}
          totalNotes={totalNotes}
          activeStageTitle={activeStageTitle}
          isTranslucent={isTranslucent}
          onPositionChange={handleBallPosChange}
          onDragEnd={handleBallDragEnd}
          onExpand={() => persistPrefs({ ...prefs, collapsed: false })}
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
      )}

      <SelectionToast toast={toast} />
    </>
  );
};
