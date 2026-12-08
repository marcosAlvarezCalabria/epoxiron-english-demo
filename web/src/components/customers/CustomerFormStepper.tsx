import { useI18n } from "@/i18n/LanguageProvider";
import { useDialogFocus } from "@/lib/useDialogFocus";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon, TrashIcon } from "@heroicons/react/24/outline";
import { useEffect, useMemo, useState } from "react";

export interface SpecialPieceFormState {
  name: string;
  price: string;
}

export interface CustomerFormState {
  name: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
  vat: string;
  legalName: string;
  fiscalStreet: string;
  fiscalStreet2: string;
  fiscalCity: string;
  fiscalZip: string;
  fiscalProvince: string;
  fiscalCountryCode: string;
  paymentTermCode: string;
  pricePerLinearMeter: string;
  pricePerSquareMeter: string;
  minimumRate: string;
  grosorPrecio: string;
  specialPieces: SpecialPieceFormState[];
}

export interface CustomerFieldErrors {
  email?: string;
  minimumRate?: string;
  name?: string;
  pricePerLinearMeter?: string;
  pricePerSquareMeter?: string;
  specialPieces?: string;
}

interface CustomerFormStepperProps {
  duplicatedSpecialPieceIndexes: Set<number>;
  fieldErrors: CustomerFieldErrors;
  form: CustomerFormState;
  isEditing: boolean;
  isPending: boolean;
  isSpecialPiecesEditorOpen: boolean;
  mutationError: string | null;
  onClose: () => void;
  onFieldErrorsChange: (errors: CustomerFieldErrors) => void;
  onFormChange: (updater: (current: CustomerFormState) => CustomerFormState) => void;
  onSubmit: () => void;
  onToggleSpecialPiecesEditor: (next: boolean) => void;
  specialPiecesEditFilter: string;
  onSpecialPiecesEditFilterChange: (value: string) => void;
}

const steps = [
  { id: 0, label: "Contacto" },
  { id: 1, label: "Fiscal" },
  { id: 2, label: "Tarifas" },
  { id: 3, label: "Piezas" }
] as const;

const specialPieceDuplicateMessage = "No puede haber piezas especiales con el mismo nombre.";

export const CustomerFormStepper = ({
  duplicatedSpecialPieceIndexes,
  fieldErrors,
  form,
  isEditing,
  isPending,
  isSpecialPiecesEditorOpen,
  mutationError,
  onClose,
  onFieldErrorsChange,
  onFormChange,
  onSubmit,
  onToggleSpecialPiecesEditor,
  specialPiecesEditFilter,
  onSpecialPiecesEditFilterChange
}: CustomerFormStepperProps) => {
  const { t, localize, localizeError, formatNumber } = useI18n();
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
  }, [isEditing]);

  const visibleEditPieces = useMemo(() => {
    const query = specialPiecesEditFilter.trim().toLowerCase();
    return form.specialPieces
      .map((piece, index) => ({ index, piece }))
      .filter(({ piece }) => piece.name.toLowerCase().includes(query));
  }, [form.specialPieces, specialPiecesEditFilter]);

  const validateStep = (stepIndex: number) => {
    const nextErrors: CustomerFieldErrors = {};

    if (stepIndex === 0) {
      if (!form.name.trim()) {
        nextErrors.name = t("El nombre del cliente es obligatorio.");
      }
    }

    if (stepIndex === 2) {
      if (!form.pricePerLinearMeter.trim()) {
        nextErrors.pricePerLinearMeter = t("La tarifa por metro lineal es obligatoria.");
      }

      if (!form.pricePerSquareMeter.trim()) {
        nextErrors.pricePerSquareMeter = t("La tarifa por metro cuadrado es obligatoria.");
      }

      if (!form.minimumRate.trim()) {
        nextErrors.minimumRate = t("El precio minimo por pieza es obligatorio.");
      }
    }

    if (stepIndex === 3 && duplicatedSpecialPieceIndexes.size > 0) {
      nextErrors.specialPieces = specialPieceDuplicateMessage;
      onToggleSpecialPiecesEditor(true);
    }

    onFieldErrorsChange({
      ...fieldErrors,
      ...nextErrors
    });

    return Object.keys(nextErrors).length === 0;
  };

  const goNext = () => {
    if (!validateStep(step)) {
      return;
    }
    setStep((current) => Math.min(current + 1, steps.length - 1));
  };

  const handleStepClick = (targetStep: number) => {
    if (targetStep <= step) {
      setStep(targetStep);
      return;
    }

    for (let index = step; index < targetStep; index += 1) {
      if (!validateStep(index)) {
        return;
      }
    }

    setStep(targetStep);
  };

  const submit = () => {
    const allValid = steps.every((currentStep) => validateStep(currentStep.id));
    if (!allValid) {
      return;
    }

    onSubmit();
  };

  const composerRef = useDialogFocus(true, onClose, !isPending);
  return (
    <div aria-labelledby="customer-composer-title" aria-modal="true" className="relative z-10 flex h-[100dvh] max-h-[100dvh] w-full overflow-hidden flex-col bg-white shadow-[var(--epx-floating-shadow)] sm:h-auto sm:max-h-[94dvh] sm:max-w-3xl sm:rounded-xl" ref={composerRef} role="dialog" tabIndex={-1}>
      <div className="border-b border-[var(--epx-surface-raised)] bg-white px-5 py-4 sm:px-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold text-[var(--epx-text)]" id="customer-composer-title">
              {isEditing ? t("Actualizar ficha") : t("Nuevo cliente")}
            </h3>
          </div>
          <button
            className="epx-button"
            disabled={isPending}
            onClick={onClose}
            type="button"
          >
            {t("Cerrar")}
          </button>
        </div>

        <div className="mt-4 flex items-center gap-3">
          {steps.map((currentStep) => {
            const isActive = currentStep.id === step;
            const isDone = currentStep.id < step;
            return (
              <button
                className="flex items-center gap-3 text-left"
                key={currentStep.id}
                onClick={() => handleStepClick(currentStep.id)}
                type="button"
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center border text-xs font-semibold ${
                    isActive
                      ? "border-[var(--epx-accent)] bg-[var(--epx-accent)] text-[#131313]"
                      : isDone
                        ? "border-[var(--epx-success-line)] bg-[var(--epx-success-soft)] text-[var(--epx-success)]"
                        : "border-[var(--epx-surface-raised)] text-[var(--epx-text-muted)]"
                   }`}
                 >
                   {currentStep.id + 1}
                 </span>
                <span className={`text-xs font-semibold uppercase tracking-[0.18em] ${isActive ? "text-[var(--epx-text)]" : "text-[var(--epx-text-muted)]"}`}>
                  {localize(currentStep.label)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-end gap-2 border-t border-[var(--epx-surface-raised)] pt-3">
          {step > 0 ? (
            <button
              className="inline-flex items-center gap-1 border border-[var(--epx-surface-raised)] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[var(--epx-text)]"
              onClick={() => setStep((current) => Math.max(current - 1, 0))}
              type="button"
            >
              <ChevronLeftIcon className="h-3.5 w-3.5" />
              {t("Atras")}
            </button>
          ) : null}

          {step < steps.length - 1 ? (
            <button
              className="inline-flex items-center gap-1 bg-[var(--epx-accent)] px-2.5 py-1.5 text-[11px] font-semibold text-[#131313]"
              onClick={goNext}
              type="button"
            >
              {t("Siguiente")}
              <ChevronRightIcon className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              className="bg-[var(--epx-accent)] px-3 py-1.5 text-[11px] font-semibold text-[#131313]"
              disabled={isPending}
              onClick={submit}
              type="button"
            >
              {isPending ? t("Guardando...") : t("Guardar")}
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
        {step === 0 ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <input
                  className={`w-full border bg-white px-4 py-3 text-sm text-[var(--epx-text)] outline-none placeholder:text-[var(--epx-text-muted)] ${
                    fieldErrors.name
                      ? "border-[#d3a29b] bg-[var(--epx-danger-soft)]"
                      : "border-[var(--epx-surface-raised)]"
                  }`}
                  onChange={(event) => {
                    const value = event.target.value;
                    onFormChange((current) => ({ ...current, name: value }));
                    onFieldErrorsChange({ ...fieldErrors, name: undefined });
                  }}
                  placeholder={t("Nombre del cliente")}
                  value={form.name}
                />
                {fieldErrors.name ? (
                  <p className="mt-2 text-sm text-[var(--epx-danger)]">{localize(fieldErrors.name)}</p>
                ) : null}
              </div>

              <input
                className="border border-[var(--epx-surface-raised)] bg-white px-4 py-3 text-sm text-[var(--epx-text)] outline-none placeholder:text-[var(--epx-text-muted)]"
                onChange={(event) =>
                  onFormChange((current) => ({ ...current, phone: event.target.value }))
                }
                placeholder={t("Telefono")}
                value={form.phone}
              />
              <div>
                <input
                  className={`w-full border bg-white px-4 py-3 text-sm text-[var(--epx-text)] outline-none placeholder:text-[var(--epx-text-muted)] ${
                    fieldErrors.email
                      ? "border-[#d3a29b] bg-[var(--epx-danger-soft)]"
                      : "border-[var(--epx-surface-raised)]"
                  }`}
                  onChange={(event) => {
                    const value = event.target.value;
                    onFormChange((current) => ({ ...current, email: value }));
                    onFieldErrorsChange({ ...fieldErrors, email: undefined });
                  }}
                  placeholder={t("Email")}
                  value={form.email}
                />
                {fieldErrors.email ? (
                  <p className="mt-2 text-sm text-[var(--epx-danger)]">{localize(fieldErrors.email)}</p>
                ) : null}
              </div>

              <input
                className="sm:col-span-2 border border-[var(--epx-surface-raised)] bg-white px-4 py-3 text-sm text-[var(--epx-text)] outline-none placeholder:text-[var(--epx-text-muted)]"
                onChange={(event) =>
                  onFormChange((current) => ({ ...current, address: event.target.value }))
                }
                placeholder={t("Direccion")}
                value={form.address}
              />

              <textarea
                className="sm:col-span-2 min-h-28 border border-[var(--epx-surface-raised)] bg-white px-4 py-3 text-sm text-[var(--epx-text)] outline-none placeholder:text-[var(--epx-text-muted)]"
                onChange={(event) =>
                  onFormChange((current) => ({ ...current, notes: event.target.value }))
                }
                placeholder={t("Notas internas")}
                value={form.notes}
              />
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-4">
            <div className="border border-[var(--epx-surface-raised)] bg-[var(--epx-surface-soft)] p-4">
              <p className="text-sm font-semibold text-[var(--epx-text)]">{t("Datos para facturación")}</p>
              <p className="mt-1 text-sm text-[var(--epx-text-muted)]">
                {t("Puedes completarlos gradualmente. Solo serán obligatorios al emitir una factura.")}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {([
                ["legalName", t("Razón social")],
                ["vat", "NIF / CIF"],
                ["fiscalStreet", t("Calle fiscal")],
                ["fiscalStreet2", t("Segunda línea")],
                ["fiscalZip", t("Código postal")],
                ["fiscalCity", "Ciudad"],
                ["fiscalProvince", "Provincia"],
                ["fiscalCountryCode", t("País (código ISO)")],
                ["paymentTermCode", t("Condición de pago")]
              ] as const).map(([field, placeholder]) => (
                <input
                  className="border border-[var(--epx-surface-raised)] bg-white px-4 py-3 text-sm text-[var(--epx-text)] outline-none placeholder:text-[var(--epx-text-muted)]"
                  key={field}
                  maxLength={field === "fiscalCountryCode" ? 2 : 255}
                  onChange={(event) =>
                    onFormChange((current) => ({ ...current, [field]: event.target.value }))
                  }
                  placeholder={placeholder}
                  value={form[field]}
                />
              ))}
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              {([
                { key: "pricePerLinearMeter", label: t("Tarifa por metro lineal"), suffix: "€/ml" },
                { key: "pricePerSquareMeter", label: t("Tarifa por metro cuadrado"), suffix: "€/m²" },
                { key: "minimumRate", label: t("Precio minimo por pieza"), suffix: "€" }
              ] as const).map((field) => (
                <div
                  className={`border px-4 py-4 ${
                    fieldErrors[field.key]
                      ? "border-[#d3a29b] bg-[var(--epx-danger-soft)]"
                      : field.key === "pricePerSquareMeter"
                        ? "border-[var(--epx-accent-line)] bg-[var(--epx-accent-soft)]"
                      : "border-[var(--epx-surface-raised)] bg-white"
                  }`}
                  key={field.key}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
                    {localize(field.label)}
                  </p>
                  <div className="mt-4 flex items-end justify-between gap-3">
                    <input
                      className="w-full bg-transparent text-3xl font-bold text-[var(--epx-text)] outline-none"
                      inputMode="decimal"
                      onChange={(event) => {
                        const value = event.target.value;
                        onFormChange((current) => ({
                          ...current,
                          [field.key]: value
                        }));
                        onFieldErrorsChange({ ...fieldErrors, [field.key]: undefined });
                      }}
                      value={form[field.key]}
                    />
                    <span className="border border-[var(--epx-accent)]/20 bg-[var(--epx-accent-soft)] px-2 py-1 text-sm font-semibold text-[var(--epx-text)]">
                      {field.suffix}
                    </span>
                  </div>
                  {fieldErrors[field.key] ? (
                    <p className="mt-3 text-sm text-[var(--epx-danger)]">{localize(fieldErrors[field.key] ?? "")}</p>
                  ) : null}
                </div>
              ))}
            </div>

            <div className="border border-[var(--epx-surface-raised)] bg-white px-4 py-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
                {t("Suplemento por grosor")}
              </p>
              <input
                className="mt-3 w-full bg-transparent text-2xl font-bold text-[var(--epx-text)] outline-none"
                inputMode="decimal"
                onChange={(event) =>
                  onFormChange((current) => ({
                    ...current,
                    grosorPrecio: event.target.value
                  }))
                }
                placeholder="0"
                value={form.grosorPrecio}
              />
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-4">
            <div className="border border-[var(--epx-accent-line)] bg-[var(--epx-accent-soft)] p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--epx-accent-strong)]">
                    {t("Piezas especiales")}
                  </p>
                  <h4 className="mt-1 text-lg font-semibold text-[var(--epx-text)]">
                    {t("Catalogo con precio por unidad")}
                  </h4>
                  <p className="mt-2 text-sm text-[var(--epx-text-muted)]">
                    {t("Estas piezas no se calculan por metros. Se cobran por unidad usando el precio fijo que definas aqui.")}
                  </p>
                </div>
                <button
                  className="inline-flex items-center gap-2 border border-[var(--epx-accent-line)] bg-[var(--epx-accent-soft)] px-3 py-2 text-sm font-semibold text-[var(--epx-text)]"
                  onClick={() => {
                    onFormChange((current) => ({
                      ...current,
                      specialPieces: [{ name: "", price: "" }, ...current.specialPieces]
                    }));
                    onToggleSpecialPiecesEditor(true);
                    onFieldErrorsChange({ ...fieldErrors, specialPieces: undefined });
                  }}
                  type="button"
                >
                  <PlusIcon className="h-4 w-4" />
                  {t("Anadir pieza")}
                </button>
              </div>

              <div className="mt-4">
                <button
                  className="flex w-full items-center justify-between border border-[var(--epx-surface-raised)] bg-white px-4 py-3 text-left text-sm font-semibold text-[var(--epx-text)]"
                  onClick={() => onToggleSpecialPiecesEditor(!isSpecialPiecesEditorOpen)}
                  type="button"
                >
                  <span>
                    {form.specialPieces.length
                      ? t("Piezas cargadas: {count}", { count: form.specialPieces.length })
                      : t("Abrir editor de piezas")}
                  </span>
                  <ChevronRightIcon
                    className={`h-4 w-4 transition-transform ${
                      isSpecialPiecesEditorOpen ? "rotate-90" : ""
                    }`}
                  />
                </button>

                {isSpecialPiecesEditorOpen ? (
                  <div className="mt-3 space-y-3">
                    {form.specialPieces.length > 8 ? (
                      <input
                        className="w-full border border-[var(--epx-surface-raised)] bg-white px-4 py-3 text-sm text-[var(--epx-text)] outline-none placeholder:text-[var(--epx-text-muted)]"
                        onChange={(event) => onSpecialPiecesEditFilterChange(event.target.value)}
                        placeholder={t("Buscar pieza...")}
                        value={specialPiecesEditFilter}
                      />
                    ) : null}

                    {visibleEditPieces.map(({ piece, index }) => (
                      <div
                        className="grid gap-3 border border-[var(--epx-surface-raised)] bg-white p-3 sm:grid-cols-[1fr_160px_auto]"
                        key={`piece-${index}`}
                      >
                        <input
                          className={`border bg-white px-4 py-3 text-sm text-[var(--epx-text)] outline-none placeholder:text-[var(--epx-text-muted)] ${
                            duplicatedSpecialPieceIndexes.has(index)
                              ? "border-[#d3a29b] bg-[var(--epx-danger-soft)]"
                              : "border-[var(--epx-surface-raised)]"
                          }`}
                          onChange={(event) => {
                            const value = event.target.value;
                            onFormChange((current) => ({
                              ...current,
                              specialPieces: current.specialPieces.map((entry, entryIndex) =>
                                entryIndex === index ? { ...entry, name: value } : entry
                              )
                            }));
                            onFieldErrorsChange({ ...fieldErrors, specialPieces: undefined });
                          }}
                          placeholder={t("Nombre de pieza")}
                          value={piece.name}
                        />
                        <div className="border border-[var(--epx-surface-raised)] bg-white px-4 py-3">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
                            {t("Precio por unidad")}
                          </p>
                          <div className="mt-2 flex items-center gap-2">
                            <input
                              className="w-full bg-transparent text-sm text-[var(--epx-text)] outline-none placeholder:text-[var(--epx-text-muted)]"
                              inputMode="decimal"
                              onChange={(event) => {
                                const value = event.target.value;
                                onFormChange((current) => ({
                                  ...current,
                                  specialPieces: current.specialPieces.map((entry, entryIndex) =>
                                    entryIndex === index ? { ...entry, price: value } : entry
                                  )
                                }));
                                onFieldErrorsChange({ ...fieldErrors, specialPieces: undefined });
                              }}
                              placeholder={formatNumber(0, { minimumFractionDigits: 2 })}
                              value={piece.price}
                            />
                            <span className="text-sm font-semibold text-[var(--epx-accent-strong)]">€</span>
                          </div>
                        </div>
                        <button
                          className="inline-flex items-center justify-center border border-[#d3a29b] bg-[var(--epx-danger-soft)] px-3 py-3 text-[var(--epx-danger)]"
                          onClick={() =>
                            onFormChange((current) => ({
                              ...current,
                              specialPieces: current.specialPieces.filter(
                                (_, entryIndex) => entryIndex !== index
                              )
                            }))
                          }
                          type="button"
                        >
                          <TrashIcon className="h-5 w-5" />
                        </button>

                        {duplicatedSpecialPieceIndexes.has(index) ? (
                          <p className="sm:col-span-3 text-sm text-[var(--epx-danger)]">
                            {specialPieceDuplicateMessage}
                          </p>
                        ) : null}
                      </div>
                    ))}

                    {!form.specialPieces.length ? (
                      <div className="border border-dashed border-[var(--epx-accent-line)] bg-white px-4 py-5 text-sm text-[var(--epx-text-muted)]">
                        {t("No hay piezas especiales cargadas todavia.")}
                      </div>
                    ) : null}

                    {fieldErrors.specialPieces && duplicatedSpecialPieceIndexes.size === 0 ? (
                      <p className="text-sm text-[var(--epx-danger)]">{localize(fieldErrors.specialPieces)}</p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>

            {mutationError ? (
              <p className="border border-[#d3a29b] bg-[var(--epx-danger-soft)] px-4 py-3 text-sm text-[var(--epx-danger)]">
                {localizeError(mutationError)}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
};
