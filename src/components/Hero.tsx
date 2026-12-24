import { ArrowRight, ArrowUp, Download } from "lucide-react";
import { useTranslations } from "next-intl";
import Sign from "./Sign";
import Stop from "./Stop";

export default function Hero() {
  const t = useTranslations("Hero");
  const row =
    "group flex items-center gap-4 border-t-[3px] border-white py-3.5 text-lg font-bold transition-colors hover:text-sign-yellow sm:text-xl";
  const icon = "h-6 w-6 shrink-0 transition-transform duration-300";

  return (
    <Stop as="section" stop="hero">
      <Sign tone="green">
        <p className="text-lg font-bold">{t("eyebrow")}</p>
        <h1 className="mt-1 text-[clamp(2.4rem,4.6vw,4.5rem)] font-black leading-[1.02] tracking-tight">
          {t("title")}
        </h1>
        <p className="mb-6 mt-4 text-lg leading-snug">
          {t("subtitle")} {t("hint")}
        </p>
        <a href="#projects" className={row}>
          <ArrowUp strokeWidth={3} className={`${icon} group-hover:-translate-y-1`} />
          {t("cta")}
        </a>
        <a href="#contact" className={row}>
          <ArrowRight strokeWidth={3} className={`${icon} group-hover:translate-x-1`} />
          {t("contact")}
        </a>
        <a href="/cv/Atilla-Gungor-CV.pdf" download className={`${row} pb-0`}>
          <Download strokeWidth={3} className={`${icon} group-hover:translate-y-1`} />
          {t("cv")}
        </a>
      </Sign>
    </Stop>
  );
}
