import React, { useState } from 'react';
import { Pencil, Trash2, Check, X, ChevronDown, ChevronUp } from 'lucide-react';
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
  const [itemsCollapsed, setItemsCollapsed] = useState(false);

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
      setItemsCollapsed(false);
    }
    onDragEndItem();
  };

  const hasItems = stage.items.length > 0;

  const itemsBlock = hasItems && !itemsCollapsed && (
    <div
      className={`fb-scroll flex max-h-[82px] w-[156px] flex-col gap-1 overflow-y-auto px-0.5 py-0.5 ${
        position === 'top' ? 'mb-1' : 'mt-1'
      }`}
    >
      {stage.items.map((item) => (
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
      ))}
    </div>
  );

  const headerPill = (
    <div
      data-no-drag="true"
      className={`group/stage px-card-sm flex w-[156px] cursor-pointer items-center justify-between gap-1 px-1.5 py-1 transition-colors ${
        isDragOver
          ? 'border-dashed bg-[#a5f3fc] text-[#231942]'
          : isActive
            ? 'bg-[#fde047] text-[#231942]'
            : 'bg-[#fffdf5] text-[#231942] hover:bg-[#e0f2fe]'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-1">
        <span
          className={`flex h-4 w-4 shrink-0 items-center justify-center border border-[#231942] text-[10px] font-bold leading-none ${
            isActive
              ? 'bg-[#fb7185] text-white'
              : 'bg-[#38bdf8] text-[#231942]'
          }`}
        >
          {index + 1}
        </span>

        {isEditing ? (
          <div
            className="flex min-w-0 flex-1 items-center gap-0.5"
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
              className="w-full min-w-0 border border-[#231942] bg-white px-1 py-0 text-[11px] font-bold text-[#231942] outline-none"
            />
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleSaveRename}
              className="text-[#15803d] hover:text-[#166534]"
            >
              <Check className="h-3 w-3" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setDraftTitle(stage.title);
                setIsEditing(false);
              }}
              className="text-[#64748b] hover:text-[#231942]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : (
          <span
            title={`${stage.title}${isActive ? '（当前激活 · Ctrl+划词写入此阶段）' : '（点击设为激活，双击重命名）'}`}
            onDoubleClick={(e) => {
              e.stopPropagation();
              setDraftTitle(stage.title);
              setIsEditing(true);
            }}
            className="truncate text-[11px] font-bold tracking-tight"
          >
            {stage.title}
          </span>
        )}
      </div>

      {!isEditing && (
        <div className="flex shrink-0 items-center gap-0.5">
          {hasItems && (
            <button
              type="button"
              title={itemsCollapsed ? '展开鱼刺列表' : '收起鱼刺列表'}
              onClick={(e) => {
                e.stopPropagation();
                setItemsCollapsed((prev) => !prev);
              }}
              className="flex items-center gap-0.5 bg-[#231942] px-1 py-0.5 text-[9px] font-bold leading-none text-[#fffdf5] hover:bg-[#fb7185]"
            >
              <span>{stage.items.length}</span>
              {itemsCollapsed ? (
                <ChevronDown className="h-2.5 w-2.5" />
              ) : (
                <ChevronUp className="h-2.5 w-2.5" />
              )}
            </button>
          )}

          {/* Edit/Delete revealed on hover to keep compact */}
          <div className="hidden items-center gap-0.5 group-hover/stage:flex">
            <button
              type="button"
              title="重命名阶段"
              onClick={(e) => {
                e.stopPropagation();
                setDraftTitle(stage.title);
                setIsEditing(true);
              }}
              className="p-0.5 text-[#231942]/70 hover:text-[#231942]"
            >
              <Pencil className="h-2.5 w-2.5" />
            </button>
            {canDelete && (
              <button
                type="button"
                title="删除此阶段"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteStage(stage.id);
                }}
                className="p-0.5 text-[#e11d48]/80 hover:text-[#be123c]"
              >
                <Trash2 className="h-2.5 w-2.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div
      onClick={() => onSelect(stage.id)}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="pointer-events-auto flex shrink-0 flex-col items-center"
    >
      {position === 'top' ? (
        <>
          {itemsBlock}
          {headerPill}
        </>
      ) : (
        <>
          {headerPill}
          {itemsBlock}
        </>
      )}
    </div>
  );
};
