import { useEffect, useRef, useState } from 'react';
import { extractSelectionContext } from '../utils/stageMatcher';

export interface SelectionCapturePayload {
  text: string;
  point: { x: number; y: number };
  heading: string;
  paragraph: string;
}

interface UseCtrlSelectionOptions {
  hostElementId: string;
  /** When false (fishbone closed via X or Ctrl+M), all capture/mouse listeners are detached for zero overhead */
  enabled: boolean;
  onCapture: (payload: SelectionCapturePayload) => void;
}

function isEventInsideHost(event: Event, hostElementId: string): boolean {
  const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
  return path.some(
    (node) => node instanceof HTMLElement && node.id === hostElementId,
  );
}

function isEditingInsideHost(hostElementId: string): boolean {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || active.id !== hostElementId) {
    return false;
  }
  const shadowActive = active.shadowRoot?.activeElement;
  if (!(shadowActive instanceof HTMLElement)) {
    return false;
  }
  const tag = shadowActive.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || shadowActive.isContentEditable;
}

export function useCtrlSelection({
  hostElementId,
  enabled,
  onCapture,
}: UseCtrlSelectionOptions): { isTranslucent: boolean } {
  const onCaptureRef = useRef(onCapture);
  onCaptureRef.current = onCapture;

  const [isCtrlHeld, setIsCtrlHeld] = useState(false);
  const [isHostDragging, setIsHostDragging] = useState(false);

  const mouseDownStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!enabled) {
      mouseDownStartRef.current = null;
      setIsCtrlHeld(false);
      setIsHostDragging(false);
      return;
    }

    let moveListenerAttached = false;

    const detachMoveListener = () => {
      if (moveListenerAttached) {
        document.removeEventListener('mousemove', handleMouseMove, true);
        moveListenerAttached = false;
      }
    };

    const handleMouseMove = (event: MouseEvent) => {
      const start = mouseDownStartRef.current;
      if (!start) {
        detachMoveListener();
        return;
      }

      if ((event.buttons & 1) === 0) {
        mouseDownStartRef.current = null;
        setIsHostDragging(false);
        detachMoveListener();
        return;
      }

      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) {
        setIsHostDragging(true);
        // Once we know the user is dragging on host, no need to keep firing mousemove until mouseup
        detachMoveListener();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Control' || event.ctrlKey) {
        if (isEditingInsideHost(hostElementId)) {
          return;
        }
        setIsCtrlHeld(true);
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === 'Control' || !event.ctrlKey) {
        setIsCtrlHeld(false);
      }
    };

    const handleMouseDown = (event: MouseEvent) => {
      if (event.button !== 0) return;

      if (isEventInsideHost(event, hostElementId)) {
        mouseDownStartRef.current = null;
        detachMoveListener();
        return;
      }

      mouseDownStartRef.current = { x: event.clientX, y: event.clientY };
      if (event.ctrlKey) {
        setIsCtrlHeld(true);
        setIsHostDragging(true);
      } else if (!moveListenerAttached) {
        // Attach mousemove ONLY while left button is down to avoid idle page overhead
        document.addEventListener('mousemove', handleMouseMove, true);
        moveListenerAttached = true;
      }
    };

    const handleMouseUp = (event: MouseEvent) => {
      const startedOutsideHost = mouseDownStartRef.current !== null;
      mouseDownStartRef.current = null;
      detachMoveListener();
      setIsHostDragging(false);

      if (!event.ctrlKey) {
        setIsCtrlHeld(false);
      }

      if (!event.ctrlKey || event.button !== 0) {
        return;
      }

      if (!startedOutsideHost && isEventInsideHost(event, hostElementId)) {
        return;
      }

      window.setTimeout(() => {
        const selection = window.getSelection();
        if (!selection || selection.isCollapsed) return;

        const rawText = selection.toString();
        const cleanedText = rawText
          .replace(/\r\n/g, '\n')
          .replace(/\n{3,}/g, '\n\n')
          .trim();

        if (!cleanedText) return;

        const { heading, paragraph } = extractSelectionContext(selection);

        onCaptureRef.current({
          text: cleanedText,
          point: {
            x: event.clientX,
            y: event.clientY,
          },
          heading,
          paragraph,
        });
      }, 0);
    };

    const resetTransientStates = () => {
      mouseDownStartRef.current = null;
      detachMoveListener();
      setIsCtrlHeld(false);
      setIsHostDragging(false);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        resetTransientStates();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);
    window.addEventListener('blur', resetTransientStates);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('mousedown', handleMouseDown, true);
    document.addEventListener('mouseup', handleMouseUp, true);

    return () => {
      detachMoveListener();
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
      window.removeEventListener('blur', resetTransientStates);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('mousedown', handleMouseDown, true);
      document.removeEventListener('mouseup', handleMouseUp, true);
    };
  }, [enabled, hostElementId]);

  return {
    isTranslucent: enabled && (isCtrlHeld || isHostDragging),
  };
}
