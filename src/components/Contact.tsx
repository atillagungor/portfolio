import { useTranslations } from "next-intl";
import { ArrowUpRight } from "lucide-react";
import Sign from "./Sign";
import Stop from "./Stop";

const links = [
  { label: "Email", value: "atillaagungorr@gmail.com", href: "mailto:atillaagungorr@gmail.com" },
  { label: "GitHub", value: "github.com/atillagungor", href: "https://github.com/atillagungor" },
  { label: "LinkedIn", value: "in/atilla-gungor", href: "https://tr.linkedin.com/in/atilla-gungor" },
];

export default function Contact() {
  const t = useTranslations("Contact");

  return (
    <Stop as="section" stop="contact" id="contact">
      <Sign tone="blue">
        <h2 className="text-[clamp(2.4rem,4.6vw,4.5rem)] font-black leading-[1.02] tracking-tight">
          {t("line1")} {t("line2")}
        </h2>
        <p className="mb-6 mt-4 text-lg leading-snug">{t("subtitle")}</p>
        <ul>
          {links.map((link) => (
            <li key={link.label} className="border-t-[3px] border-white">
              <a
                href={link.href}
                target={link.href.startsWith("http") ? "_blank" : undefined}
                rel="noopener noreferrer"
                className="group flex items-center justify-between gap-4 py-4 transition-colors hover:text-sign-yellow"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-bold">{link.label}</span>
                  <span className="block break-words text-lg font-extrabold leading-tight xl:text-2xl">{link.value}</span>
                </span>
                <ArrowUpRight strokeWidth={3} className="h-6 w-6 shrink-0 transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1" />
              </a>
            </li>
          ))}
        </ul>
      </Sign>
    </Stop>
  );
}
