"use client";

import { useEffect, useRef } from "react";

export type MascotMood = "idle" | "thinking" | "happy";

interface DocAgentMascotProps {
  className?: string;
  size?: number;
  mood?: MascotMood;
  animated?: boolean;
  lookDown?: boolean;
  showShadow?: boolean;
}

/**
 * Mascotte vectorielle minimaliste DocAgent :
 * silhouette ronde/organique noire (#1b1b1b) avec deux yeux pilules blancs verticaux,
 * animations douces (respiration, clignement, regard) et expressions (idle / thinking / happy).
 */
export function DocAgentMascot({
  className = "",
  size = 20,
  mood = "idle",
  animated = false,
  lookDown = false,
  showShadow = false,
}: DocAgentMascotProps) {
  const showAccessories = animated || mood !== "idle" || size >= 32;
  const trackRef = useRef<SVGGElement>(null);
  const rootRef = useRef<SVGSVGElement>(null);
  const tracking = animated && mood === "idle" && !lookDown;

  // Les yeux suivent le curseur (souris seulement, désactivé si prefers-reduced-motion).
  useEffect(() => {
    if (!tracking) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let last: { x: number; y: number } | null = null;
    const update = () => {
      raf = 0;
      const svg = rootRef.current;
      const g = trackRef.current;
      if (!svg || !g || !last) return;
      const r = svg.getBoundingClientRect();
      const dx = last.x - (r.left + r.width / 2);
      const dy = last.y - (r.top + r.height / 2);
      const dist = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, dist / 180);
      g.setAttribute(
        "transform",
        `translate(${((dx / dist) * 2.8 * reach).toFixed(2)} ${((dy / dist) * 2.2 * reach).toFixed(2)})`,
      );
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      last = { x: e.clientX, y: e.clientY };
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    const g = trackRef.current;
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (raf) cancelAnimationFrame(raf);
      g?.removeAttribute("transform");
    };
  }, [tracking]);

  // Clignement à intervalle aléatoire (au plus une fois toutes les 3 s).
  useEffect(() => {
    if (!animated || mood === "happy") return;
    let blinkTimer = 0;
    let openTimer = 0;
    const schedule = () => {
      blinkTimer = window.setTimeout(() => {
        rootRef.current?.classList.add("mascot-blinking");
        openTimer = window.setTimeout(() => rootRef.current?.classList.remove("mascot-blinking"), 150);
        schedule();
      }, 3200 + Math.random() * 4300);
    };
    schedule();
    return () => {
      window.clearTimeout(blinkTimer);
      window.clearTimeout(openTimer);
    };
  }, [animated, mood]);
  const viewBox = showShadow ? "0 -8 56 64" : showAccessories ? "0 -8 56 56" : "0 0 48 48";

  return (
    <svg
      width={size}
      height={size}
      viewBox={viewBox}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      ref={rootRef}
      className={`${animated ? "mascot-live " : ""}${className}`}
    >
      {/* Ombre elliptique douce qui respire en rythme sous la mascotte */}
      {showShadow && (
        <ellipse
          cx="24"
          cy="50"
          rx="14"
          ry="3.2"
          fill="#1b1b1b"
          className={animated ? "mascot-shadow" : "opacity-15"}
        />
      )}

      {/* Petits points de réflexion au-dessus de la tête */}
      {mood === "thinking" && (
        <g>
          <circle cx="17" cy="-2" r="2.2" fill="#1b1b1b" className="mascot-think-1" />
          <circle cx="24" cy="-4.5" r="2.5" fill="#1b1b1b" className="mascot-think-2" />
          <circle cx="31" cy="-2" r="2.2" fill="#1b1b1b" className="mascot-think-3" />
        </g>
      )}

      {/* Corps + visage (flottement doux si animé) */}
      <g className={animated ? "mascot-float" : undefined}>
       <g className={animated ? "mascot-hop" : undefined}>
        {/* Silhouette organique noire */}
        <path
          d="M24 3C36.8 3 45 10.8 45 24.4C45 37.8 36.2 45 23.6 45C11 45 3 37.4 3 24C3 10.6 11.2 3 24 3Z"
          fill="#1b1b1b"
        />

        {/* Petite étincelle minimaliste près du coin supérieur droit (idle / happy) */}
        {showAccessories && mood !== "thinking" && (
          <path
            d="M47 -1.5L48.4 2.1L52 3.5L48.4 4.9L47 8.5L45.6 4.9L42 3.5L45.6 2.1L47 -1.5Z"
            fill="#1b1b1b"
            className={animated ? "mascot-sparkle" : undefined}
          />
        )}

        {/* Expressions des yeux */}
        {mood === "happy" ? (
          <g
            stroke="#faf8f4"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
            className={animated ? "mascot-smile" : undefined}
          >
            <path d="M16.2 26.8C17.4 22.8 21.4 22.8 22.6 26.8" />
            <path d="M26.2 26.8C27.4 22.8 31.4 22.8 32.6 26.8" />
          </g>
        ) : mood === "thinking" ? (
          <g transform="translate(0, -3.5)">
           <g className={animated ? "mascot-ponder" : undefined}>
            <rect
              x="17.5"
              y="21.5"
              width="4.6"
              height="9.2"
              rx="2.3"
              fill="#faf8f4"
              className="mascot-eye"
            />
            <rect
              x="27.2"
              y="21.5"
              width="4.6"
              height="9.2"
              rx="2.3"
              fill="#faf8f4"
              className="mascot-eye"
            />
           </g>
          </g>
        ) : (
         <g ref={trackRef}>
          <g
            className={animated && !lookDown ? "mascot-gaze" : undefined}
            style={{
              transform: lookDown ? "translate(0px, 2.8px)" : undefined,
              transition: "transform 0.25s cubic-bezier(0.23, 1, 0.32, 1)",
            }}
          >
            <rect
              x="17.5"
              y="21.5"
              width="4.6"
              height="10"
              rx="2.3"
              fill="#faf8f4"
              className={animated ? "mascot-eye" : undefined}
            />
            <rect
              x="27.2"
              y="21.5"
              width="4.6"
              height="10"
              rx="2.3"
              fill="#faf8f4"
              className={animated ? "mascot-eye" : undefined}
            />
          </g>
         </g>
        )}
       </g>
      </g>
    </svg>
  );
}
