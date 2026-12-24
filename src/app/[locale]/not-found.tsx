import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import Sign from "@/components/Sign";

export default function NotFound() {
  const t = useTranslations("NotFound");

  return (
    <main className="flex min-h-[100svh] items-center justify-center px-4">
      <Sign tone="brown" className="max-w-xl">
        <p className="text-lg font-bold">{t("label")}</p>
        <h1 className="mt-1 text-4xl font-black tracking-tight sm:text-6xl">404. {t("title")}</h1>
        <p className="mt-4 text-lg">{t("description")}</p>
        <Link
          href="/"
          className="mt-7 inline-flex h-12 items-center rounded-lg bg-white px-5 text-lg font-extrabold text-sign-brown transition-colors hover:bg-sign-yellow"
        >
          {t("home")}
        </Link>
      </Sign>
    </main>
  );
}
