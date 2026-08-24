import { createContext, useContext, useMemo, useState, ReactNode } from "react";
import { Language, translations } from "../i18n/translations";

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: string) => string;
  tEnum: (value: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

function detectDefaultLanguage(): Language {
  const stored = localStorage.getItem("crm_lang");
  if (stored === "en" || stored === "ru") return stored;
  return navigator.language.toLowerCase().startsWith("ru") ? "ru" : "en";
}

function lookup(dict: Record<string, any>, key: string): string | undefined {
  return key.split(".").reduce<any>((acc, part) => (acc && typeof acc === "object" ? acc[part] : undefined), dict);
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(detectDefaultLanguage);

  function setLang(next: Language) {
    localStorage.setItem("crm_lang", next);
    setLangState(next);
  }

  const value = useMemo<LanguageContextValue>(() => {
    const dict = translations[lang];
    return {
      lang,
      setLang,
      t: (key: string) => lookup(dict, key) ?? key,
      tEnum: (val: string) => lookup(dict, `enums.${val}`) ?? val,
    };
  }, [lang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}
