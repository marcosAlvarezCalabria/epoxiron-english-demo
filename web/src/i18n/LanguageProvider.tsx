import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createFormatters, hasMessage, languageStorageKey, readPreferredLanguage, translate, type Language } from "./locale";
import type { MessageKey } from "./messages";

const errorMessageKey = (status?: number): MessageKey => {
  if (status === 0) return "Error de conexión";
  if (status === 400 || status === 422) return "Datos inválidos";
  if (status === 401) return "No autorizado";
  if (status === 403 || status === 404) return "No encontrado";
  if (status === 429) return "Demasiadas solicitudes";
  if (status === 503) return "Base de datos no disponible";
  return "Error inesperado";
};

const createLocale = (language: Language, setLanguage: (language: Language) => void) => ({
  language,
  setLanguage,
  t: (key: MessageKey, values?: Readonly<Record<string, string | number>>) => translate(language, key, values),
  localize: (key: string) => hasMessage(key) ? translate(language, key) : key,
  localizeError: (message: string, status?: number) =>
    translate(language, hasMessage(message) ? message : errorMessageKey(status)),
  count: (count: number, singular: MessageKey, plural: MessageKey) =>
    translate(language, count === 1 ? singular : plural, { count }),
  ...createFormatters(language)
});

const LanguageContext = createContext<ReturnType<typeof createLocale> | null>(null);

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguage] = useState<Language>(readPreferredLanguage);
  useEffect(() => {
    document.documentElement.lang = language;
    try { window.localStorage.setItem(languageStorageKey, language); } catch { /* Keep the language for this visit. */ }
  }, [language]);
  const locale = useMemo(() => createLocale(language, setLanguage), [language]);
  return <LanguageContext.Provider value={locale}>{children}</LanguageContext.Provider>;
};

export const useI18n = () => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("LanguageProvider is missing");
  return context;
};
