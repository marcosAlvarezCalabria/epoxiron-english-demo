import { useI18n } from "@/i18n/LanguageProvider";
import type { DeliveryNoteStatus } from "@/domain/entities";

const statuses = {
  DRAFT: { label: "Borrador", tone: "" },
  PENDING: { label: "Pendiente", tone: "epx-status-pending" },
  REVIEWED: { label: "Revisado", tone: "epx-status-reviewed" },
  INVOICED: { label: "Facturado", tone: "epx-status-invoiced" }
} as const;

export const StatusBadge = ({ status }: { status: DeliveryNoteStatus }) => {
  const { t } = useI18n();
  const { label, tone } = statuses[status];
  return <span className={`epx-status ${tone}`}>{t(label)}</span>;
};
