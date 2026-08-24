import clsx from "clsx";
import { useLanguage } from "../context/LanguageContext";

export default function LanguageSwitcher() {
  const { lang, setLang } = useLanguage();
  return (
    <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
      <button
        onClick={() => setLang("en")}
        className={clsx("rounded-md px-2.5 py-1.5", lang === "en" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500")}
      >
        EN
      </button>
      <button
        onClick={() => setLang("ru")}
        className={clsx("rounded-md px-2.5 py-1.5", lang === "ru" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500")}
      >
        RU
      </button>
    </div>
  );
}
