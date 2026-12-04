import { useRef } from "react";
import AnimatedNumber from "./AnimatedNumber";

// A stat card with a subtle 3D tilt that follows the cursor (perspective +
// rotateX/rotateY driven by pointer position) and a count-up number. Falls
// back to a plain static value when `raw`/`format` aren't provided.
export default function StatCard({ label, value, raw, format, trend, direction = "flat" }) {
  const cardRef = useRef(null);

  const onMouseMove = (e) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.transform = `perspective(700px) rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 10).toFixed(
      2
    )}deg) translateZ(4px)`;
  };

  const onMouseLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.transform = "perspective(700px) rotateX(0deg) rotateY(0deg) translateZ(0px)";
  };

  return (
    <div
      ref={cardRef}
      className={`stat-card stat-card-3d ${direction}`}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
    >
      <div className="stat-label">{label}</div>
      <div className="stat-value">
        {raw !== undefined && format ? <AnimatedNumber value={raw} format={format} /> : value}
      </div>
      {trend !== undefined && (
        <div className={`stat-trend ${direction}`}>
          {direction === "up" ? "▲" : direction === "down" ? "▼" : "—"} {trend}
        </div>
      )}
    </div>
  );
}
