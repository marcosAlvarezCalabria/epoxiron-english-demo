import { useI18n } from "@/i18n/LanguageProvider";
interface ApiErrorStateProps {
  message: string;
  title?: string;
  status?: number;
}

export const ApiErrorState = ({
  message,
  title,
  status
}: ApiErrorStateProps) => {
  const { t, localizeError } = useI18n();
  return (
    <div className="rounded-xl border border-[#d3a29b] bg-[var(--epx-danger-soft)] p-4 text-[var(--epx-danger)]" role="alert">
      <p className="text-sm font-bold">
        {title ?? t("No se pudieron cargar los datos")}
      </p>
      <p className="mt-1 text-sm leading-6">{localizeError(message, status)}</p>
    </div>
  );
};
