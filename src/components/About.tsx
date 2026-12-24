import { useTranslations } from "next-intl";
import Sign from "./Sign";
import SkillList from "./SkillList";
import Stop from "./Stop";

export default function About() {
  const t = useTranslations("About");

  return (
    <Stop as="section" stop="about" id="about">
      <Sign tone="blue">
        <h2 className="text-2xl font-extrabold leading-[1.15] tracking-tight sm:text-[1.75rem]">
          {t("heading")}
        </h2>
        <p className="mt-3 leading-normal">{t("body")}</p>
        <SkillList />
      </Sign>
    </Stop>
  );
}
