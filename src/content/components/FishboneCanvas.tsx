import React, { useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { FileText, Loader2, Settings, Trash2, Wand2, X } from 'lucide-react';
import type { AiConfig, FishboneStage } from '../../types/fishbone';
import { StageBranch } from './StageBranch';
import { SettingsPopover } from './SettingsPopover';
import {
  PixelCollapseIcon,
  PixelFishHead,
  PixelFishTail,
  PixelPlusIcon,
  PixelRibConnector,
} from './PixelArt';

interface DragPayload {
  itemId: string;
  fromStageId: string;
}

interface FishboneCanvasProps {
  stages: FishboneStage[];
  activeStageId: string;
  totalNotes: number;
  isDragging: boolean;
  aiConfig: AiConfig;
  isSettingsOpen: boolean;
  isExtractingStages: boolean;
  isExportingWord: boolean;
  onDragHandlePointerDown: (event: ReactPointerEvent) => void;
  consumeDragFlag: () => boolean;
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

export const FishboneCanvas: React.FC<FishboneCanvasProps> = ({
  stages,
  activeStageId,
  totalNotes,
  isDragging,
  aiConfig,
  isSettingsOpen,
  isExtractingStages,
  isExportingWord,
  onDragHandlePointerDown,
  consumeDragFlag,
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
  const [draggingItem, setDraggingItem] = useState<DragPayload | null>(null);
  const [isAddingStage, setIsAddingStage] = useState(false);
  const [newStageTitle, setNewStageTitle] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const canDeleteStage = stages.length > 1;
  const activeStage = stages.find((s) => s.id === activeStageId) ?? stages[0];
  const hasApiKey = Boolean(aiConfig.apiKey.trim());

  const handleAddStageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newStageTitle.trim();
    if (!trimmed) return;
    onAddStage(trimmed);
    setNewStageTitle('');
    setIsAddingStage(false);
  };

  const handleHeadClick = () => {
    if (consumeDragFlag()) return;
    if (!isExportingWord) {
      onExportWord();
    }
  };

  return (
    <div className="pointer-events-none flex max-w-[74vw] items-center select-none">
      {/* Left End: Compact Tail Action + Pixel Fish Tail */}
      <div className="pointer-events-auto relative flex shrink-0 items-center">
        {/* Mini Add Stage & Clear buttons tucked beside the tail */}
        <div className="mr-1 flex flex-col items-center gap-1" data-no-drag="true">
          <button
            type="button"
            title="新增鱼骨阶段"
            onClick={() => {
              setConfirmClear(false);
              setIsAddingStage((prev) => !prev);
            }}
            className="px-btn flex h-5 w-5 items-center justify-center bg-[#fffdf5] text-[#231942] hover:bg-[#fde047]"
          >
            <PixelPlusIcon className="h-3 w-3" />
          </button>

          {totalNotes > 0 && (
            <button
              type="button"
              title="清空当前对话全部鱼刺"
              onClick={() => {
                setIsAddingStage(false);
                setConfirmClear((prev) => !prev);
              }}
              className="px-btn flex h-5 w-5 items-center justify-center bg-[#fffdf5] text-[#e11d48] hover:bg-[#ffe4e6]"
            >
              <Trash2 className="h-2.5 w-2.5" />
            </button>
          )}
        </div>

        {/* Inline Mini Add-Stage Popover */}
        {isAddingStage && (
          <form
            data-no-drag="true"
            onSubmit={handleAddStageSubmit}
            className="px-card absolute left-0 top-full z-40 mt-1.5 flex items-center gap-1 bg-[#fffdf5] p-1"
          >
            <input
              type="text"
              value={newStageTitle}
              autoFocus
              placeholder="新阶段名..."
              onChange={(e) => setNewStageTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setNewStageTitle('');
                  setIsAddingStage(false);
                }
              }}
              className="w-28 border-2 border-[#231942] bg-white px-1.5 py-0.5 text-[11px] font-bold text-[#231942] outline-none"
            />
            <button
              type="submit"
              className="px-btn bg-[#38bdf8] px-1.5 py-0.5 text-[10px] font-bold text-[#231942]"
            >
              加
            </button>
          </form>
        )}

        {/* Inline Mini Clear-Confirm Popover */}
        {confirmClear && (
          <div
            data-no-drag="true"
            className="px-card absolute left-0 top-full z-40 mt-1.5 flex items-center gap-1.5 whitespace-nowrap bg-[#fff1f2] px-2 py-1 text-[11px] font-bold text-[#231942]"
          >
            <span>清空全部要点?</span>
            <button
              type="button"
              onClick={() => {
                onClearAllItems();
                setConfirmClear(false);
              }}
              className="px-btn bg-[#fb7185] px-1.5 py-0.5 text-[10px] text-white"
            >
              确认
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="text-[10px] text-[#64748b] hover:text-[#231942]"
            >
              取消
            </button>
          </div>
        )}

        {/* Draggable Pixel Tail */}
        <div
          onPointerDown={onDragHandlePointerDown}
          title="按住拖拽移动鱼骨图"
          className={`flex items-center pr-0.5 ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <PixelFishTail className="h-9 w-7" />
        </div>
      </div>

      {/* Middle: Pixel Spine & Evenly-Stepped Alternating Stage Ribs */}
      <div
        className={`fb-scroll pointer-events-none flex min-w-0 flex-1 py-1 ${
          stages.length > 4 ? 'overflow-x-auto' : 'overflow-visible'
        }`}
      >
        <div className="pointer-events-none relative inline-flex min-w-max flex-col px-7">
          {/* Top Row (Even index stages: 0, 2, 4...) */}
          <div className="pointer-events-none flex items-end">
            {stages.map((stage, index) => {
              const isTop = index % 2 === 0;
              const isActive = stage.id === activeStageId;
              return (
                <div
                  key={`top-slot-${stage.id}`}
                  className="pointer-events-none flex w-[104px] shrink-0 flex-col items-center overflow-visible"
                >
                  {isTop && (
                    <>
                      <StageBranch
                        stage={stage}
                        index={index}
                        position="top"
                        isActive={isActive}
                        canDelete={canDeleteStage}
                        allStages={stages}
                        draggingItem={draggingItem}
                        onSelect={onSelectStage}
                        onRename={onRenameStage}
                        onDeleteStage={onDeleteStage}
                        onDeleteItem={onDeleteItem}
                        onMoveItem={onMoveItem}
                        onDragStartItem={setDraggingItem}
                        onDragEndItem={() => setDraggingItem(null)}
                      />
                      <div className="pointer-events-none">
                        <PixelRibConnector direction="top" isActive={isActive} />
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Pixel Main Spine (Draggable) */}
          <div
            onPointerDown={onDragHandlePointerDown}
            title={`按住鱼骨主干拖拽移动 · 当前激活：${activeStage?.title ?? ''}（Ctrl + 划词捕获）`}
            className={`pointer-events-auto relative -mx-7 flex h-3.5 items-center ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <div className="px-spine-bar h-[8px] w-full" />

            {/* Pixel Spine Nodes aligned 1:1 with each 104px stage slot */}
            <div className="pointer-events-none absolute inset-0 flex items-center px-7">
              {stages.map((stage) => {
                const isActive = stage.id === activeStageId;
                return (
                  <div
                    key={`node-${stage.id}`}
                    className="flex w-[104px] shrink-0 items-center justify-center"
                  >
                    <span
                      className={`h-2.5 w-2.5 border-2 border-[#231942] transition-transform ${
                        isActive ? 'scale-125 bg-[#fb7185]' : 'bg-[#fffdf5]'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Row (Odd index stages: 1, 3, 5...) */}
          <div className="pointer-events-none flex items-start">
            {stages.map((stage, index) => {
              const isBottom = index % 2 === 1;
              const isActive = stage.id === activeStageId;
              return (
                <div
                  key={`bottom-slot-${stage.id}`}
                  className="pointer-events-none flex w-[104px] shrink-0 flex-col items-center overflow-visible"
                >
                  {isBottom && (
                    <>
                      <div className="pointer-events-none">
                        <PixelRibConnector direction="bottom" isActive={isActive} />
                      </div>
                      <StageBranch
                        stage={stage}
                        index={index}
                        position="bottom"
                        isActive={isActive}
                        canDelete={canDeleteStage}
                        allStages={stages}
                        draggingItem={draggingItem}
                        onSelect={onSelectStage}
                        onRename={onRenameStage}
                        onDeleteStage={onDeleteStage}
                        onDeleteItem={onDeleteItem}
                        onMoveItem={onMoveItem}
                        onDragStartItem={setDraggingItem}
                        onDragEndItem={() => setDraggingItem(null)}
                      />
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right End: Pixel Anime Fish Head + Compact 2x2 Micro Pixel Toolbar Beside Head */}
      <div className="pointer-events-auto relative flex shrink-0 items-center pl-0.5">
        {/* Draggable / Clickable Pixel Anime Fish Head */}
        <div
          role="button"
          tabIndex={0}
          onPointerDown={onDragHandlePointerDown}
          onClick={handleHeadClick}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (!isExportingWord) onExportWord();
            }
          }}
          title={`拖拽鱼头移动位置 · 点击导出 Word 报告（共 ${totalNotes} 条划词 · Ctrl+划词写入「${activeStage?.title ?? ''}」）`}
          className={`group/head relative flex items-center justify-center transition-transform ${
            isDragging
              ? 'cursor-grabbing scale-105'
              : 'cursor-grab hover:scale-105'
          }`}
        >
          <PixelFishHead className="h-[48px] w-[58px]" />

          {/* Total notes pixel badge on head */}
          {totalNotes > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center border-2 border-[#231942] bg-[#fb7185] px-1 text-[9px] font-bold leading-none text-white shadow-[1px_1px_0_#231942]">
              {totalNotes > 99 ? '99+' : totalNotes}
            </span>
          )}
        </div>

        {/* Ultra-compact 3x2 pixel micro-buttons right beside the Fish Head */}
        <div className="ml-1.5 grid grid-cols-3 gap-1" data-no-drag="true">
          {/* Row 1: AI Identify Stages | Collapse | Close */}
          <button
            type="button"
            disabled={isExtractingStages}
            title={
              isExtractingStages
                ? 'AI 正在识别项目阶段...'
                : aiConfig.autoExtractStages
                  ? 'AI 识别阶段（已开启对话更新自动防抖识别）'
                  : 'AI 识别阶段（读取当前对话自动梳理节点）'
            }
            aria-label="AI 识别阶段"
            onClick={onAiExtractStages}
            className="px-btn relative flex h-6 w-6 items-center justify-center bg-[#bae6fd] text-[#231942] hover:bg-[#7dd3fc] disabled:cursor-wait disabled:opacity-70"
          >
            {isExtractingStages ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#231942]" />
            ) : (
              <Wand2 className="h-3.5 w-3.5" />
            )}
            {aiConfig.autoExtractStages && !isExtractingStages && (
              <span className="absolute -right-0.5 -top-0.5 h-2 w-2 border border-[#231942] bg-[#22c55e]" />
            )}
          </button>

          <button
            type="button"
            title="折叠为小图标"
            aria-label="折叠鱼骨图"
            onClick={onCollapse}
            className="px-btn flex h-6 w-6 items-center justify-center bg-[#fffdf5] text-[#231942] hover:bg-[#e0f2fe]"
          >
            <PixelCollapseIcon className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="关闭鱼骨图释放性能（按 Ctrl+M 随时召唤）"
            aria-label="关闭鱼骨图"
            onClick={onClose}
            className="px-btn flex h-6 w-6 items-center justify-center bg-[#ffe4e6] text-[#be123c] hover:bg-[#fb7185] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>

          {/* Row 2: Export Word (2-col) | Settings */}
          <button
            type="button"
            disabled={isExportingWord}
            title={
              isExportingWord
                ? '正在调用 AI 生成并下载 Word 报告...'
                : '导出 Word (.docx) 项目总结报告'
            }
            aria-label="导出 Word 报告"
            onClick={onExportWord}
            className="px-btn col-span-2 flex h-6 items-center justify-center gap-1 bg-[#fde047] px-1 text-[10px] font-bold text-[#231942] hover:bg-[#fef08a] disabled:cursor-wait disabled:opacity-70"
          >
            {isExportingWord ? (
              <Loader2 className="h-3 w-3 animate-spin text-[#231942]" />
            ) : (
              <FileText className="h-3 w-3 shrink-0" />
            )}
            <span>Word</span>
          </button>

          <button
            type="button"
            title={hasApiKey ? 'AI 模型与 API 设置' : 'AI 模型设置（尚未配置 API Key）'}
            aria-label="AI 设置"
            onClick={onToggleSettings}
            className={`px-btn relative flex h-6 w-6 items-center justify-center text-[#231942] ${
              isSettingsOpen
                ? 'bg-[#e9d5ff]'
                : 'bg-[#fffdf5] hover:bg-[#e9d5ff]'
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            {!hasApiKey && (
              <span className="absolute -right-0.5 -top-0.5 h-2 w-2 border border-[#231942] bg-[#fb7185]" />
            )}
          </button>
        </div>

        {/* Lightweight Floating Pixel Settings Popover */}
        {isSettingsOpen && (
          <SettingsPopover
            config={aiConfig}
            onSave={onSaveAiConfig}
            onClose={onCloseSettings}
          />
        )}
      </div>
    </div>
  );
};
