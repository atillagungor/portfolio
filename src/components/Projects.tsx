import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { projects } from "@/data/projects";
import type { StopId } from "@/world/route";
import Sign from "./Sign";
import Stop from "./Stop";

export default function Projects() {
  const t = useTranslations("Projects");

  return (
    <section id="projects" className="space-y-[15vh] min-[900px]:space-y-[50vh]">
      {projects.map((project, i) => {
        const title = t(`items.${project.key}.title`);
        return (
          <Stop key={project.key} stop={project.key as StopId}>
            {i === 0 && (
              <div className="sign mb-3 bg-sign-green px-9 py-6">
                <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t("heading")}</h2>
                <p>{t("subtitle")}</p>
              </div>
            )}
            <Sign tone="green">
              <h3 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl">{title}</h3>
              <p className="mt-3 text-lg leading-snug">{t(`items.${project.key}.description`)}</p>
              {/* The billboard is hard to read on phones, so repeat the screenshot here */}
              {project.image && (
                <Image
                  src={project.image}
                  alt={title}
                  width={1200}
                  height={630}
                  sizes="92vw"
                  className="mt-4 aspect-[2/1] w-full rounded-lg object-cover object-left-top min-[900px]:hidden"
                />
              )}
              <p className="mt-4 font-bold">{project.tags.join(", ")}</p>
              <a
                href={project.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${t("view")}: ${title}`}
                className="group mt-6 inline-flex h-12 items-center gap-2 rounded-lg bg-white px-5 text-lg font-extrabold text-sign-green transition-colors hover:bg-sign-yellow hover:text-background"
              >
                {t("view")}
                <ArrowUpRight strokeWidth={3} className="h-5 w-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
            </Sign>
          </Stop>
        );
      })}
    </section>
  );
}
