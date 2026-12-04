import { useEffect, useRef, useState } from "react";

function easeOutCubic(x) {
  return 1 - Math.pow(1 - x, 3);
}

// Animates from 0 to `value` over `duration` ms and renders through `format`.
// Re-triggers whenever `value` changes (e.g. switching the dashboard's date range).
export default function AnimatedNumber({ value, format = (v) => Math.round(v).toString(), duration = 900 }) {
  const [display, setDisplay] = useState(0);
  const rafRef = useRef();
  const fromRef = useRef(0);

  useEffect(() => {
    const from = fromRef.current;
    const to = typeof value === "number" ? value : 0;
    const start = performance.now();

    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = easeOutCubic(progress);
      const current = from + (to - from) * eased;
      setDisplay(current);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        fromRef.current = to;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return <>{format(display)}</>;
}
