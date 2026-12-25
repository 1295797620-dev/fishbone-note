import { useEffect, useRef } from 'react';

interface CapturePoint {
  x: number;
  y: number;
}

interface UseShiftSelectionOptions {
  hostElementId: string;
  onCapture: (selectedText: string, point: CapturePoint) => void;
}

export function useShiftSelection({
  hostElementId,
  onCapture,
}: UseShiftSelectionOptions): void {
  const onCaptureRef = useRef(onCapture);
  onCaptureRef.current = onCapture;

  useEffect(() => {
    const handleMouseUp = (event: MouseEvent) => {
      if (!event.shiftKey || event.button !== 0) {
        return;
      }

      // Ignore text selections happening inside our own Shadow DOM UI
      const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
      const insideExtension = path.some(
        (node) => node instanceof HTMLElement && node.id === hostElementId,
      );
      if (insideExtension) {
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

    document.addEventListener('mouseup', handleMouseUp, true);
    return () => {
      document.removeEventListener('mouseup', handleMouseUp, true);
    };
  }, [hostElementId]);
}
