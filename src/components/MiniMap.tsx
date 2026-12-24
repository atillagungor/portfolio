"use client";

import { useEffect, useRef } from "react";
import { useLenis } from "lenis/react";
import { useTranslations } from "next-intl";
import { STOPS, coastPath, routePath } from "@/world/route";
import { tour, useTour } from "@/world/store";

const VIEW = { x: -122, y: -80, w: 244, h: 148 };
const island = coastPath();
const road = routePath();

export default function MiniMap({ className = "" }: { className?: string }) {
  const t = useTranslations("Tour");
  const lenis = useLenis();
  const marker = useRef<SVGGElement>(null);
  const { status, mode, visited } = useTour();
  const driving = mode === "drive";

  useEffect(() => {
    const world = tour.world();
    if (!world) return;
    world.onMove = (x, z, yaw) => {
      marker.current?.setAttribute(
        "transform",
        `translate(${x.toFixed(1)} ${z.toFixed(1)}) rotate(${((-yaw * 180) / Math.PI + 180).toFixed(0)})`,
      );
    };
    return () => {
      world.onMove = null;
    };
  }, [status, driving]);

  const goTo = (id: string) => {
    const element = document.querySelector<HTMLElement>(`[data-stop="${id}"]`);
    if (!element) return;
    if (lenis) lenis.scrollTo(element);
    else element.scrollIntoView();
  };

  return (
    <nav aria-label={t("map")} className={`rounded-xl bg-background/85 p-2 ${className}`}>
      <div className="relative">
        <svg viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`} className="block w-full" aria-hidden>
          <path d={island} fill="#7fa65c" />
          <path d={road} fill="none" stroke="#fff6dd" strokeWidth="4.5" strokeLinecap="round" />
        </svg>
        {STOPS.map(({ id, road: [x, z] }) => (
          <button
            key={id}
            type="button"
            disabled={driving}
            onClick={() => goTo(id)}
            aria-label={t(`stops.${id}`)}
            title={t(`stops.${id}`)}
            style={{ left: `${((x - VIEW.x) / VIEW.w) * 100}%`, top: `${((z - VIEW.y) / VIEW.h) * 100}%` }}
            className="group absolute grid h-6 w-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full"
          >
            <span
              className={`h-2.5 w-2.5 rounded-full border-2 border-background transition-transform group-enabled:group-hover:scale-150 ${
                driving && !visited.includes(id) ? "bg-white/50" : "bg-sign-yellow"
              }`}
            />
          </button>
        ))}
        <svg
          viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
          className="pointer-events-none absolute inset-0 w-full"
          aria-hidden
        >
          <g ref={marker}>
            <path d="M0-15 11 11 0 6-11 11Z" fill="#e8502f" stroke="#fff" strokeWidth="3" />
          </g>
        </svg>
      </div>
    </nav>
  );
}
