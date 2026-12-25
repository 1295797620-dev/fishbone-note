import React, { useState } from 'react';
import { Pencil, Trash2, Check, X } from 'lucide-react';
import type { FishboneStage } from '../../types/fishbone';
import { NoteBoneItem } from './NoteBoneItem';

interface DragPayload {
  itemId: string;
  fromStageId: string;
}

interface StageBranchProps {
  stage: FishboneStage;
  index: number;
  position: 'top' | 'bottom';
  isActive: boolean;
  canDelete: boolean;
  allStages: FishboneStage[];
  draggingItem: DragPayload | null;
  onSelect: (stageId: string) => void;
  onRename: (stageId: string, newTitle: string) => void;
  onDeleteStage: (stageId: string) => void;
  onDeleteItem: (stageId: string, itemId: string) => void;
  onMoveItem: (fromStageId: string, toStageId: string, itemId: string) => void;
  onDragStartItem: (payload: DragPayload) => void;
  onDragEndItem: () => void;
}

export const StageBranch: React.FC<StageBranchProps> = ({
  stage,
  index,
  position,
  isActive,
  canDelete,
  allStages,
  draggingItem,
  onSelect,
  onRename,
  onDeleteStage,
  onDeleteItem,
  onMoveItem,
  onDragStartItem,
  onDragEndItem,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(stage.title);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleSaveRename = () => {
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== stage.title) {
      onRename(stage.id, trimmed);
    } else {
      setDraftTitle(stage.title);
    }
    setIsEditing(false);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (!isDragOver) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragOver(false);
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);

    let payload: DragPayload | null = null;
    try {
      const raw = event.dataTransfer.getData('application/x-fishbone-item');
      if (raw) {
        payload = JSON.parse(raw) as DragPayload;
      }
    } catch {
      payload = null;
    }

    const effective = payload ?? draggingItem;
    if (effective && effective.fromStageId !== stage.id) {
      onMoveItem(effective.fromStageId, stage.id, effective.itemId);
    }
    onDragEndItem();
  };

  return (
    <div
      onClick={() => onSelect(stage.id)}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex w-[224px] shrink-0 flex-col rounded-xl border transition-all duration-150 ${
        isDragOver
          ? 'border-dashed border-teal-500 bg-teal-50/90 ring-2 ring-teal-300/60'
          : isActive
            ? 'border-teal-500 bg-teal-50/55 shadow-md ring-2 ring-teal-500/20'
            : 'border-slate-200/90 bg-slate-50/85 hover:border-slate-300 hover:bg-white'
      }`}
    >
      {/* Stage Header */}
      <div
        className={`flex items-center justify-between gap-1.5 border-b px-2.5 py-2 ${
          isActive
            ? 'border-teal-200/80 bg-gradient-to-r from-teal-500/10 to-cyan-500/10'
            : 'border-slate-200/70'
        } ${position === 'top' ? 'rounded-t-xl' : 'rounded-t-xl'}`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
              isActive
                ? 'bg-teal-600 text-white'
                : 'bg-slate-200 text-slate-600'
            }`}
          >
            {index + 1}
          </span>

          {isEditing ? (
            <div
              className="flex min-w-0 flex-1 items-center gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              <input
                type="text"
                value={draftTitle}
                autoFocus
                onChange={(e) => setDraftTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveRename();
                  if (e.key === 'Escape') {
                    setDraftTitle(stage.title);
                    setIsEditing(false);
                  }
                }}
                onBlur={handleSaveRename}
                className="w-full min-w-0 rounded border border-teal-400 bg-white px-1.5 py-0.5 text-xs font-semibold text-slate-800 outline-none"
              />
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleSaveRename}
                className="rounded p-0.5 text-teal-600 hover:bg-teal-100"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setDraftTitle(stage.title);
                  setIsEditing(false);
                }}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <span
                title={`${stage.title}（双击可重命名）`}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setDraftTitle(stage.title);
                  setIsEditing(true);
                }}
                className={`truncate text-xs font-semibold ${
                  isActive ? 'text-teal-900' : 'text-slate-800'
                }`}
              >
                {stage.title}
              </span>
              {isActive && (
                <span className="shrink-0 rounded-full bg-teal-600/15 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700">
                  激活
                </span>
              )}
            </div>
          )}
        </div>

        {!isEditing && (
          <div className="flex shrink-0 items-center gap-0.5">
            <span className="mr-0.5 rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
              {stage.items.length}
            </span>
            <button
              type="button"
              title="重命名阶段"
              onClick={(e) => {
                e.stopPropagation();
                setDraftTitle(stage.title);
                setIsEditing(true);
              }}
              className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            >
              <Pencil className="h-3 w-3" />
            </button>
            <button
              type="button"
              title={canDelete ? '删除此阶段' : '至少保留一个阶段'}
              disabled={!canDelete}
              onClick={(e) => {
                e.stopPropagation();
                onDeleteStage(stage.id);
              }}
              className="rounded p-1 text-slate-400 hover:bg-rose-100 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {/* Bone Items List */}
      <div className="fb-scroll flex max-h-[144px] min-h-[76px] flex-col gap-1.5 overflow-y-auto p-2">
        {stage.items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200/90 px-2 py-3 text-center text-[11px] text-slate-400">
            {isActive ? (
              <>
                <span className="font-medium text-teal-600/90">当前接收阶段</span>
                <span className="mt-0.5">按住 Shift 划词自动记录</span>
              </>
            ) : (
              <span>点击设为激活，或拖入鱼刺</span>
            )}
          </div>
        ) : (
          stage.items.map((item) => (
            <NoteBoneItem
              key={item.id}
              item={item}
              stageId={stage.id}
              allStages={allStages}
              onDelete={onDeleteItem}
              onMove={onMoveItem}
              onDragStartItem={onDragStartItem}
              onDragEndItem={onDragEndItem}
            />
          ))
        )}
      </div>
    </div>
  );
};
