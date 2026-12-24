"use client";

import { useTour } from "@/world/store";

/** Page content. Steps aside while the visitor is driving. */
export default function Journey({ children }: { children: React.ReactNode }) {
  const driving = useTour().mode === "drive";
  return (
    <div
      inert={driving}
      className={`pointer-events-none relative z-10 transition-opacity duration-500 ${driving ? "opacity-0 [&_*]:!pointer-events-none" : ""}`}
    >
      {children}
    </div>
  );
}
