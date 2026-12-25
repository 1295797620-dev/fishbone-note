import React, { useState } from 'react';
import {
  GripHorizontal,
  Minimize2,
  Plus,
  Sparkles,
  Trash2,
  Pencil,
  Check,
} from 'lucide-react';
import type { FishboneSessionData, Position } from '../../types/fishbone';
import { getSessionDisplayLabel } from '../../utils/session';
import { useDraggable } from '../../hooks/useDraggable';
import { FishboneCanvas } from './FishboneCanvas';

interface FishbonePanelProps {
  data: FishboneSessionData;
  position: Position;
  onPositionChange: (pos: Position) => void;
  onDragEnd: (pos: Position) => void;
  onCollapse: () => void;
  onSetProjectTitle: (title: string) => void;
  onSelectStage: (stageId: string) => void;
  onAddStage: (title: string) => void;
  onRenameStage: (stageId: string, newTitle: string) => void;
  onDeleteStage: (stageId: string) => void;
  onDeleteItem: (stageId: string, itemId: string) => void;
  onMoveItem: (fromStageId: string, toStageId: string, itemId: string) => void;
  onClearAllItems: () => void;
  onExportSummary: () => void;
}

export const FishbonePanel: React.FC<FishbonePanelProps> = ({
  data,
  position,
  onPositionChange,
  onDragEnd,
  onCollapse,
  onSetProjectTitle,
  onSelectStage,
  onAddStage,
  onRenameStage,
  onDeleteStage,
  onDeleteItem,
  onMoveItem,
  onClearAllItems,
  onExportSummary,
}) => {
  const [newStageTitle, setNewStageTitle] = useState('');
  const [isAddingStage, setIsAddingStage] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftProjectTitle, setDraftProjectTitle] = useState(data.projectTitle);
  const [confirmClear, setConfirmClear] = useState(false);

  const panelWidth = Math.min(820, Math.max(360, window.innerWidth - 32));

  const { isDragging, handlePointerDown } = useDraggable({
    position,
    elementWidth: panelWidth,
    elementHeight: 460,
    margin: 12,
    onPositionChange,
    onDragEnd,
  });

  const totalNotes = data.stages.reduce((sum, s) => sum + s.items.length, 0);
  const activeStage =
    data.stages.find((s) => s.id === data.activeStageId) ?? data.stages[0];

  const handleAddStageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newStageTitle.trim();
    if (!trimmed) return;
    onAddStage(trimmed);
    setNewStageTitle('');
    setIsAddingStage(false);
  };

  const handleSaveProjectTitle = () => {
    const trimmed = draftProjectTitle.trim();
    if (trimmed) {
      onSetProjectTitle(trimmed);
    } else {
      setDraftProjectTitle(data.projectTitle);
    }
    setEditingTitle(false);
  };

  return (
    <div
      style={{
        left: position.x,
        top: position.y,
        width: panelWidth,
      }}
      className="fixed z-[2147483645] flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 text-slate-800 shadow-panel backdrop-blur-md"
    >
      {/* Draggable Header */}
      <div
        onPointerDown={handlePointerDown}
        className={`flex items-center justify-between gap-2 border-b border-slate-200/80 bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-950 px-3.5 py-2.5 text-white select-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <GripHorizontal className="h-4 w-4 shrink-0 text-slate-400" />
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-teal-500/20 text-teal-300">
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="3" y1="12" x2="19" y2="12" />
              <polyline points="17,8 21,12 17,16" />
              <line x1="8" y1="12" x2="5" y2="7" />
              <line x1="8" y1="12" x2="5" y2="17" />
              <line x1="13" y1="12" x2="10" y2="7" />
              <line x1="13" y1="12" x2="10" y2="17" />
            </svg>
          </div>

          {editingTitle ? (
            <div className="flex items-center gap-1" data-no-drag="true">
              <input
                type="text"
                value={draftProjectTitle}
                autoFocus
                onChange={(e) => setDraftProjectTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveProjectTitle();
                  if (e.key === 'Escape') {
                    setDraftProjectTitle(data.projectTitle);
                    setEditingTitle(false);
                  }
                }}
                onBlur={handleSaveProjectTitle}
                className="w-40 rounded border border-teal-400 bg-slate-800 px-1.5 py-0.5 text-xs font-semibold text-white outline-none"
              />
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleSaveProjectTitle}
                className="rounded p-0.5 text-teal-300 hover:bg-white/10"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              data-no-drag="true"
              title="点击修改当前鱼骨图标题"
              onClick={() => {
                setDraftProjectTitle(data.projectTitle);
                setEditingTitle(true);
              }}
              className="group flex min-w-0 items-center gap-1 rounded px-1 py-0.5 text-left hover:bg-white/10"
            >
              <span className="truncate text-sm font-semibold tracking-tight text-white">
                {data.projectTitle}
              </span>
              <Pencil className="h-3 w-3 shrink-0 text-slate-400 opacity-0 transition group-hover:opacity-100" />
            </button>
          )}

          <span className="hidden shrink-0 rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-medium text-cyan-200 sm:inline-block">
            {getSessionDisplayLabel(data.sessionKey)}
          </span>
        </div>

        {/* Right Header Actions */}
        <div className="flex shrink-0 items-center gap-1.5" data-no-drag="true">
          <button
            type="button"
            onClick={onExportSummary}
            className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-teal-500 to-cyan-500 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:from-teal-400 hover:to-cyan-400 active:scale-[0.98]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>导出给 AI 总结</span>
          </button>

          <button
            type="button"
            title="折叠为悬浮球"
            onClick={onCollapse}
            className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-slate-200 transition hover:bg-white/20 hover:text-white"
          >
            <Minimize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Sub-toolbar: Active Stage Status + Add Stage + Clear */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/90 px-3.5 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
            激活阶段：<strong>{activeStage?.title ?? '-'}</strong>
          </span>

          <span className="text-[11px] text-slate-500">
            按住{' '}
            <kbd className="rounded border border-slate-300 bg-white px-1 py-0.5 font-mono text-[10px] font-semibold text-slate-700 shadow-sm">
              Shift
            </kbd>{' '}
            划词自动捕获为鱼刺
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isAddingStage ? (
            <form onSubmit={handleAddStageSubmit} className="flex items-center gap-1">
              <input
                type="text"
                value={newStageTitle}
                autoFocus
                placeholder="输入新阶段名称..."
                onChange={(e) => setNewStageTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setNewStageTitle('');
                    setIsAddingStage(false);
                  }
                }}
                className="w-36 rounded-md border border-teal-400 bg-white px-2 py-1 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              <button
                type="submit"
                className="rounded-md bg-teal-600 px-2 py-1 text-xs font-medium text-white hover:bg-teal-700"
              >
                添加
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewStageTitle('');
                  setIsAddingStage(false);
                }}
                className="rounded-md px-1.5 py-1 text-xs text-slate-500 hover:bg-slate-200/70"
              >
                取消
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setIsAddingStage(true)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 shadow-sm transition hover:border-teal-400 hover:text-teal-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>新增阶段</span>
            </button>
          )}

          {totalNotes > 0 && (
            confirmClear ? (
              <div className="flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px]">
                <span className="text-rose-700">清空全部要点？</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearAllItems();
                    setConfirmClear(false);
                  }}
                  className="font-semibold text-rose-700 underline hover:text-rose-800"
                >
                  确认
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="ml-1 text-slate-500 hover:text-slate-700"
                >
                  取消
                </button>
              </div>
            ) : (
              <button
                type="button"
                title="清空当前对话所有鱼刺要点"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>清空</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Main Fishbone Visualization */}
      <FishboneCanvas
        stages={data.stages}
        activeStageId={data.activeStageId}
        totalNotes={totalNotes}
        onSelectStage={onSelectStage}
        onRenameStage={onRenameStage}
        onDeleteStage={onDeleteStage}
        onDeleteItem={onDeleteItem}
        onMoveItem={onMoveItem}
        onExportSummary={onExportSummary}
      />

      {/* Footer Tips */}
      <div className="flex items-center justify-between border-t border-slate-200/70 bg-white px-3.5 py-1.5 text-[11px] text-slate-400">
        <span>
          共 {data.stages.length} 个阶段 · {totalNotes} 条要点（按当前对话 URL 自动隔离保存）
        </span>
        <span>支持拖拽鱼刺跨阶段移动 · 点击要点展开全文</span>
      </div>
    </div>
  );
};
