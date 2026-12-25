import { useEffect, useRef, useState } from 'react';

interface CapturePoint {
  x: number;
  y: number;
}

interface UseCtrlSelectionOptions {
  hostElementId: string;
  onCapture: (selectedText: string, point: CapturePoint) => void;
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
  onCapture,
}: UseCtrlSelectionOptions): { isTranslucent: boolean } {
  const onCaptureRef = useRef(onCapture);
  onCaptureRef.current = onCapture;

  const [isCtrlHeld, setIsCtrlHeld] = useState(false);
  const [isHostDragging, setIsHostDragging] = useState(false);

  const mouseDownStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Control' || event.ctrlKey) {
        // Do not fade out the fishbone when user uses Ctrl+A/C/V inside our own text inputs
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
        return;
      }

      mouseDownStartRef.current = { x: event.clientX, y: event.clientY };
      if (event.ctrlKey) {
        setIsCtrlHeld(true);
        setIsHostDragging(true);
      }
    };

    const handleMouseMove = (event: MouseEvent) => {
      const start = mouseDownStartRef.current;
      if (!start) return;

      // Left button released outside window
      if ((event.buttons & 1) === 0) {
        mouseDownStartRef.current = null;
        setIsHostDragging(false);
        return;
      }

      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 3) {
        setIsHostDragging(true);
      }
    };

    const handleMouseUp = (event: MouseEvent) => {
      const startedOutsideHost = mouseDownStartRef.current !== null;
      mouseDownStartRef.current = null;
      setIsHostDragging(false);

      if (!event.ctrlKey) {
        setIsCtrlHeld(false);
      }

      if (!event.ctrlKey || event.button !== 0) {
        return;
      }

      // Ignore text selections happening inside our own Shadow DOM UI
      if (!startedOutsideHost && isEventInsideHost(event, hostElementId)) {
        return;
      }

      // Read selection on the next microtask so browser finishes finalizing range
      window.setTimeout(() => {
        const selection = window.getSelection();
        if (!selection || selection.isCollapsed) return;

        const rawText = selection.toString();
        const cleanedText = rawText
          .replace(/\r\n/g, '\n')
          .replace(/\n{3,}/g, '\n\n')
          .trim();

        if (!cleanedText) return;

        onCaptureRef.current(cleanedText, {
          x: event.clientX,
          y: event.clientY,
        });
      }, 0);
    };

    const resetTransientStates = () => {
      mouseDownStartRef.current = null;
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
    document.addEventListener('mousemove', handleMouseMove, true);
    document.addEventListener('mouseup', handleMouseUp, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
      window.removeEventListener('blur', resetTransientStates);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('mousedown', handleMouseDown, true);
      document.removeEventListener('mousemove', handleMouseMove, true);
      document.removeEventListener('mouseup', handleMouseUp, true);
    };
  }, [hostElementId]);

  return {
    isTranslucent: isCtrlHeld || isHostDragging,
  };
}
