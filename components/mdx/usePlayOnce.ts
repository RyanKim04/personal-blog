"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// For figures that show something happening step by step. `t` runs from 0 to 1 once, when the
// figure scrolls into view, and stops there, so nothing moves while the reader is on the text
// below. It stays at 1 (the finished figure) without JavaScript and with reduced motion.
// Keep `ms` under 5000: longer motion needs a pause button (WCAG 2.2.2).
export function usePlayOnce<T extends HTMLElement>(ms: number) {
  const [t, setT] = useState(1);
  const ref = useRef<T>(null);
  const frame = useRef(0);

  const play = useCallback(() => {
    cancelAnimationFrame(frame.current);
    let start = 0;
    const tick = (now: number) => {
      start ||= now;
      const next = Math.min((now - start) / ms, 1);
      setT(next);
      if (next < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, [ms]);

  useEffect(() => {
    if (!ref.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setT(0);
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      play();
    }, { threshold: 0.7 });
    seen.observe(ref.current);
    return () => { seen.disconnect(); cancelAnimationFrame(frame.current); };
  }, [play]);

  return { t, ref, play };
}
