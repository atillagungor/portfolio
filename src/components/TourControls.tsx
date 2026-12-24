"use client";

import { useEffect, useRef, useState } from "react";
import { useLenis } from "lenis/react";
import { useTranslations } from "next-intl";
import { ArrowLeft, Megaphone, RotateCcw } from "lucide-react";
import { STOPS, type StopId } from "@/world/route";
import { tour, useTour } from "@/world/store";
import MiniMap from "./MiniMap";

const KEYS: Record<string, readonly ["x" | "y", 1 | -1]> = {
  KeyW: ["y", 1],
  ArrowUp: ["y", 1],
  KeyS: ["y", -1],
  ArrowDown: ["y", -1],
  KeyA: ["x", -1],
  ArrowLeft: ["x", -1],
  KeyD: ["x", 1],
  ArrowRight: ["x", 1],
};

function SteeringWheel() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
      <circle cx="12" cy="12" r="9.5" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M2.8 10.5 9.8 12M21.2 10.5l-7 1.5M12 14.2v7.2" />
    </svg>
  );
}

export default function TourControls() {
  const t = useTranslations("Tour");
  const { status, mode } = useTour();

  if (status !== "ready") return null;
  if (mode === "drive") return <DriveHud />;

  return (
    <>
      <MiniMap className="fixed right-5 top-[4.75rem] z-40 hidden w-48 min-[900px]:block" />
      <button
        type="button"
        onClick={() => tour.world()?.setMode("drive")}
        className="fixed bottom-5 right-[4.75rem] z-40 flex h-11 items-center gap-2.5 rounded-xl bg-sign-yellow px-4 font-extrabold sm:right-[7.75rem] text-background shadow-lg shadow-black/25 transition hover:bg-white"
      >
        <SteeringWheel />
        {t("drive")}
      </button>
    </>
  );
}

function DriveHud() {
  const t = useTranslations("Tour");
  const lenis = useLenis();
  const { near, visited } = useTour();
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const complete = visited.length === STOPS.length;

  /** Hands the wheel back and continues the page at the closest stop. */
  const leave = (stop?: StopId) => {
    const id = stop ?? near ?? visited.at(-1);
    const element = id && document.querySelector<HTMLElement>(`[data-stop="${id}"]`);
    lenis?.start();
    if (element) {
      if (lenis) lenis.scrollTo(element, { immediate: true, force: true });
      else element.scrollIntoView({ behavior: "instant" });
    }
    tour.world()?.setMode("tour");
  };
  const leaveRef = useRef(leave);
  useEffect(() => {
    leaveRef.current = leave;
  });

  // The page must not scroll underneath while driving
  useEffect(() => {
    lenis?.stop();
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
      lenis?.start();
    };
  }, [lenis]);

  useEffect(() => {
    const held = new Set<string>();
    const apply = () => {
      const world = tour.world();
      if (!world) return;
      const input = { x: 0, y: 0 };
      new Set([...held].map((code) => KEYS[code].join())).forEach((entry) => {
        const [axis, amount] = entry.split(",");
        input[axis as "x" | "y"] += Number(amount);
      });
      Object.assign(world.input, input);
    };
    const onDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("input, [role=dialog]") || e.ctrlKey || e.metaKey) return;
      if (e.code in KEYS) {
        e.preventDefault();
        held.add(e.code);
        apply();
      } else if (e.code === "Space" && target.tagName !== "BUTTON") {
        e.preventDefault();
        if (!e.repeat) tour.world()?.honk();
      } else if (e.code === "KeyR") tour.world()?.tidy();
      else if (e.key === "Escape") leaveRef.current();
    };
    const onUp = (e: KeyboardEvent) => {
      if (held.delete(e.code)) apply();
    };
    const release = () => {
      held.clear();
      apply();
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", release);
    };
  }, []);

  const button =
    "flex h-11 items-center gap-2 rounded-xl bg-background/85 px-4 text-sm font-bold text-white transition hover:bg-background";

  return (
    <div className="pointer-events-none fixed inset-0 z-40 select-none p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="pointer-events-auto flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => leave()}
            className="flex h-11 items-center gap-2 rounded-xl bg-sign-yellow px-4 text-sm font-extrabold text-background transition hover:bg-white"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("leave")}
          </button>
          <button type="button" onClick={() => tour.world()?.tidy()} className={button} title="R">
            <RotateCcw className="h-4 w-4" />
            {t("tidy")}
          </button>
        </div>
        <div className="w-32 shrink-0 sm:w-52">
          <MiniMap />
          <p aria-live="polite" className="mt-2 rounded-xl bg-background/85 px-3 py-2 text-center text-xs font-bold sm:text-sm">
            {complete ? t("complete") : t("visited", { count: visited.length, total: STOPS.length })}
          </p>
        </div>
      </div>

      {!touch && (
        <p className="absolute bottom-5 left-5 rounded-xl bg-background/85 px-4 py-3 text-sm font-semibold">
          {t("keys")}
        </p>
      )}

      {near && (
        <button
          key={near}
          type="button"
          onClick={() => leave(near)}
          className={`sign pointer-events-auto absolute left-1/2 -translate-x-1/2 bg-sign-green px-8 py-5 text-center transition hover:brightness-110 ${touch ? "top-44" : "top-5"}`}
        >
          <span className="block whitespace-nowrap text-xl font-extrabold">{t(`stops.${near}`)}</span>
          <span className="block whitespace-nowrap text-sm font-semibold text-white/85">{t("read")}</span>
        </button>
      )}

      {touch && (
        <>
          <Joystick label={t("joystick")} />
          <button
            type="button"
            aria-label={t("horn")}
            onClick={() => tour.world()?.honk()}
            className="pointer-events-auto absolute bottom-10 right-6 grid h-20 w-20 place-items-center rounded-full bg-sign-yellow text-background active:scale-95"
          >
            <Megaphone className="h-8 w-8" />
          </button>
        </>
      )}
    </div>
  );
}

function Joystick({ label }: { label: string }) {
  const knob = useRef<HTMLSpanElement>(null);

  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    let x = (e.clientX - rect.left) / (rect.width / 2) - 1;
    let y = (e.clientY - rect.top) / (rect.height / 2) - 1;
    const length = Math.max(1, Math.hypot(x, y));
    x /= length;
    y /= length;
    knob.current!.style.transform = `translate(${x * 40}px, ${y * 40}px)`;
    const world = tour.world();
    if (world) Object.assign(world.input, { x, y: Math.abs(y) < 0.15 ? 0 : -y });
  };
  const release = () => {
    knob.current!.style.transform = "";
    const world = tour.world();
    if (world) Object.assign(world.input, { x: 0, y: 0 });
  };

  return (
    <div
      role="application"
      aria-label={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      className="pointer-events-auto absolute bottom-8 left-6 grid h-32 w-32 touch-none place-items-center rounded-full border-4 border-white/80 bg-background/50"
    >
      <span ref={knob} className="h-14 w-14 rounded-full bg-white" />
    </div>
  );
}
