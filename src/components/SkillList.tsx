"use client";

import { useTranslations } from "next-intl";
import { skillGroups } from "@/data/skills";
import { tour } from "@/world/store";

/** Every skill is also a crate in the scene; pressing it here sends that crate flying. */
export default function SkillList() {
  const t = useTranslations("About");
  return (
    <dl className="mt-6 grid gap-3.5">
      {skillGroups.map((group) => (
        <div key={group.key} className="sm:grid sm:grid-cols-[7.5rem_1fr]">
          <dt className="mb-1.5 pt-1 text-sm font-bold">{t(`groups.${group.key}`)}</dt>
          <dd className="flex flex-wrap gap-1.5">
            {group.skills.map((skill) => (
              <button
                key={skill}
                type="button"
                onClick={() => tour.world()?.launch(skill)}
                className="rounded-md bg-white px-2.5 py-1 text-sm font-bold transition hover:-translate-y-0.5 hover:bg-sign-yellow"
                style={{ color: `color-mix(in srgb, ${group.color} 80%, #000)` }}
              >
                {skill}
              </button>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}
