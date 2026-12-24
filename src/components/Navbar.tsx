"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { motion } from "framer-motion";
import { useTour } from "@/world/store";
import LanguageSwitcher from "./LanguageSwitcher";

const SECTIONS = ["about", "projects", "contact"] as const;
type SectionId = (typeof SECTIONS)[number];

export default function Navbar() {
  const t = useTranslations("Nav");
  const [active, setActive] = useState<SectionId | null>(null);
  const driving = useTour().mode === "drive";

  useEffect(() => {
    // Track which section crosses the middle band of the viewport.
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(entry.target.id as SectionId);
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );

    SECTIONS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    // Clear the highlight when the user scrolls back to the hero.
    const onScroll = () => {
      if (window.scrollY < 200) setActive(null);
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  if (driving) return null;

  return (
    <header className="fixed inset-x-0 pointer-events-none top-4 z-50 flex justify-center px-3 min-[900px]:justify-end min-[900px]:px-5">
      <nav className="pointer-events-auto flex items-center gap-1 rounded-xl bg-background py-1.5 pl-4 pr-1.5 shadow-lg shadow-black/25 sm:gap-2 sm:pl-5">
        <a href="#" className="mr-1 text-base font-extrabold text-white sm:mr-3">
          <span className="sm:hidden">a</span>
          <span className="hidden sm:inline">atilla</span>
          <span className="text-accent">.</span>
          <span className="hidden sm:inline">dev</span>
        </a>

        {SECTIONS.map((id) => (
          <a
            key={id}
            href={`#${id}`}
            className="relative rounded-lg px-3 py-1.5 text-xs font-semibold text-white/85 transition-colors hover:text-white sm:px-4 sm:text-sm"
          >
            {active === id && (
              <motion.span
                layoutId="nav-active-pill"
                className="absolute inset-0 rounded-lg bg-white/15"
                transition={{ type: "spring", stiffness: 400, damping: 32 }}
              />
            )}
            <span className="relative">{t(id)}</span>
          </a>
        ))}

        <LanguageSwitcher />
      </nav>
    </header>
  );
}