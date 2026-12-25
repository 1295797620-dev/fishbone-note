import React, { useRef } from 'react';
import type { AiConfig, FishboneSessionData, Position } from '../../types/fishbone';
import { useDraggable } from '../../hooks/useDraggable';
import { FishboneCanvas } from './FishboneCanvas';

interface FishbonePanelProps {
  data: FishboneSessionData;
  position: Position;
  isTranslucent: boolean;
  aiConfig: AiConfig;
  isSettingsOpen: boolean;
  isExtractingStages: boolean;
  isExportingWord: boolean;
  onPositionChange: (pos: Position) => void;
  onDragEnd: (pos: Position) => void;
  onCollapse: () => void;
  onClose: () => void;
  onToggleSettings: () => void;
  onSaveAiConfig: (next: AiConfig) => void;
  onCloseSettings: () => void;
  onAiExtractStages: () => void;
  onExportWord: () => void;
  onSelectStage: (stageId: string) => void;
  onAddStage: (title: string) => void;
  onRenameStage: (stageId: string, newTitle: string) => void;
  onDeleteStage: (stageId: string) => void;
  onDeleteItem: (stageId: string, itemId: string) => void;
  onMoveItem: (fromStageId: string, toStageId: string, itemId: string) => void;
  onClearAllItems: () => void;
}

/**
 * Windowless floating pixel-anime fishbone overlay.
 * Only fishbone elements receive pointer events; empty space passes clicks straight through to the chat UI.
 */
export const FishbonePanel: React.FC<FishbonePanelProps> = ({
  data,
  position,
  isTranslucent,
  aiConfig,
  isSettingsOpen,
  isExtractingStages,
  isExportingWord,
  onPositionChange,
  onDragEnd,
  onCollapse,
  onClose,
  onToggleSettings,
  onSaveAiConfig,
  onCloseSettings,
  onAiExtractStages,
  onExportWord,
  onSelectStage,
  onAddStage,
  onRenameStage,
  onDeleteStage,
  onDeleteItem,
  onMoveItem,
  onClearAllItems,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const { isDragging, handlePointerDown, consumeDragFlag } = useDraggable({
    position,
    elementWidth: 500,
    elementHeight: 150,
    containerRef,
    margin: 8,
    onPositionChange,
    onDragEnd,
  });

  const totalNotes = data.stages.reduce((sum, s) => sum + s.items.length, 0);

  return (
    <div
      ref={containerRef}
      style={{
        left: position.x,
        top: position.y,
      }}
      className={`pointer-events-none fixed z-[2147483645] transition-opacity duration-150 ${
        isTranslucent ? 'fb-ghost-mode opacity-20' : 'opacity-100'
      }`}
    >
      <FishboneCanvas
        stages={data.stages}
        activeStageId={data.activeStageId}
        totalNotes={totalNotes}
        isDragging={isDragging}
        aiConfig={aiConfig}
        isSettingsOpen={isSettingsOpen}
        isExtractingStages={isExtractingStages}
        isExportingWord={isExportingWord}
        onDragHandlePointerDown={handlePointerDown}
        consumeDragFlag={consumeDragFlag}
        onCollapse={onCollapse}
        onClose={onClose}
        onToggleSettings={onToggleSettings}
        onSaveAiConfig={onSaveAiConfig}
        onCloseSettings={onCloseSettings}
        onAiExtractStages={onAiExtractStages}
        onExportWord={onExportWord}
        onSelectStage={onSelectStage}
        onAddStage={onAddStage}
        onRenameStage={onRenameStage}
        onDeleteStage={onDeleteStage}
        onDeleteItem={onDeleteItem}
        onMoveItem={onMoveItem}
        onClearAllItems={onClearAllItems}
      />
    </div>
  );
};
