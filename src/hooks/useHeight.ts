import { useEffect, useRef, useState, type RefObject } from 'react';

/**
 * Live height of an element (for keeping map content clear of overlays).
 * While `frozen` is true the last value is kept (e.g. a sheet being expanded).
 */
export function useHeight(ref: RefObject<HTMLElement | null>, frozen = false): number {
  const [height, setHeight] = useState(0);
  const frozenRef = useRef(frozen);
  useEffect(() => {
    frozenRef.current = frozen;
  }, [frozen]);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      if (!frozenRef.current) setHeight(Math.round(entry?.contentRect.height ?? 0));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return height;
}
