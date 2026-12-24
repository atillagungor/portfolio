import { useTranslations } from "next-intl";
import Sign from "./Sign";
import Stop from "./Stop";

// Chronological, so the drive follows the career
const items = [
  { key: "kocaeli", type: "education" },
  { key: "anadolu", type: "education" },
  { key: "etstur", type: "work" },
  { key: "mercanlar", type: "work" },
] as const;

export default function Experience() {
  const t = useTranslations("Experience");

  return (
    <section id="experience" className="space-y-[15vh] min-[900px]:space-y-[50vh]">
      {items.map(({ key, type }, i) => (
        <Stop key={key} stop={key}>
          {i === 0 && (
            <div className="sign mb-3 bg-sign-brown px-9 py-6">
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t("heading")}</h2>
              <p>{t("subtitle")}</p>
            </div>
          )}
          <Sign tone="brown">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="rounded-md bg-white px-3 pb-0.5 pt-1.5 text-xl font-black text-sign-brown">
                {t(`items.${key}.period`)}
              </span>
              <span className="font-bold">{t(`types.${type}`)}</span>
            </div>
            <h3 className="mt-5 text-3xl font-black leading-tight tracking-tight sm:text-4xl">
              {t(`items.${key}.org`)}
            </h3>
            <p className="mt-1 text-xl font-bold">{t(`items.${key}.role`)}</p>
            <ul className="mt-5 list-disc space-y-2 pl-5 leading-snug marker:text-sign-yellow">
              {(t.raw(`items.${key}.bullets`) as string[]).map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          </Sign>
        </Stop>
      ))}
    </section>
  );
}
