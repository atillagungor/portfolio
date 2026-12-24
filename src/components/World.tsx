"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import { tour, useTour } from "@/world/store";

/** Full-screen 3D scene behind the page. The page stays usable if it cannot load. */
export default function World() {
  const t = useTranslations("Tour");
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();
  const { status, mode } = useTour();

  useEffect(() => {
    let cancelled = false;
    Promise.all([import("@/world/TourWorld"), document.fonts.ready])
      .then(([{ TourWorld }]) => {
        if (cancelled || !canvas.current) return;
        tour.attach(new TourWorld(canvas.current, Boolean(reduce)));
      })
      .catch(() => {
        if (!cancelled) tour.set({ status: "unsupported" });
      });
    return () => {
      cancelled = true;
      tour.world()?.dispose();
      tour.attach(null);
      tour.set({ status: "loading", mode: "tour", near: null });
    };
  }, [reduce]);

  return (
    <canvas
      ref={canvas}
      tabIndex={-1}
      role="img"
      aria-label={t("scene")}
      className={`fixed inset-0 h-full w-full outline-none transition-opacity duration-1000 ${
        status === "ready" ? "opacity-100" : "opacity-0"
      } ${mode === "drive" ? "touch-none" : ""}`}
    />
  );
}
