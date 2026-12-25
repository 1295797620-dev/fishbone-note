import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Position, ToastMessage, UiPreferences } from '../types/fishbone';
import { useFishboneStore } from '../hooks/useFishboneStore';
import { useShiftSelection } from '../hooks/useShiftSelection';
import { buildSummaryPrompt } from '../utils/promptBuilder';
import { exportPromptToAi } from '../utils/siteAdapter';
import {
  getDefaultUiPreferences,
  loadUiPreferences,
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
    data,
    setProjectTitle,
    setActiveStage,
    addStage,
    renameStage,
    deleteStage,
    addItemToActiveStage,
    deleteItem,
    moveItem,
    clearAllItems,
  } = useFishboneStore();

  const [prefs, setPrefs] = useState<UiPreferences>(() => getDefaultUiPreferences());
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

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
      }, 2600);
    },
    [],
  );

  useEffect(() => {
    let mounted = true;
    void loadUiPreferences().then((loaded) => {
      if (mounted) {
        setPrefs(loaded);
      }
    });

    // Listen to UI preference updates from the extension popup (e.g. Reset Position)
    if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
      const listener = (
        changes: { [key: string]: chrome.storage.StorageChange },
        areaName: string,
      ) => {
        if (areaName === 'local' && changes.fishbone_ui_prefs?.newValue) {
          setPrefs(changes.fishbone_ui_prefs.newValue as UiPreferences);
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

  const handleShiftCapture = useCallback(
    (selectedText: string, point: { x: number; y: number }) => {
      const result = addItemToActiveStage(selectedText);
      if (result) {
        showToast(`已添加到：${result.stageTitle}`, 'success', point);
      }
    },
    [addItemToActiveStage, showToast],
  );

  useShiftSelection({
    hostElementId,
    onCapture: handleShiftCapture,
  });

  const handlePanelPosChange = useCallback((pos: Position) => {
    setPrefs((prev) => ({ ...prev, panelPos: pos }));
  }, []);

  const handlePanelDragEnd = useCallback(
    (pos: Position) => {
      setPrefs((prev) => {
        const next = { ...prev, panelPos: pos };
        void saveUiPreferences(next);
        return next;
      });
    },
    [],
  );

  const handleBallPosChange = useCallback((pos: Position) => {
    setPrefs((prev) => ({ ...prev, ballPos: pos }));
  }, []);

  const handleBallDragEnd = useCallback(
    (pos: Position) => {
      setPrefs((prev) => {
        const next = { ...prev, ballPos: pos };
        void saveUiPreferences(next);
        return next;
      });
    },
    [],
  );

  const handleDeleteStage = useCallback(
    (stageId: string) => {
      const removed = deleteStage(stageId);
      if (!removed) {
        showToast('至少需要保留一个项目阶段', 'warning');
      }
    },
    [deleteStage, showToast],
  );

  const handleExportSummary = useCallback(async () => {
    const totalNotes = data.stages.reduce((sum, s) => sum + s.items.length, 0);
    if (totalNotes === 0) {
      showToast('鱼骨图暂无要点，请先按住 Shift 划词捕获灵感', 'warning');
      return;
    }

    const prompt = buildSummaryPrompt(data);
    const { copied, filled } = await exportPromptToAi(prompt);

    if (filled && copied) {
      showToast('已自动填入输入框并复制到剪贴板，直接发送即可总结！', 'success');
    } else if (filled) {
      showToast('已填入当前对话输入框，直接发送即可总结！', 'success');
    } else if (copied) {
      showToast('总结指令已复制到剪贴板，请在输入框中按 Ctrl+V 粘贴发送', 'info');
    } else {
      showToast('导出失败，请检查浏览器剪贴板权限后重试', 'warning');
    }
  }, [data, showToast]);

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
          onPositionChange={handleBallPosChange}
          onDragEnd={handleBallDragEnd}
          onExpand={() => persistPrefs({ ...prefs, collapsed: false })}
        />
      ) : (
        <FishbonePanel
          data={data}
          position={prefs.panelPos}
          onPositionChange={handlePanelPosChange}
          onDragEnd={handlePanelDragEnd}
          onCollapse={() => persistPrefs({ ...prefs, collapsed: true })}
          onSetProjectTitle={setProjectTitle}
          onSelectStage={setActiveStage}
          onAddStage={addStage}
          onRenameStage={renameStage}
          onDeleteStage={handleDeleteStage}
          onDeleteItem={deleteItem}
          onMoveItem={moveItem}
          onClearAllItems={clearAllItems}
          onExportSummary={() => void handleExportSummary()}
        />
      )}

      <SelectionToast toast={toast} />
    </>
  );
};
