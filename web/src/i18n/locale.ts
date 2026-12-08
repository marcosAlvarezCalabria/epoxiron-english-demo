import { englishMessages, spanishMessages, type MessageKey } from "./messages";

export type Language = "en" | "es";
export const languageStorageKey = "epoxiron.demo.language";
export const resolveLanguage = (value: string | null | undefined): Language => value === "es" ? "es" : "en";
export const readPreferredLanguage = (): Language => {
  try { return resolveLanguage(window.localStorage.getItem(languageStorageKey)); }
  catch { return "en"; }
};
const locales = { en: "en-IE", es: "es-ES" } as const;
type Values = Readonly<Record<string, string | number>>;

export const localDateInputValue = (date: Date): string =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0")).join("-");

export const hasMessage = (key: string): key is MessageKey => Object.hasOwn(englishMessages, key);

export const translate = (language: Language, key: MessageKey, values: Values = {}): string => {
  const message = (language === "es" ? spanishMessages[key] : englishMessages[key]) ?? englishMessages[key];
  return message.replace(/\{(\w+)\}/g, (original, name: string) => {
    const value = values[name];
    return typeof value === "number" ? new Intl.NumberFormat(locales[language]).format(value) : value ?? original;
  });
};

const asDate = (input: Date | string) => {
  if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const [year, month, day] = input.split("-").map(Number);
    return new Date(year, month - 1, day);
  }
  return new Date(input);
};

export const createFormatters = (language: Language) => {
  const locale = locales[language];
  const currency = new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" });
  const date = new Intl.DateTimeFormat(locale);
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });
  return {
    locale,
    formatCurrency: (value: number | string) => currency.format(Number(value)),
    formatNumber: (value: number, options?: Intl.NumberFormatOptions) => new Intl.NumberFormat(locale, options).format(value),
    formatDate: (value: Date | string, options?: Intl.DateTimeFormatOptions) => {
      const parsed = asDate(value);
      if (!Number.isFinite(parsed.getTime())) return "—";
      return (options ? new Intl.DateTimeFormat(locale, options) : date).format(parsed);
    },
    formatTime: (value: Date | string) => {
      const parsed = asDate(value);
      return Number.isFinite(parsed.getTime()) ? time.format(parsed) : "—";
    }
  };
};
