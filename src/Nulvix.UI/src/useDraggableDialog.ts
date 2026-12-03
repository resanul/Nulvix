import { useState, useRef, useEffect, useCallback } from 'react';

export function useDraggableDialog(isOpen: boolean) {
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ mouseX: 0, mouseY: 0, initialX: 0, initialY: 0 });

  // Reset position whenever modal opens or closes
  useEffect(() => {
    if (isOpen) {
      setDragOffset({ x: 0, y: 0 });
    }
  }, [isOpen]);

  const handleHeaderMouseDown = useCallback((e: React.MouseEvent) => {
    // Only drag with left mouse button (button === 0)
    if (e.button !== 0) return;
    // Don't drag if clicking buttons, inputs, labels, links, or close icons
    if ((e.target as HTMLElement).closest('button, input, a, select, textarea, label')) return;

    isDraggingRef.current = true;
    dragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      initialX: dragOffset.x,
      initialY: dragOffset.y
    };

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const deltaX = moveEvent.clientX - dragStartRef.current.mouseX;
      const deltaY = moveEvent.clientY - dragStartRef.current.mouseY;

      // Clamp movement within viewport boundaries (keep at least 120px visible)
      const maxW = Math.max(150, window.innerWidth / 2 - 80);
      const maxH = Math.max(150, window.innerHeight / 2 - 60);

      const clampedX = Math.max(-maxW, Math.min(maxW, dragStartRef.current.initialX + deltaX));
      const clampedY = Math.max(-maxH, Math.min(maxH, dragStartRef.current.initialY + deltaY));

      setDragOffset({ x: clampedX, y: clampedY });
    };

    const handleMouseUp = () => {
      isDraggingRef.current = false;
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  }, [dragOffset]);

  const resetPosition = useCallback(() => {
    setDragOffset({ x: 0, y: 0 });
  }, []);

  return {
    dragOffset,
    handleHeaderMouseDown,
    resetPosition
  };
}
