import { useI18n } from "@/i18n/LanguageProvider";
import { useDialogFocus } from "@/lib/useDialogFocus";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { calculatePricePreview } from "@/application/use-cases";
import { RalColorPicker } from "@/components/delivery-notes/RalColorPicker";
import type {
  Customer,
  DeliveryNoteItemDraft,
  DeliveryNotePricingMode,
  DeliveryNoteTexture
} from "@/domain/entities";
import {
  inferEmbeddedColorAndTexture,
  normalizeDeliveryNoteDescriptionInput,
  normalizeSpecialPieceName
} from "@/lib/deliveryNoteItemDescription";
import {
  parseMeters,
  parseMetersSquared,
  parseSquareMetersFromMillimeters
} from "@/lib/measurements";
import {
  quantityWheelScrollTop,
  resolveQuantityWheelScroll
} from "./quantityWheel";

export interface DeliveryNoteItemFormState {
  clientId: string;
  hasThickness: boolean;
  hasPrimer: boolean;
  saveAsSpecialPiece: boolean;
  customUnitPrice: string;
  description: string;
  color: string;
  pricingMode: DeliveryNotePricingMode;
  texture: DeliveryNoteTexture;
  linearMeters: string;
  quantity: string;
  squareMeters: string;
  widthMm: string;
  heightMm: string;
}

interface DeliveryNoteItemFieldErrors {
  color?: string;
  customUnitPrice?: string;
  description?: string;
  dimensions?: string;
  quantity?: string;
}

interface PricePreviewState {
  totalPrice: number;
  unitPrice: number;
}

interface ItemFormSheetProps {
  availableTemplates: string[];
  customer: Customer | null;
  customerId: string;
  initialItem: DeliveryNoteItemFormState;
  isOpen: boolean;
  mode: "create" | "edit";
  onClose: () => void;
  onSave: (item: DeliveryNoteItemFormState) => void;
}

const emptyErrors: DeliveryNoteItemFieldErrors = {};
const quantityOptions = Array.from({ length: 1000 }, (_, index) => index + 1);
const quantityWheelItemHeight = 34;

const parseDecimal = (value: string) => {
  const normalized = value.trim().replace(",", ".");
  return normalized ? Number.parseFloat(normalized) : null;
};

const clampQuantity = (value: string) => {
  const parsed = Number.parseInt(value || "1", 10);
  return Math.min(quantityOptions.length, Math.max(1, parsed)).toString();
};

const normalizeItem = (item: DeliveryNoteItemFormState): DeliveryNoteItemDraft => ({
  color: item.color.trim(),
  customUnitPrice: parseDecimal(item.customUnitPrice),
  description: normalizeDeliveryNoteDescriptionInput(item.description),
  linearMeters: parseMeters(item.linearMeters),
  pricingMode: item.pricingMode,
  primer: item.hasPrimer,
  quantity: Number.parseInt(item.quantity || "1", 10),
  saveAsSpecialPiece: item.saveAsSpecialPiece,
  squareMeters:
    parseSquareMetersFromMillimeters(item.widthMm, item.heightMm) ??
    parseMetersSquared(item.squareMeters),
  widthMm: parseDecimal(item.widthMm),
  heightMm: parseDecimal(item.heightMm),
  texture: item.texture,
  thickness: item.hasThickness ? 1 : null
});

export const ItemFormSheet = ({
  availableTemplates,
  customer,
  customerId,
  initialItem,
  isOpen,
  mode,
  onClose,
  onSave
}: ItemFormSheetProps) => {
  const { t, localize, count, formatCurrency, formatNumber } = useI18n();
  const [item, setItem] = useState<DeliveryNoteItemFormState>(initialItem);
  const [fieldErrors, setFieldErrors] = useState<DeliveryNoteItemFieldErrors>(emptyErrors);
  const [priceResult, setPriceResult] = useState<{
    item: typeof item;
    customerId: string;
    pricing: PricePreviewState | null;
  } | null>(null);
  const currentPrice = priceResult?.customerId === customerId && priceResult.item === item ? priceResult : null;
  const preview = currentPrice?.pricing;
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [templateSearch, setTemplateSearch] = useState("");
  const [showAllSpecialPieces, setShowAllSpecialPieces] = useState(false);
  const [isQuantityInputFocused, setIsQuantityInputFocused] = useState(false);
  const quantityWheelRef = useRef<HTMLDivElement | null>(null);
  const isQuantityWheelUserInitiatedRef = useRef(false);
  const quantityWheelInteractionTimeoutRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (!isOpen) {
      return;
    }

    isQuantityWheelUserInitiatedRef.current = false;
    setItem(initialItem);
    setFieldErrors(emptyErrors);
    setPriceResult(null);
    setTemplateSearch("");
    setShowAllSpecialPieces(false);
    setIsQuantityInputFocused(false);
  }, [initialItem.clientId, isOpen]);

  useLayoutEffect(() => {
    if (!isOpen || isQuantityInputFocused) {
      return;
    }

    isQuantityWheelUserInitiatedRef.current = false;
    const wheel = quantityWheelRef.current;
    if (wheel) {
      wheel.scrollTop = quantityWheelScrollTop(
        item.quantity,
        quantityWheelItemHeight,
        quantityOptions.length
      );
    }
  }, [isOpen, isQuantityInputFocused, item.quantity]);

  useEffect(
    () => () => {
      if (quantityWheelInteractionTimeoutRef.current != null) {
        window.clearTimeout(quantityWheelInteractionTimeoutRef.current);
      }
    },
    []
  );

  const markQuantityWheelInteraction = () => {
    isQuantityWheelUserInitiatedRef.current = true;
    if (quantityWheelInteractionTimeoutRef.current != null) {
      window.clearTimeout(quantityWheelInteractionTimeoutRef.current);
    }
    quantityWheelInteractionTimeoutRef.current = window.setTimeout(() => {
      isQuantityWheelUserInitiatedRef.current = false;
    }, 250);
  };

  useEffect(() => {
    const quantity = Number.parseInt(item.quantity || "0", 10);
    if (!isOpen || !customerId || quantity <= 0 || !item.description.trim() || !item.color.trim()) {
      setIsPreviewLoading(false);
      return;
    }

    let active = true;
    setIsPreviewLoading(true);
    const timeout = window.setTimeout(() => {
      void calculatePricePreview(customerId, normalizeItem(item))
        .then(({ pricing }) => {
          if (active) setPriceResult({ item, customerId, pricing });
        })
        .catch(() => {
          if (active) setPriceResult({ item, customerId, pricing: null });
        })
        .finally(() => {
          if (active) setIsPreviewLoading(false);
        });
    }, 220);

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [customerId, isOpen, item]);

  const selectedTemplateLabel = useMemo(
    () => availableTemplates.find((template) => template === item.description) ?? null,
    [availableTemplates, item.description]
  );
  const filteredSpecialPieces = useMemo(() => {
    const search = templateSearch.trim().toLowerCase();
    const pieces = customer?.specialPieces ?? [];

    if (showAllSpecialPieces) {
      return pieces;
    }

    if (!search) {
      return [];
    }

    return pieces.filter((piece) => piece.name.toLowerCase().includes(search));
  }, [customer?.specialPieces, showAllSpecialPieces, templateSearch]);
  const hasTypedTemplateSearch = templateSearch.trim().length > 0;
  const shouldShowSpecialPieceResults = showAllSpecialPieces || hasTypedTemplateSearch;
  const calculatedSquareMeters = parseSquareMetersFromMillimeters(
    item.widthMm,
    item.heightMm
  );

  const close = () => {
    onClose();
  };
  const sheetRef = useDialogFocus(isOpen, close);

  const handleSave = () => {
    const nextErrors: DeliveryNoteItemFieldErrors = {};
    const quantity = Number(item.quantity);
    const matchedSpecialPiece = customer?.specialPieces.find(
      (piece) => normalizeSpecialPieceName(piece.name) === normalizeSpecialPieceName(item.description)
    );

    if (!item.description.trim()) {
      nextErrors.description = t("Escribe una pieza o selecciona una especial.");
    }

    if (!item.color.trim()) {
      nextErrors.color = t("Selecciona un color.");
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) {
      nextErrors.quantity = t("La cantidad debe ser un entero entre 1 y 1000.");
    }

    const widthMm = parseDecimal(item.widthMm);
    const heightMm = parseDecimal(item.heightMm);
    if (
      item.pricingMode === "DIMENSIONS" &&
      ((widthMm == null) !== (heightMm == null) ||
        (widthMm != null && widthMm <= 0) ||
        (heightMm != null && heightMm <= 0))
    ) {
      nextErrors.dimensions = t("Indica ancho y alto completos, ambos mayores que 0 mm.");
    }

    if (item.pricingMode === "UNIT" && !item.customUnitPrice.trim() && !matchedSpecialPiece) {
      nextErrors.customUnitPrice = t("Indica un precio por unidad o usa una pieza especial existente.");
    }

    setFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    onSave(item);
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 epx-overlay ">
      <div className="absolute inset-0" />

      <div className="absolute inset-0 sm:flex sm:items-center sm:justify-center sm:p-6">
        <div aria-labelledby="item-editor-title" aria-modal="true" className="relative flex h-full w-full flex-col overflow-hidden bg-white shadow-[var(--epx-floating-shadow)] sm:h-auto sm:max-h-[92dvh] sm:max-w-2xl sm:rounded-xl" ref={sheetRef} role="dialog" tabIndex={-1}>
          <div className="flex items-start justify-between gap-3 border-b border-[var(--epx-surface-raised)] px-5 py-4 sm:px-6">
            <div>
              <h3 className="text-lg font-bold text-[var(--epx-text)]" id="item-editor-title">
                {mode === "create" ? t("Configura la pieza") : t("Actualiza la pieza")}
              </h3>
            </div>
            <button
              aria-label={t("Cerrar editor")}
              className="epx-button"
              onClick={close}
              type="button"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>

          <div className="border-b border-[var(--epx-surface-raised)] bg-[var(--epx-accent-soft)] px-5 py-1.5 sm:px-6">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--epx-text-muted)]">
              <span className="font-semibold uppercase tracking-[0.16em]">
                {t("Precio")}
              </span>
              <span className="text-[var(--epx-text-muted)]">|</span>
              <span className="text-base font-bold text-[var(--epx-text)]">
                {preview ? formatCurrency(preview.totalPrice) : "—"}
              </span>
              <span className="text-[var(--epx-text-muted)]">|</span>
              <span>{item.pricingMode === "UNIT" ? t("Unidad") : t("M / mm x mm")}</span>
              {preview ? (
                <>
                  <span className="text-[var(--epx-text-muted)]">|</span>
                  <span className="text-[var(--epx-text-muted)]">{t("Unitario")} {formatCurrency(preview.unitPrice)}</span>
                </>
              ) : null}
              {isPreviewLoading ? (
                <>
                  <span className="text-[var(--epx-text-muted)]">|</span>
                  <span className="font-medium text-[var(--epx-accent-strong)]">{t("Calculando")}</span>
                </>
              ) : null}
            </div>
            <div className="hidden">
              <p className="text-xl font-bold text-[var(--epx-text)] sm:text-2xl">
                {preview ? formatCurrency(preview.totalPrice) : "—"}
              </p>
              {isPreviewLoading ? (
                <span className="text-xs text-[var(--epx-accent-strong)]">{t("Calculando...")}</span>
              ) : null}
            </div>
            {preview ? (
                <p className="hidden">
                {t("Base viva · Unitario")} {formatCurrency(preview.unitPrice)}
              </p>
            ) : null}
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
            <div>
              <label className="mb-1.5 block text-sm font-semibold" htmlFor="piece-description">
                {t("Descripción de la pieza")}
              </label>
              <input
                aria-describedby={fieldErrors.description ? "piece-description-error" : undefined}
                aria-invalid={Boolean(fieldErrors.description)}
                className={`w-full rounded-lg border px-4 py-3 text-sm text-[var(--epx-text)] outline-none ${
                  fieldErrors.description
                    ? "border-[#d3a29b] bg-[var(--epx-danger-soft)]"
                    : "border-[var(--epx-surface-raised)] bg-white"
                }`}
                id="piece-description"
                onChange={(event) => {
                  setItem((current) => ({ ...current, description: event.target.value }));
                  setFieldErrors((current) => ({ ...current, description: undefined }));
                }}
                value={item.description}
              />
              {fieldErrors.description ? (
                <p className="mt-2 text-sm text-[var(--epx-danger)]" id="piece-description-error" role="alert">{fieldErrors.description}</p>
              ) : null}
            </div>

            {availableTemplates.length ? (
              <div className="space-y-3 border border-[var(--epx-accent)]/25 bg-[var(--epx-accent-soft)] p-3">
                <div className="flex items-center justify-between gap-3 border border-[var(--epx-accent-line)] bg-[var(--epx-accent-soft)] px-4 py-3">
                  <span className="text-sm font-semibold text-[var(--epx-text)]">
                    {selectedTemplateLabel ? t("Pieza especial seleccionada: {name}", { name: selectedTemplateLabel }) : t("Buscador de piezas especiales")}
                  </span>
                  <button
                    className="border border-[var(--epx-surface-raised)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--epx-text)]"
                    onClick={() => {
                      setShowAllSpecialPieces((current) => !current);
                      setTemplateSearch("");
                    }}
                    type="button"
                  >
                    {showAllSpecialPieces
                      ? t("Ocultar")
                      : count(customer?.specialPieces.length ?? 0, "1 pieza", "{count} piezas")}
                  </button>
                </div>

                <div className="space-y-2">
                    <label className="block text-sm font-semibold" htmlFor="piece-template-search">
                      {t("Buscar pieza especial del cliente")}
                    </label>
                    <input
                      className="w-full rounded-lg border border-[var(--epx-surface-raised)] bg-white px-3 py-2.5 text-sm text-[var(--epx-text)] outline-none"
                      id="piece-template-search"
                      onChange={(event) => {
                        setTemplateSearch(event.target.value);
                        setShowAllSpecialPieces(false);
                      }}
                      value={templateSearch}
                    />

                    {shouldShowSpecialPieceResults ? (
                      <div className="max-h-64 overflow-y-auto border border-[var(--epx-surface-raised)]">
                        {filteredSpecialPieces.length ? filteredSpecialPieces.map((piece) => (
                        <button
                          className={`flex w-full items-center justify-between border-b border-[var(--epx-surface-raised)] px-4 py-3 text-left text-sm last:border-b-0 ${
                            item.description === piece.name
                              ? "bg-[var(--epx-accent-soft)] text-[var(--epx-text)]"
                              : "text-[var(--epx-text-muted)] hover:bg-[var(--epx-surface-soft)]"
                          }`}
                          key={piece.id ?? piece.name}
                          onClick={() => {
                            const inferred = inferEmbeddedColorAndTexture(piece.name);
                            setItem((current) => ({
                              ...current,
                              color: inferred.color ?? current.color,
                              customUnitPrice: piece.price.toString(),
                              description: piece.name,
                              pricingMode: "UNIT",
                              texture: inferred.texture ?? current.texture
                            }));
                            setShowAllSpecialPieces(false);
                            setTemplateSearch("");
                          }}
                          type="button"
                        >
                          <span className="min-w-0 flex-1 pr-3">{piece.name}</span>
                          <span className="shrink-0 text-xs text-[var(--epx-text-muted)]">
                            {formatCurrency(piece.price)}
                          </span>
                          {item.description === piece.name ? (
                            <span className="ml-3 shrink-0 text-xs font-semibold text-[var(--epx-accent-strong)]">
                              {t("Seleccionada")}
                            </span>
                          ) : null}
                        </button>
                        )) : (
                          <div className="px-4 py-6 text-sm text-[var(--epx-text-muted)]">
                            {t("No hay piezas especiales que coincidan con la busqueda.")}
                          </div>
                        )}
                      </div>
                    ) : null}
                </div>
                <p className="text-xs text-[var(--epx-text-muted)]">
                  {t("Si eliges una pieza especial, el sistema usa su precio por unidad y no calcula por medidas.")}
                </p>
              </div>
            ) : null}

            <div>
              <RalColorPicker
                onChange={(color) => {
                  setItem((current) => ({ ...current, color }));
                  setFieldErrors((current) => ({ ...current, color: undefined }));
                }}
                onTextureChange={(texture) =>
                  setItem((current) => ({
                    ...current,
                    texture
                  }))
                }
                texture={item.texture}
                value={item.color}
              />
              {fieldErrors.color ? (
                <p className="mt-2 text-sm text-[var(--epx-danger)]">{fieldErrors.color}</p>
              ) : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-[160px_1fr_1fr]">
              <div className="border border-[var(--epx-surface-raised)] bg-white p-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
                  {t("Cantidad")}
                </p>
                <div className="mt-3">
                  <div className="mx-auto w-16">
                    <div className="relative overflow-hidden rounded-[18px] border border-[var(--epx-surface-raised)] bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(245,244,241,0.96))] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_18px_rgba(19,19,19,0.05)]">
                      {isQuantityInputFocused ? (
                        <div
                          className="flex items-center justify-center"
                          style={{ height: `${quantityWheelItemHeight}px` }}
                        >
                          <input
                            autoFocus
                            className="w-full bg-transparent px-1 text-center text-lg font-bold text-[var(--epx-text)] outline-none"
                            inputMode="numeric"
                            maxLength={4}
                            onBlur={() => {
                              const quantity = Number(item.quantity);
                              setFieldErrors((current) => ({
                                ...current,
                                quantity:
                                  Number.isInteger(quantity) && quantity >= 1 && quantity <= 1000
                                    ? undefined
                                    : t("La cantidad debe ser un entero entre 1 y 1000.")
                              }));
                              setIsQuantityInputFocused(false);
                            }}
                            onChange={(event) => {
                              const digitsOnly = event.target.value.replace(/\D/g, "");
                              setItem((current) => ({
                                ...current,
                                quantity: digitsOnly || ""
                              }));
                            }}
                            value={item.quantity}
                          />
                        </div>
                      ) : (
                        <>
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-2 top-1/2 z-10 rounded-xl border border-[var(--epx-accent)]/20 bg-[var(--epx-accent-soft)] shadow-[0_8px_18px_rgba(255,149,0,0.10)]"
                            style={{
                              height: `${quantityWheelItemHeight}px`,
                              transform: "translateY(-50%)"
                            }}
                          />
                          <div
                            className="overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                            onPointerDown={markQuantityWheelInteraction}
                            onPointerMove={markQuantityWheelInteraction}
                            onScroll={(event) => {
                              const scrollTop = event.currentTarget.scrollTop;
                              const isUserInitiated = isQuantityWheelUserInitiatedRef.current;
                              if (isUserInitiated) {
                                markQuantityWheelInteraction();
                              }

                              setItem((current) => {
                                const quantity = resolveQuantityWheelScroll({
                                  currentQuantity: current.quantity,
                                  isUserInitiated,
                                  itemHeight: quantityWheelItemHeight,
                                  maximumQuantity: quantityOptions.length,
                                  scrollTop
                                });

                                return current.quantity === quantity
                                  ? current
                                  : { ...current, quantity };
                              });
                            }}
                            onWheel={markQuantityWheelInteraction}
                            ref={quantityWheelRef}
                            style={{
                              height: `${quantityWheelItemHeight}px`,
                              scrollSnapType: "y mandatory"
                            }}
                          >
                            {quantityOptions.map((quantityOption) => {
                              const isSelected = item.quantity === quantityOption.toString();

                              return (
                                <button
                                  className={`relative z-20 flex w-full items-center justify-center text-center transition-all ${
                                    isSelected
                                      ? "text-lg font-bold text-[var(--epx-text)]"
                                      : "text-base font-medium text-[var(--epx-text-muted)]"
                                  }`}
                                  key={quantityOption}
                                  onClick={() => {
                                    setItem((current) => ({
                                      ...current,
                                      quantity: quantityOption.toString()
                                    }));
                                    setIsQuantityInputFocused(true);
                                  }}
                                  style={{
                                    height: `${quantityWheelItemHeight}px`,
                                    scrollSnapAlign: "center"
                                  }}
                                  type="button"
                                >
                                  {quantityOption}
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                {fieldErrors.quantity ? (
                  <p className="mt-2 text-xs text-[var(--epx-danger)]" role="alert">
                    {fieldErrors.quantity}
                  </p>
                ) : null}
              </div>

              {([
                {
                  key: "pricingMode",
                  label: t("Modo de precio")
                },
                { key: "linearMeters", label: t("Metros lineales"), placeholder: "0" }
              ] as const).map((field) =>
                field.key === "pricingMode" ? (
                  <div className="border border-[var(--epx-surface-raised)] bg-white px-4 py-3" key={field.key}>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className="block text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
                          {localize(field.label)}
                        </span>
                      </div>
                      <div className="inline-flex rounded-full border border-[var(--epx-surface-raised)] bg-[var(--epx-surface-soft)] p-1">
                        {([
                          { label: t("M / mm x mm"), value: "DIMENSIONS" },
                          { label: "Unidad", value: "UNIT" }
                        ] as const).map((option) => (
                          <button
                            className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                              item.pricingMode === option.value
                                ? "bg-[var(--epx-accent)] text-[#131313]"
                                : "text-[var(--epx-text-muted)]"
                            }`}
                            key={option.value}
                            onClick={() =>
                              setItem((current) => ({
                                ...current,
                                pricingMode: option.value
                              }))
                            }
                            type="button"
                          >
                            {localize(option.label)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : item.pricingMode === "UNIT" && field.key === "linearMeters" ? (
                  <label
                    className="border border-[var(--epx-surface-raised)] bg-white px-4 py-3"
                    key={field.key}
                  >
                    <span className="block text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
                      {t("Precio por unidad")}
                    </span>
                    <input
                      className={`mt-3 w-full bg-transparent text-lg font-semibold text-[var(--epx-text)] outline-none ${
                        fieldErrors.customUnitPrice ? "text-[var(--epx-danger)]" : ""
                      }`}
                      inputMode="decimal"
                      onChange={(event) =>
                        setItem((current) => ({
                          ...current,
                          customUnitPrice: event.target.value
                        }))
                      }
                      placeholder="0"
                      value={item.customUnitPrice}
                    />
                    {fieldErrors.customUnitPrice ? (
                      <p className="mt-2 text-sm text-[var(--epx-danger)]">{fieldErrors.customUnitPrice}</p>
                    ) : null}
                  </label>
                ) : item.pricingMode === "UNIT" ? null : (
                <label
                  className="border border-[var(--epx-surface-raised)] bg-white px-4 py-3"
                  key={field.key}
                >
                    <span className="block text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
                    {localize(field.label)}
                  </span>
                  <input
                    className="mt-3 w-full bg-transparent text-lg font-semibold text-[var(--epx-text)] outline-none"
                    inputMode="decimal"
                    onChange={(event) => {
                      setItem((current) => ({
                        ...current,
                        [field.key]: event.target.value
                      }));
                    }}
                    placeholder={field.placeholder}
                    value={item[field.key]}
                  />
                </label>
                )
              )}
              {item.pricingMode === "DIMENSIONS" ? (
                <fieldset className="border border-[var(--epx-surface-raised)] bg-white px-4 pb-4 pt-3 sm:col-span-2">
                  <legend className="px-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
                    {t("Metros cuadrados")}
                  </legend>

                  <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-3">
                    <label className="min-w-0" htmlFor="piece-width-mm">
                      <span className="block text-xs font-semibold text-[var(--epx-text)]">
                        {t("Ancho")} <span className="font-normal text-[var(--epx-text-muted)]">(mm)</span>
                      </span>
                      <span className="mt-1 flex items-center border-b border-[var(--epx-surface-raised)] focus-within:border-[var(--epx-accent)]">
                        <input
                          aria-describedby="piece-surface-status"
                          className="min-w-0 flex-1 bg-transparent py-2 text-lg font-semibold text-[var(--epx-text)] outline-none placeholder:text-[var(--epx-text-muted)]"
                          id="piece-width-mm"
                          inputMode="decimal"
                          onChange={(event) => {
                            setItem((current) => ({
                              ...current,
                              widthMm: event.target.value,
                              squareMeters: ""
                            }));
                            setFieldErrors((current) => ({ ...current, dimensions: undefined }));
                          }}
                          placeholder="2500"
                          value={item.widthMm}
                        />
                        <span className="ml-2 shrink-0 text-xs font-medium text-[var(--epx-text-muted)]">mm</span>
                      </span>
                    </label>

                    <span
                      aria-hidden="true"
                      className="pb-2 text-lg font-semibold text-[var(--epx-text-muted)]"
                    >
                      ×
                    </span>

                    <label className="min-w-0" htmlFor="piece-height-mm">
                      <span className="block text-xs font-semibold text-[var(--epx-text)]">
                        {t("Alto")} <span className="font-normal text-[var(--epx-text-muted)]">(mm)</span>
                      </span>
                      <span className="mt-1 flex items-center border-b border-[var(--epx-surface-raised)] focus-within:border-[var(--epx-accent)]">
                        <input
                          aria-describedby="piece-surface-status"
                          className="min-w-0 flex-1 bg-transparent py-2 text-lg font-semibold text-[var(--epx-text)] outline-none placeholder:text-[var(--epx-text-muted)]"
                          id="piece-height-mm"
                          inputMode="decimal"
                          onChange={(event) => {
                            setItem((current) => ({
                              ...current,
                              heightMm: event.target.value,
                              squareMeters: ""
                            }));
                            setFieldErrors((current) => ({ ...current, dimensions: undefined }));
                          }}
                          placeholder="800"
                          value={item.heightMm}
                        />
                        <span className="ml-2 shrink-0 text-xs font-medium text-[var(--epx-text-muted)]">mm</span>
                      </span>
                    </label>
                  </div>

                  <div
                    aria-live="polite"
                    className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-[var(--epx-surface-raised)] pt-3"
                    id="piece-surface-status"
                  >
                    <span className="text-xs font-medium text-[var(--epx-text-muted)]">
                      {t("Superficie")}
                    </span>
                    <span className="text-base font-semibold text-[var(--epx-text)]">
                      {calculatedSquareMeters != null
                        ? `${formatNumber(calculatedSquareMeters, { maximumFractionDigits: 8 })} m²`
                        : t("Introduce ancho y alto para calcularla")}
                    </span>
                  </div>

                  {fieldErrors.dimensions ? (
                    <p className="mt-2 text-sm text-[var(--epx-danger)]" role="alert">
                      {fieldErrors.dimensions}
                    </p>
                  ) : null}
                </fieldset>
              ) : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {([
                { key: "hasThickness", label: "Grosor" },
                { key: "hasPrimer", label: "Imprimacion" },
                { key: "saveAsSpecialPiece", label: t("Guardar como especial") }
              ] as const).map((toggle) => (
                <button
                  className={`flex items-center justify-between border px-4 py-4 text-left text-sm font-semibold ${
                    item[toggle.key]
                      ? "border-[var(--epx-accent-line)] bg-[var(--epx-accent-soft)] text-[var(--epx-text)]"
                      : "border-[var(--epx-surface-raised)] bg-white text-[var(--epx-text-muted)]"
                  }`}
                  key={toggle.key}
                  onClick={() =>
                    setItem((current) => ({
                      ...current,
                      [toggle.key]: !current[toggle.key]
                    }))
                  }
                  type="button"
                >
                  <span>{localize(toggle.label)}</span>
                  <span
                    className={`relative inline-flex h-6 w-11 items-center ${
                      item[toggle.key] ? "bg-[var(--epx-accent)]" : "bg-neutral-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform bg-white transition-transform ${
                        item[toggle.key] ? "translate-x-5" : "translate-x-1"
                      }`}
                    />
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="sticky bottom-0 border-t border-[var(--epx-surface-raised)] bg-white px-5 py-4 sm:px-6">
            <button
              className="w-full bg-[var(--epx-accent)] px-4 py-4 text-sm font-semibold text-[#131313]"
              onClick={handleSave}
              type="button"
            >
              {t("Guardar item")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
