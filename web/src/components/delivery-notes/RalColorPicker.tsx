import { useI18n } from "@/i18n/LanguageProvider";
import { colourFamily, colourName } from "@/i18n/ralLabels";
import { useDialogFocus } from "@/lib/useDialogFocus";
import { CheckIcon, MagnifyingGlassIcon, SwatchIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { useMemo, useState } from "react";
import {
  DELIVERY_NOTE_TEXTURE_OPTIONS
} from "@/constants/deliveryNoteTextures";
import type { DeliveryNoteTexture } from "@/domain/entities";
import {
  getRalColor,
  RAL_COLORS,
  RAL_FAMILY_ORDER
} from "@/constants/ralColors";

interface RalColorPickerProps {
  onChange: (ral: string) => void;
  onTextureChange: (texture: DeliveryNoteTexture) => void;
  texture: DeliveryNoteTexture;
  value: string;
}

const groupedEntries = RAL_FAMILY_ORDER.map((family) => ({
  family,
  colors: Object.entries(RAL_COLORS)
    .filter(([, color]) => color.family === family)
    .sort(([left], [right]) => left.localeCompare(right))
}));

const getSwatchTextColor = (hex: string) => {
  const normalized = hex.replace("#", "");
  const linear = (index: number) => {
    const channel = Number.parseInt(normalized.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  };
  const luminance = linear(0) * 0.2126 + linear(2) * 0.7152 + linear(4) * 0.0722;
  return luminance >= 0.18 ? "#000000" : "#ffffff";
};

export const RalColorPicker = ({ onChange, onTextureChange, texture, value }: RalColorPickerProps) => {
  const { t, language } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");

  const selected = getRalColor(value);

  const visibleGroups = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return groupedEntries;
    }

    return groupedEntries
      .map((group) => ({
        ...group,
        colors: group.colors.filter(([code, color]) =>
          `${code} ${colourName(code, language)} ${colourFamily(group.family, language)} ${color.name} ${group.family}`.toLowerCase().includes(query)
        )
      }))
      .filter((group) => group.colors.length > 0);
  }, [language, search]);

  const close = () => {
    setIsOpen(false);
    setSearch("");
  };
  const pickerRef = useDialogFocus(isOpen, close);

  return (
    <>
      <button
        className="flex w-full items-center justify-between gap-3 border border-[var(--epx-surface-raised)] bg-white px-4 py-3 text-left text-[var(--epx-text)]"
        onClick={() => setIsOpen(true)}
        type="button"
      >
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
            {t("Color RAL")}
          </p>
          <div className="mt-2 flex items-center gap-3">
            <span
              className="h-9 w-9 shrink-0 border border-[var(--epx-surface-raised)]"
              style={{ backgroundColor: selected?.hex ?? "#111111" }}
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--epx-text)]">
                {value}
              </p>
              <p className="truncate text-xs text-[var(--epx-text-muted)]">
                {selected ? `${colourName(value, language)} · ${t(texture)}` : t("Selecciona color y textura")}
              </p>
            </div>
          </div>
        </div>
        <SwatchIcon className="h-5 w-5 shrink-0 text-[var(--epx-accent-strong)]" />
      </button>

      {isOpen ? (
        <div className="fixed inset-0 z-50 epx-overlay ">
          <button
            aria-hidden="true"
            className="absolute inset-0"
            onClick={close}
            tabIndex={-1}
            type="button"
          />

          <div aria-labelledby="ral-picker-title" aria-modal="true" className="absolute inset-x-0 bottom-0 top-10 mx-auto flex max-w-4xl flex-col overflow-hidden rounded-t-xl bg-white shadow-[var(--epx-floating-shadow)] sm:inset-10 sm:rounded-xl" ref={pickerRef} role="dialog" tabIndex={-1}>
            <div className="flex items-start justify-between gap-3 border-b border-[var(--epx-surface-raised)] px-4 py-4 sm:px-6">
              <div>
                <h3 className="text-lg font-bold text-[var(--epx-text)]" id="ral-picker-title">
                  {selected ? `${value} – ${colourName(value, language)}` : value}
                  {!value ? t("Selecciona color y textura") : null}
                </h3>
                <p className="mt-1 text-sm text-[var(--epx-text-muted)]">{t(texture)}</p>
              </div>
              <button
                aria-label={t("Cerrar selector RAL")}
                className="epx-button"
                onClick={close}
                type="button"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="border-b border-[var(--epx-surface-raised)] px-4 py-3 sm:px-6">
              <label className="flex items-center gap-3 border border-[var(--epx-surface-raised)] bg-white px-4 py-3">
                <MagnifyingGlassIcon className="h-5 w-5 text-[var(--epx-text-muted)]" />
                <input
                  className="w-full bg-transparent text-sm text-[var(--epx-text)] outline-none placeholder:text-[var(--epx-text-muted)]"
                  aria-label={t("Buscar por codigo, familia o nombre")}
                  data-dialog-focus
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t("Buscar por codigo, familia o nombre")}
                  value={search}
                />
              </label>
            </div>

            <div className="border-b border-[var(--epx-surface-raised)] px-4 py-4 sm:px-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
                {t("Textura")}
              </p>
              <div className="mt-3 flex gap-2 overflow-x-auto">
                {DELIVERY_NOTE_TEXTURE_OPTIONS.map((option) => (
                  <button
                    className={`shrink-0 border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                      texture === option.value
                        ? "border-[var(--epx-accent-line)] bg-[var(--epx-accent-soft)] text-[var(--epx-text)]"
                        : "border-[var(--epx-surface-raised)] bg-white text-[var(--epx-text-muted)]"
                    }`}
                    key={option.value}
                    onClick={() => onTextureChange(option.value)}
                    type="button"
                  >
                    {t(option.value)}
                  </button>
                ))}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              <div className="space-y-6">
                {visibleGroups.map((group) => (
                  <section className="space-y-3" key={group.family}>
                    <h4 className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
                      {colourFamily(group.family, language)}
                    </h4>
                    <div className="grid grid-cols-6 gap-2 sm:grid-cols-8 lg:grid-cols-10">
                      {group.colors.map(([code, color]) => {
                        const isSelected = value === code;
                        const isRalCode = /^RAL \d{4}$/u.test(code);
                        const swatchTextColor = getSwatchTextColor(color.hex);
                        return (
                          <button
                            aria-label={`${code} ${colourName(code, language)}`}
                            className={`relative flex h-11 items-center justify-center border px-1 text-center transition-transform hover:scale-[1.03] ${
                              isRalCode ? "w-16" : "col-span-2 w-full"
                            } ${
                              isSelected
                                ? "border-[var(--epx-accent)] ring-2 ring-[var(--epx-accent)]/40"
                                : "border-[var(--epx-surface-raised)]"
                            }`}
                            key={code}
                            onClick={() => {
                              onChange(code);
                              close();
                            }}
                            style={{ backgroundColor: color.hex }}
                            title={`${code} – ${colourName(code, language)}`}
                            type="button"
                          >
                            <span
                              className={`pointer-events-none font-semibold uppercase ${
                                isRalCode
                                  ? "text-[10px] tracking-[0.08em]"
                                  : "px-1 text-[9px] leading-tight tracking-[0.04em]"
                              }`}
                              style={{ color: swatchTextColor }}
                            >
                              {isRalCode ? code.replace("RAL ", "") : colourName(code, language)}
                            </span>
                            {isSelected ? (
                              <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#123b4a] text-white">
                                <CheckIcon className="h-4 w-4" />
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
};
