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
      // Border box, so padding (e.g. the safe-area inset under a sheet) is included.
      const box = entry?.borderBoxSize?.[0]?.blockSize ?? entry?.target.getBoundingClientRect().height ?? 0;
      if (!frozenRef.current) setHeight(Math.round(box));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return height;
}
