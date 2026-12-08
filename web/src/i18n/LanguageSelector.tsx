import { useI18n } from "./LanguageProvider";
import { resolveLanguage } from "./locale";

export const LanguageSelector = () => {
  const { language, t, setLanguage } = useI18n();
  return (
    <select
      aria-label={t("Idioma")}
      className="min-h-11 max-w-full rounded-lg border border-[var(--epx-surface-raised)] bg-white px-2 text-sm font-semibold text-[var(--epx-text)]"
      onChange={(event) => setLanguage(resolveLanguage(event.target.value))}
      value={language}
    >
      <option lang="en" value="en">English</option>
      <option lang="es" value="es">Español</option>
    </select>
  );
};
