import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import type { Position } from '../types/fishbone';

interface UseDraggableOptions {
  position: Position;
  elementWidth: number;
  elementHeight: number;
  containerRef?: RefObject<HTMLElement | null>;
  margin?: number;
  onPositionChange: (pos: Position) => void;
  onDragEnd?: (pos: Position) => void;
}

function clampPosition(
  pos: Position,
  width: number,
  height: number,
  margin: number,
): Position {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const maxX = Math.max(margin, vw - width - margin);
  const maxY = Math.max(margin, vh - height - margin);
  return {
    x: Math.min(Math.max(margin, pos.x), maxX),
    y: Math.min(Math.max(margin, pos.y), maxY),
  };
}

export function useDraggable({
  position,
  elementWidth,
  elementHeight,
  containerRef,
  margin = 10,
  onPositionChange,
  onDragEnd,
}: UseDraggableOptions) {
  const [isDragging, setIsDragging] = useState(false);
  const dragStateRef = useRef<{
    startMouseX: number;
    startMouseY: number;
    startPosX: number;
    startPosY: number;
    moved: boolean;
    latestPos: Position;
  } | null>(null);

  const wasDraggedRef = useRef(false);

  const callbacksRef = useRef({ onPositionChange, onDragEnd });
  callbacksRef.current = { onPositionChange, onDragEnd };

  const sizeRef = useRef({ elementWidth, elementHeight, margin, containerRef });
  sizeRef.current = { elementWidth, elementHeight, margin, containerRef };

  const getCurrentSize = () => {
    const { elementWidth: fallbackW, elementHeight: fallbackH, containerRef: ref } =
      sizeRef.current;
    const rect = ref?.current?.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0) {
      return { width: rect.width, height: rect.height };
    }
    return { width: fallbackW, height: fallbackH };
  };

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent) => {
      if (event.button !== 0) return;
      // Do not hijack drag from interactive controls inside the handle
      const target = event.target as HTMLElement | null;
      if (target?.closest('button, input, select, textarea, a, [data-no-drag="true"]')) {
        return;
      }

      event.preventDefault();
      wasDraggedRef.current = false;
      dragStateRef.current = {
        startMouseX: event.clientX,
        startMouseY: event.clientY,
        startPosX: position.x,
        startPosY: position.y,
        moved: false,
        latestPos: position,
      };
      setIsDragging(true);
    },
    [position],
  );

  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (event: PointerEvent) => {
      const state = dragStateRef.current;
      if (!state) return;

      const dx = event.clientX - state.startMouseX;
      const dy = event.clientY - state.startMouseY;
      if (!state.moved && Math.hypot(dx, dy) > 4) {
        state.moved = true;
        wasDraggedRef.current = true;
      }

      const { width, height } = getCurrentSize();
      const clamped = clampPosition(
        { x: state.startPosX + dx, y: state.startPosY + dy },
        width,
        height,
        sizeRef.current.margin,
      );
      state.latestPos = clamped;
      callbacksRef.current.onPositionChange(clamped);
    };

    const handlePointerUp = () => {
      const state = dragStateRef.current;
      dragStateRef.current = null;
      setIsDragging(false);
      if (state) {
        callbacksRef.current.onDragEnd?.(state.latestPos);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isDragging]);

  useEffect(() => {
    const handleResize = () => {
      const { width, height } = getCurrentSize();
      const clamped = clampPosition(position, width, height, sizeRef.current.margin);
      if (clamped.x !== position.x || clamped.y !== position.y) {
        callbacksRef.current.onPositionChange(clamped);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [position]);

  const consumeDragFlag = useCallback(() => {
    const dragged = wasDraggedRef.current;
    wasDraggedRef.current = false;
    return dragged;
  }, []);

  return {
    isDragging,
    handlePointerDown,
    consumeDragFlag,
  };
}
