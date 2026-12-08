import { useI18n } from "@/i18n/LanguageProvider";
import { localDateInputValue } from "@/i18n/locale";
import {
  ArrowLeftIcon,
  CalendarDaysIcon,
  CheckCircleIcon,
  DocumentTextIcon,
  PencilSquareIcon,
  PlusIcon,
  TrashIcon,
  UserCircleIcon,
  XMarkIcon
} from "@heroicons/react/24/outline";
import { useCallback, useEffect, useMemo, useRef, useState, type WheelEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import {
  calculatePricePreview,
  createDeliveryNote,
  deleteDeliveryNote,
  getCustomers,
  getDeliveryNotes,
  getVoiceCapabilities,
  updateDeliveryNote,
  updateDeliveryNoteStatus
} from "@/application/use-cases";
import { ApiErrorState } from "@/components/ApiErrorState";
import { StatusBadge } from "@/components/StatusBadge";
import { useDialogFocus } from "@/lib/useDialogFocus";
import { InvoicePreviewDialog } from "@/components/invoices/InvoicePreviewDialog";
import { VoiceAlbaranButton } from "@/components/VoiceAlbaranButton";
import {
  ItemFormSheet,
  type DeliveryNoteItemFormState
} from "@/components/delivery-notes/ItemFormSheet";
import type {
  Customer,
  DeliveryNote,
  DeliveryNoteInput,
  DeliveryNoteItemDraft,
  DeliveryNoteStatus
} from "@/domain/entities";
import {
  buildVoiceFeedbackMessage,
  findCustomerByVoiceName,
  mapParsedVoiceItemToFormState,
  type ParsedVoiceAlbaranData
} from "@/features/voice/voiceAlbaran";
import { ApiError } from "@/infrastructure/api/apiClient";
import { createInvoice, previewInvoice } from "@/features/invoices/invoiceApi";
import type { InvoicePreviewResponse } from "@/features/invoices/invoiceTypes";
import {
  buildDeliveryNoteItemDescription,
  normalizeDeliveryNoteDescriptionInput
} from "@/lib/deliveryNoteItemDescription";
import {
  formatMeters,
  formatMillimeters,
  parseMeters,
  parseMetersSquared,
  parseSquareMetersFromMillimeters
} from "@/lib/measurements";
import { authService } from "@/services/auth.service";
import {
  clearDeliveryNoteDraft,
  hasDeliveryNoteDraftContent,
  readDeliveryNoteDraft,
  saveDeliveryNoteDraft
} from "@/services/deliveryNoteDraftStorage";

interface DeliveryNoteFormState {
  customerId: string;
  date: string;
  items: DeliveryNoteItemFormState[];
  notes: string;
}

const statusLabel: Record<DeliveryNoteStatus, string> = {
  DRAFT: "Borrador",
  PENDING: "Pendiente",
  REVIEWED: "Revisado",
  INVOICED: "Facturado"
};

const emptyItem = (): DeliveryNoteItemFormState => ({
  clientId: crypto.randomUUID(),
  hasThickness: false,
  hasPrimer: false,
  saveAsSpecialPiece: false,
  customUnitPrice: "",
  description: "",
  color: "RAL 7016",
  pricingMode: "DIMENSIONS",
  texture: "NORMAL",
  linearMeters: "",
  quantity: "1",
  squareMeters: "",
  widthMm: "",
  heightMm: ""
});

const emptyForm = (): DeliveryNoteFormState => ({
  customerId: "",
  date: localDateInputValue(new Date()),
  items: [],
  notes: ""
});

const noteToFormState = (note: DeliveryNote): DeliveryNoteFormState => ({
  customerId: note.customerId,
  date: note.date.slice(0, 10),
  items: note.items.map((item) => ({
    clientId: item.id ?? crypto.randomUUID(),
    hasThickness: item.thickness != null,
    hasPrimer: item.primer ?? false,
    saveAsSpecialPiece: false,
    customUnitPrice: item.customUnitPrice?.toString() ?? "",
    description: item.description,
    color: item.color,
    pricingMode: item.pricingMode,
    texture: item.texture ?? "NORMAL",
    linearMeters: formatMeters(item.linearMeters),
    quantity: item.quantity.toString(),
    squareMeters: item.widthMm != null && item.heightMm != null ? "" : (item.squareMeters?.toString() ?? ""),
    widthMm: formatMillimeters(item.widthMm),
    heightMm: formatMillimeters(item.heightMm)
  })),
  notes: note.notes ?? ""
});

const normalizeItem = (item: DeliveryNoteItemFormState): DeliveryNoteItemDraft => ({
  color: item.color.trim(),
  customUnitPrice: item.customUnitPrice.trim() ? Number.parseFloat(item.customUnitPrice.replace(",", ".")) : null,
  description: normalizeDeliveryNoteDescriptionInput(item.description),
  linearMeters: parseMeters(item.linearMeters),
  pricingMode: item.pricingMode,
  primer: item.hasPrimer,
  quantity: Number.parseInt(item.quantity || "1", 10),
  saveAsSpecialPiece: item.saveAsSpecialPiece,
  squareMeters:
    parseSquareMetersFromMillimeters(item.widthMm, item.heightMm) ??
    parseMetersSquared(item.squareMeters),
  widthMm: item.widthMm.trim() ? Number.parseFloat(item.widthMm.replace(",", ".")) : null,
  heightMm: item.heightMm.trim() ? Number.parseFloat(item.heightMm.replace(",", ".")) : null,
  texture: item.texture,
  thickness: item.hasThickness ? 1 : null
});

const normalizePayload = (form: DeliveryNoteFormState, status: DeliveryNoteStatus): DeliveryNoteInput => ({
  customerId: form.customerId,
  date: new Date(form.date).toISOString(),
  items: form.items.map(normalizeItem),
  notes: form.notes.trim() ? form.notes.trim() : null,
  status
});

const buildIsoDate = localDateInputValue;
const getCurrentWeekStart = () => {
  const today = new Date();
  const weekday = today.getDay();
  const diffToMonday = weekday === 0 ? 6 : weekday - 1;
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() - diffToMonday);
};
const UnitToken = ({ base, suffix }: { base: string; suffix?: string }) => (
  <span className="inline-flex items-start gap-[1px]">
    <span>{base}</span>
    {suffix ? <span className="text-[0.62em] leading-none opacity-80">{suffix}</span> : null}
  </span>
);

const fictionalIssuer = "Epoxiron Demo English";

const isItemComplete = (item: DeliveryNoteItemFormState) =>
  Boolean(item.description.trim() && item.color.trim() && Number.parseInt(item.quantity || "0", 10) > 0);

export const DeliveryNotesPage = () => {
  const { t, language, localize, localizeError, formatCurrency, formatDate: formatDocumentDate, formatNumber, formatTime } = useI18n();
  const describeItem = (item: Parameters<typeof buildDeliveryNoteItemDescription>[0]) =>
    buildDeliveryNoteItemDescription(item, {
      number: (value) => formatNumber(value, { maximumFractionDigits: 2 }),
      texture: t,
      primer: t("Imprimacion"),
      thickness: t("Grosor")
    });
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [draftUserEmail] = useState(() => authService.getUser()?.email ?? null);
  const [initialDraft] = useState(() =>
    draftUserEmail ? readDeliveryNoteDraft(draftUserEmail) : null
  );
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [invoiceSelection, setInvoiceSelection] = useState<string[]>([]);
  const [invoicePreviewData, setInvoicePreviewData] = useState<InvoicePreviewResponse | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteStatus, setEditingNoteStatus] = useState<DeliveryNoteStatus>("DRAFT");
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const voiceCapabilities = useQuery({
    queryKey: ["voice-capabilities"],
    queryFn: ({ signal }) => getVoiceCapabilities(signal),
    enabled: isComposerOpen && !editingNoteId,
    staleTime: 30_000,
    retry: false
  });
  const [mobilePane, setMobilePane] = useState<"list" | "detail">("list");
  const [form, setForm] = useState<DeliveryNoteFormState>(() => initialDraft?.form ?? emptyForm());
  const [customerSearch, setCustomerSearch] = useState(() => initialDraft?.customerSearch ?? "");
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<DeliveryNoteStatus | "ALL">("ALL");
  const [customerFilter, setCustomerFilter] = useState("");
  const [todayOnly, setTodayOnly] = useState(false);
  const [weekOnly, setWeekOnly] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [voiceFeedback, setVoiceFeedback] = useState<{ data: ParsedVoiceAlbaranData; customer: Customer | null } | { error: string } | null>(null);
  const voiceFeedbackMessage = voiceFeedback
    ? "error" in voiceFeedback ? localizeError(voiceFeedback.error) : buildVoiceFeedbackMessage(voiceFeedback.data, voiceFeedback.customer, language)
    : null;
  const [priceBatch, setPriceBatch] = useState<{
    form: typeof form;
    totals: Record<string, number>;
    failed: boolean;
  } | null>(null);
  const currentPriceBatch = priceBatch?.form === form ? priceBatch : null;
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(
    initialDraft?.savedAt ?? null
  );
  const [draftWasRestored, setDraftWasRestored] = useState(Boolean(initialDraft));
  const [draftStorageError, setDraftStorageError] = useState(false);
  const [isNotesOpen, setIsNotesOpen] = useState(false);
  const [newItemDraft, setNewItemDraft] = useState<DeliveryNoteItemFormState>(emptyItem);
  const [sheetState, setSheetState] = useState<{ itemId: string | null; mode: "create" | "edit"; open: boolean }>({
    itemId: null,
    mode: "create",
    open: false
  });
  const dateFilterInputRef = useRef<HTMLInputElement | null>(null);
  const formDateInputRef = useRef<HTMLInputElement | null>(null);
  const composerContentRef = useRef<HTMLDivElement | null>(null);
  const latestDraftRef = useRef({ form, customerSearch, editingNoteId });
  latestDraftRef.current = { form, customerSearch, editingNoteId };
  const currentWeekStart = useMemo(() => buildIsoDate(getCurrentWeekStart()), []);
  const todayDate = useMemo(() => buildIsoDate(new Date()), []);

  const handleComposerWheelCapture = (event: WheelEvent<HTMLDivElement>) => {
    const container = composerContentRef.current;
    if (!container) {
      return;
    }

    container.scrollBy({
      top: event.deltaY,
      behavior: "auto"
    });
  };

  const openDatePicker = (input: HTMLInputElement | null) => {
    if (!input) {
      return;
    }

    input.focus();
    if (typeof input.showPicker === "function") {
      input.showPicker();
    }
  };

  const customersQuery = useQuery({
    queryKey: ["customers", "all-for-delivery-notes"],
    queryFn: () => getCustomers()
  });

  const deliveryNotesQuery = useQuery({
    queryKey: ["delivery-notes", statusFilter, customerFilter, todayOnly, weekOnly, dateFilter],
    queryFn: () =>
      getDeliveryNotes({
        customerId: customerFilter || undefined,
        date: dateFilter || undefined,
        dateFrom: !dateFilter && !todayOnly && weekOnly ? currentWeekStart : undefined,
        dateTo: !dateFilter && !todayOnly && weekOnly ? todayDate : undefined,
        status: statusFilter,
        today: todayOnly
      })
  });

  const selectedCustomer = useMemo(() => {
    const customers = customersQuery.data?.customers ?? [];
    return customers.find((customer) => customer.id === form.customerId) ?? null;
  }, [customersQuery.data?.customers, form.customerId]);

  const filteredCustomerSuggestions = useMemo(() => {
    const query = customerSearch.trim().toLowerCase();
    if (!query) {
      return [];
    }

    return (customersQuery.data?.customers ?? [])
      .filter((customer) =>
        customer.name
          .toLowerCase()
          .split(/\s+/)
          .some((word) => word.startsWith(query))
      )
      .slice(0, 8);
  }, [customerSearch, customersQuery.data?.customers]);

  const availableItemTemplates = useMemo(
    () => selectedCustomer?.specialPieces.map((piece) => piece.name) ?? [],
    [selectedCustomer]
  );

  const selectedNote =
    deliveryNotesQuery.data?.deliveryNotes.find((note) => note.id === selectedNoteId) ??
    deliveryNotesQuery.data?.deliveryNotes[0] ??
    null;
  const selectedNoteCustomer = useMemo(() => {
    if (!selectedNote) {
      return null;
    }

    return (
      customersQuery.data?.customers.find((customer) => customer.id === selectedNote.customerId) ?? null
    );
  }, [customersQuery.data?.customers, selectedNote]);

  const requestedNoteId = searchParams.get("noteId");

  useEffect(() => {
    if (!requestedNoteId || !deliveryNotesQuery.data?.deliveryNotes.length) {
      return;
    }

    const requested = deliveryNotesQuery.data.deliveryNotes.find((note) => note.id === requestedNoteId);
    if (!requested) {
      return;
    }

    setSelectedNoteId(requested.id);
    setMobilePane("detail");
  }, [deliveryNotesQuery.data?.deliveryNotes, requestedNoteId]);

  useEffect(() => {
    setIsNotesOpen(false);
  }, [selectedNoteId]);

  useEffect(() => {
    if (!draftUserEmail || editingNoteId || !isComposerOpen) {
      return;
    }

    if (!hasDeliveryNoteDraftContent(form, customerSearch)) {
      clearDeliveryNoteDraft(draftUserEmail);
      setDraftSavedAt(null);
      setDraftWasRestored(false);
      setDraftStorageError(false);
      return;
    }

    const timeout = window.setTimeout(() => {
      const savedAt = Date.now();
      const saved = saveDeliveryNoteDraft(draftUserEmail, {
        savedAt,
        form,
        customerSearch
      });
      setDraftStorageError(!saved);
      if (saved) {
        setDraftSavedAt(savedAt);
        setDraftWasRestored(false);
      }
    }, 400);

    return () => window.clearTimeout(timeout);
  }, [customerSearch, draftUserEmail, editingNoteId, form, isComposerOpen]);

  useEffect(() => {
    if (!draftUserEmail) {
      return;
    }

    const persistLatestDraft = () => {
      const latest = latestDraftRef.current;
      if (
        latest.editingNoteId ||
        !hasDeliveryNoteDraftContent(latest.form, latest.customerSearch)
      ) {
        return;
      }

      saveDeliveryNoteDraft(draftUserEmail, {
        savedAt: Date.now(),
        form: latest.form,
        customerSearch: latest.customerSearch
      });
    };

    window.addEventListener("pagehide", persistLatestDraft);
    return () => {
      persistLatestDraft();
      window.removeEventListener("pagehide", persistLatestDraft);
    };
  }, [draftUserEmail]);

  useEffect(() => {
    if (!isComposerOpen || !form.customerId) return;

    const activeItems = form.items.filter(isItemComplete);
    if (activeItems.length === 0) return;

    let active = true;
    const timeout = window.setTimeout(() => {
      void Promise.allSettled(activeItems.map(async (item) => {
        const { pricing } = await calculatePricePreview(form.customerId, normalizeItem(item));
        return { id: item.clientId, total: pricing.totalPrice };
      })).then((results) => {
        if (!active) return;
        const totals: Record<string, number> = {};
        let failed = false;
        for (const result of results) {
          if (result.status === "fulfilled") {
            totals[result.value.id] = result.value.total;
          } else {
            failed = true;
          }
        }
        setPriceBatch({ form, totals, failed });
      });
    }, 220);

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [form, isComposerOpen]);

  const createMutation = useMutation({
    mutationFn: createDeliveryNote,
    onSuccess: async (result) => {
      if (draftUserEmail) {
        clearDeliveryNoteDraft(draftUserEmail);
      }
      setSelectedNoteId(result.deliveryNote.id);
      setEditingNoteId(null);
      setForm(emptyForm());
      setPriceBatch(null);
      setFormError(null);
      setDraftSavedAt(null);
      setDraftWasRestored(false);
      setDraftStorageError(false);
      setIsComposerOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["delivery-notes"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: DeliveryNoteInput }) =>
      updateDeliveryNote(id, input),
    onSuccess: async (result) => {
      setSelectedNoteId(result.deliveryNote.id);
      setEditingNoteId(null);
      setForm(emptyForm());
      setPriceBatch(null);
      setFormError(null);
      setDraftSavedAt(null);
      setDraftWasRestored(false);
      setDraftStorageError(false);
      setIsComposerOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["delivery-notes"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: deleteDeliveryNote,
    onSuccess: async () => {
      setSelectedNoteId(null);
      await queryClient.invalidateQueries({ queryKey: ["delivery-notes"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
    }
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: DeliveryNoteStatus }) =>
      updateDeliveryNoteStatus(id, status),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["delivery-notes"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
    }
  });

  const invoiceMutation = useMutation({
    mutationFn: createInvoice,
    onSuccess: async ({ invoice }) => {
      setInvoiceSelection([]);
      setInvoicePreviewData(null);
      await queryClient.invalidateQueries({ queryKey: ["delivery-notes"] });
      await queryClient.invalidateQueries({ queryKey: ["invoices"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      window.location.assign(`/invoices#${invoice.id}`);
    }
  });
  const invoicePreviewMutation = useMutation({
    mutationFn: previewInvoice,
    onSuccess: setInvoicePreviewData
  });

  const mutationError = useMemo(() => {
    const error =
      createMutation.error ?? updateMutation.error ?? deleteMutation.error ?? statusMutation.error;
    return error instanceof ApiError ? error.message : null;
  }, [createMutation.error, deleteMutation.error, statusMutation.error, updateMutation.error]);

  const liveTotal = currentPriceBatch && form.items.length > 0 &&
    form.items.every((item) => currentPriceBatch.totals[item.clientId] !== undefined)
    ? form.items.reduce((sum, item) => sum + currentPriceBatch.totals[item.clientId], 0)
    : null;

  const currentSheetItem =
    sheetState.itemId != null
      ? form.items.find((item) => item.clientId === sheetState.itemId) ?? newItemDraft
      : newItemDraft;

  const customerStepReady = Boolean(form.customerId);
  const itemsStepReady = form.items.length > 0 && form.items.every(isItemComplete);
  const reviewStepReady = customerStepReady && itemsStepReady;

  const persistDraftNow = () => {
    if (
      !draftUserEmail ||
      editingNoteId ||
      !hasDeliveryNoteDraftContent(form, customerSearch)
    ) {
      return;
    }

    const savedAt = Date.now();
    const saved = saveDeliveryNoteDraft(draftUserEmail, {
      savedAt,
      form,
      customerSearch
    });
    setDraftStorageError(!saved);
    if (saved) {
      setDraftSavedAt(savedAt);
      setDraftWasRestored(false);
    }
  };

  const closeComposer = () => {
    if (!editingNoteId) {
      persistDraftNow();
    } else if (draftUserEmail) {
      const storedDraft = readDeliveryNoteDraft(draftUserEmail);
      setForm(storedDraft?.form ?? emptyForm());
      setCustomerSearch(storedDraft?.customerSearch ?? "");
      setDraftSavedAt(storedDraft?.savedAt ?? null);
      setDraftWasRestored(Boolean(storedDraft));
    }

    setEditingNoteId(null);
    setPriceBatch(null);
    setFormError(null);
    setVoiceFeedback(null);
    setIsComposerOpen(false);
    setSheetState({ itemId: null, mode: "create", open: false });
  };
  const composerRef = useDialogFocus(isComposerOpen, closeComposer);

  const openNewComposer = useCallback(() => {
    if (draftUserEmail) {
      const storedDraft = readDeliveryNoteDraft(draftUserEmail);
      if (storedDraft) {
        setForm(storedDraft.form);
        setCustomerSearch(storedDraft.customerSearch);
        setDraftSavedAt(storedDraft.savedAt);
        setDraftWasRestored(true);
      }
    }
    setEditingNoteId(null);
    setPriceBatch(null);
    setFormError(null);
    setVoiceFeedback(null);
    setDraftStorageError(false);
    setMobilePane("detail");
    setIsComposerOpen(true);
  }, [draftUserEmail]);

  useEffect(() => {
    if (searchParams.get("new") !== "1") return;
    openNewComposer();
    const next = new URLSearchParams(searchParams);
    next.delete("new");
    setSearchParams(next, { replace: true });
  }, [openNewComposer, searchParams, setSearchParams]);

  const discardLocalDraft = () => {
    if (
      hasDeliveryNoteDraftContent(form, customerSearch) &&
      !window.confirm(t("Se borrara el borrador guardado en este dispositivo. ¿Quieres continuar?"))
    ) {
      return;
    }

    if (draftUserEmail) {
      clearDeliveryNoteDraft(draftUserEmail);
    }
    setForm(emptyForm());
    setCustomerSearch("");
    setPriceBatch(null);
    setFormError(null);
    setVoiceFeedback(null);
    setDraftSavedAt(null);
    setDraftWasRestored(false);
    setDraftStorageError(false);
    setSheetState({ itemId: null, mode: "create", open: false });
  };

  const openEditComposer = (note: DeliveryNote) => {
    setEditingNoteId(note.id);
    setEditingNoteStatus(note.status);
    setForm(noteToFormState(note));
    setPriceBatch(null);
    setFormError(null);
    setVoiceFeedback(null);
    setCustomerSearch("");
    setMobilePane("detail");
    setIsComposerOpen(true);
  };

  const handleVoiceDataExtracted = (data: ParsedVoiceAlbaranData) => {
    const customers = customersQuery.data?.customers ?? [];
    const matchedCustomer = findCustomerByVoiceName(customers, data.customerName);
    if (form.customerId && data.customerName && matchedCustomer?.id !== form.customerId) {
      setVoiceFeedback({ error: "El cliente del dictado no coincide con el seleccionado. Revisa el cliente antes de añadir las piezas." });
      composerContentRef.current?.scrollTo({ top: 0 });
      return false;
    }
    const targetCustomer = matchedCustomer ?? customers.find((customer) => customer.id === form.customerId) ?? null;
    const nextItems = data.items.map((item) => ({
      ...mapParsedVoiceItemToFormState(item, targetCustomer, "demo"),
      clientId: crypto.randomUUID()
    }));

    setForm((current) => ({
      customerId: matchedCustomer?.id ?? current.customerId,
      date: current.items.length > 0 ? current.date : data.date || current.date,
      items: [...current.items, ...nextItems],
      notes: [current.notes, data.notes].filter(Boolean).join("\n")
    }));
    if (matchedCustomer || data.customerName) setCustomerSearch(matchedCustomer ? "" : data.customerName ?? "");
    setFormError(null);
    setVoiceFeedback({ data, customer: targetCustomer });
    return true;
  };

  const submitForm = async () => {
    setFormError(null);

    if (!form.customerId) {
      setFormError("Selecciona un cliente antes de continuar.");
      composerContentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (form.items.length === 0 || !form.items.every(isItemComplete)) {
      setFormError("Anade al menos una pieza completa antes de guardar el albaran.");
      composerContentRef.current?.scrollTo({ top: 320, behavior: "smooth" });
      return;
    }

    const payload = normalizePayload(form, editingNoteId ? editingNoteStatus : "DRAFT");

    try {
      if (editingNoteId) {
        await updateMutation.mutateAsync({ id: editingNoteId, input: payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
    } catch {
      return;
    }
  };

  const handleSheetSave = (item: DeliveryNoteItemFormState) => {
    const commercialItem = {
      ...item,
      description: item.description.trim().toLocaleUpperCase("es-ES"),
      color: item.color.trim().toLocaleUpperCase("es-ES")
    };
    setForm((current) => {
      if (sheetState.mode === "edit" && sheetState.itemId != null) {
        return {
          ...current,
          items: current.items.map((entry) =>
            entry.clientId === sheetState.itemId ? commercialItem : entry
          )
        };
      }

      return {
        ...current,
        items: [...current.items, commercialItem]
      };
    });

    setSheetState({ itemId: null, mode: "create", open: false });
  };

  const removeItem = (itemId: string) => {
    setForm((current) => ({
      ...current,
      items: current.items.filter((item) => item.clientId !== itemId)
    }));

  };

  const getStatusAction = (note: DeliveryNote) => {
    if (note.status === "DRAFT") {
      return { action: t("Marcar pendiente"), nextStatus: "PENDING" as const };
    }

    if (note.status === "PENDING") {
      return { action: t("Marcar revisado"), nextStatus: "REVIEWED" as const };
    }

    if (note.status === "REVIEWED") {
      return { action: t("Reabrir"), nextStatus: "PENDING" as const };
    }

    return null;
  };

  const selectedForInvoice = deliveryNotesQuery.data?.deliveryNotes.filter((note) =>
    invoiceSelection.includes(note.id)
  ) ?? [];
  const invoiceSelectionCustomerId = selectedForInvoice[0]?.customerId;
  const toggleInvoiceSelection = (note: DeliveryNote) => {
    setInvoicePreviewData(null);
    invoicePreviewMutation.reset();
    if (invoiceSelection.includes(note.id)) {
      setInvoiceSelection((current) => current.filter((id) => id !== note.id));
      return;
    }
    if (note.status !== "REVIEWED") return;
    if (invoiceSelectionCustomerId && invoiceSelectionCustomerId !== note.customerId) {
      window.alert(t("Solo puedes agrupar albaranes del mismo cliente."));
      return;
    }
    setInvoiceSelection((current) => [...current, note.id]);
  };

  const confirmInvoice = () => invoicePreviewMutation.mutate(invoiceSelection);

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--epx-text)]">{t("Cola de albaranes")}</h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--epx-text-muted)]">
            {t("Flujo de taller centrado en movil: cliente, piezas y revision sin perder el total.")}
          </p>
        </div>
        <button
          className="epx-button epx-button-primary self-start sm:self-auto"
          onClick={openNewComposer}
          type="button"
        >
          <PlusIcon className="h-5 w-5" />
          {t("Nuevo albaran")}
        </button>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(300px,0.82fr)_minmax(0,1.18fr)]">
        <div
          className={`${mobilePane === "detail" ? "hidden xl:block" : "block"} ${
            invoiceSelection.length > 0 ? "pb-28 md:pb-24" : ""
          } min-w-0 space-y-4`}
        >
          <div className="epx-panel p-4">
            <div className="grid gap-3">
              <div className="flex flex-wrap gap-2">
                {(["ALL", "DRAFT", "PENDING", "REVIEWED", "INVOICED"] as const).map((value) => (
                  <button
                    aria-pressed={statusFilter === value}
                    className={`min-h-10 rounded-lg px-3 py-2 text-sm font-semibold ${
                      statusFilter === value
                        ? "bg-[var(--epx-accent)] text-[#131313]"
                        : "border border-[var(--epx-surface-raised)] bg-[var(--epx-bg)] text-[var(--epx-text-muted)]"
                    }`}
                    key={value}
                    onClick={() => setStatusFilter(value)}
                    type="button"
                  >
                    {value === "ALL" ? t("Todos") : localize(statusLabel[value])}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  className={`px-3 py-2 text-sm font-semibold ${
                    weekOnly && !todayOnly && !dateFilter
                      ? "bg-[var(--epx-accent)] text-[#131313]"
                      : "border border-[var(--epx-surface-raised)] bg-[var(--epx-bg)] text-[var(--epx-text-muted)]"
                  }`}
                  onClick={() => {
                    setWeekOnly(true);
                    setTodayOnly(false);
                    setDateFilter("");
                  }}
                  type="button"
                >
                  {t("Esta semana")}
                </button>

                <button
                  className={`px-3 py-2 text-sm font-semibold ${
                    todayOnly
                      ? "bg-[var(--epx-accent)] text-[#131313]"
                      : "border border-[var(--epx-surface-raised)] bg-[var(--epx-bg)] text-[var(--epx-text-muted)]"
                  }`}
                  onClick={() =>
                    setTodayOnly((current) => {
                      const next = !current;
                      if (next) {
                        setDateFilter("");
                        setWeekOnly(false);
                      }
                      return next;
                    })
                  }
                  type="button"
                >
                  {t("Hoy")}
                </button>

                <button
                  className="min-w-44 border border-[var(--epx-surface-raised)] bg-[var(--epx-bg)] px-3 py-2 text-left text-sm text-[var(--epx-text)]"
                  onClick={() => openDatePicker(dateFilterInputRef.current)}
                  type="button"
                >
                  {dateFilter ? formatDocumentDate(dateFilter) : t("Seleccionar fecha")}
                </button>

                <input
                  className="pointer-events-none absolute opacity-0"
                  onChange={(event) => {
                    setDateFilter(event.target.value);
                    if (event.target.value) {
                      setTodayOnly(false);
                      setWeekOnly(false);
                    }
                  }}
                  ref={dateFilterInputRef}
                  tabIndex={-1}
                  type="date"
                  value={dateFilter}
                />

                <select
                  aria-label={t("Todos los clientes")}
                  className="min-h-10 max-w-full rounded-lg border border-[var(--epx-surface-raised)] bg-[var(--epx-surface-soft)] px-3 py-2 text-sm text-[var(--epx-text)] sm:min-w-48"
                  onChange={(event) => setCustomerFilter(event.target.value)}
                  value={customerFilter}
                >
                  <option value="">{t("Todos los clientes")}</option>
                  {customersQuery.data?.customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {deliveryNotesQuery.error instanceof ApiError ? (
            <ApiErrorState
              message={deliveryNotesQuery.error.message}
              status={deliveryNotesQuery.error.status}
              title={t("Error al cargar albaranes")}
            />
          ) : null}

          <div className="space-y-3">
            {deliveryNotesQuery.data?.deliveryNotes.map((note) => (
              <div className="flex items-stretch gap-2" key={note.id}>
                <label
                  className={`flex w-11 shrink-0 items-center justify-center rounded-lg border ${
                    note.status === "REVIEWED"
                      ? "cursor-pointer border-[var(--epx-surface-raised)] bg-[var(--epx-surface)]"
                      : "cursor-not-allowed border-[var(--epx-surface-raised)] bg-[var(--epx-surface-soft)] opacity-40"
                  }`}
                  title={note.status === "REVIEWED" ? t("Seleccionar para facturar") : t("Solo se facturan albaranes revisados")}
                >
                  <input
                    aria-label={`${t("Seleccionar para facturar")}: ${note.number}`}
                    checked={invoiceSelection.includes(note.id)}
                    disabled={note.status !== "REVIEWED"}
                    onChange={() => toggleInvoiceSelection(note)}
                    type="checkbox"
                  />
                </label>
                <button
                aria-pressed={selectedNote?.id === note.id}
                className={`min-w-0 flex-1 rounded-xl border p-4 text-left transition-colors ${
                  selectedNote?.id === note.id
                    ? "border-[var(--epx-accent-line)] bg-[var(--epx-accent-soft)]"
                    : "border-[var(--epx-surface-raised)] bg-[var(--epx-surface)] hover:border-[var(--epx-accent-line)]"
                }`}
                onClick={() => {
                  setSelectedNoteId(note.id);
                  setMobilePane("detail");
                }}
                type="button"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--epx-text)]">{note.number}</p>
                    <p className="mt-1 text-sm text-[var(--epx-text-muted)]">{note.customerName}</p>
                  </div>
                  <StatusBadge status={note.status} />
                </div>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-[var(--epx-text-muted)]">
                    {formatDocumentDate(note.date)}
                  </span>
                  <span className="font-semibold text-[var(--epx-accent-strong)]">
                    {formatCurrency(note.totalAmount)}
                  </span>
                </div>
              </button>
              </div>
            ))}

            {!deliveryNotesQuery.isLoading && !deliveryNotesQuery.data?.deliveryNotes.length ? (
              <div className="border border-dashed border-[var(--epx-surface-raised)] p-6 text-sm text-[var(--epx-text-muted)]">
                {t("No hay albaranes con este filtro.")}
              </div>
            ) : null}
          </div>
        </div>

        <div className={`${mobilePane === "list" ? "hidden xl:block" : "block"} min-w-0`}>
          {selectedNote ? (
            <article className="epx-panel overflow-hidden">
              <div className="space-y-5 px-5 py-5">
                <button
                  className="inline-flex items-center gap-2 border border-[var(--epx-surface-raised)] bg-[var(--epx-bg)] px-4 py-2 text-sm font-semibold text-[var(--epx-text)] xl:hidden"
                  onClick={() => setMobilePane("list")}
                  type="button"
                >
                  <ArrowLeftIcon className="h-4 w-4" />
                  {t("Volver")}
                </button>

                <div className="flex flex-wrap items-start justify-between gap-3 border border-[var(--epx-surface-raised)] bg-white px-4 py-3">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
                        {t("Detalle de albaran")}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-[var(--epx-text-muted)]">
                        <span className="inline-flex items-center gap-2 font-medium text-[var(--epx-text)]">
                          <UserCircleIcon className="h-4 w-4 text-[var(--epx-text-muted)]" />
                          {selectedNote.customerName}
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <CalendarDaysIcon className="h-4 w-4 text-[var(--epx-text-muted)]" />
                          {formatDocumentDate(selectedNote.date)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={selectedNote.status} />
                      <button
                        aria-label={isNotesOpen ? t("Ocultar anotaciones") : t("Mostrar anotaciones")}
                        className={`inline-flex h-9 w-9 items-center justify-center border sm:h-8 sm:w-8 ${
                          isNotesOpen
                            ? "border-[var(--epx-accent-line)] bg-[var(--epx-accent-soft)] text-[var(--epx-accent-strong)]"
                            : "border-[var(--epx-surface-raised)] bg-white text-[var(--epx-text)]"
                        }`}
                        onClick={() => setIsNotesOpen((current) => !current)}
                        type="button"
                      >
                        <DocumentTextIcon className="h-4 w-4" />
                      </button>
                      <button
                        aria-label={t("Editar albaran")}
                        className="inline-flex h-9 w-9 items-center justify-center border border-[var(--epx-surface-raised)] bg-white text-[var(--epx-text)] sm:h-8 sm:w-8"
                        disabled={selectedNote.status === "INVOICED"}
                        onClick={() => openEditComposer(selectedNote)}
                        type="button"
                      >
                        <PencilSquareIcon className="h-4 w-4" />
                      </button>
                      <button
                        aria-label={t("Eliminar albaran")}
                        className="inline-flex h-9 w-9 items-center justify-center border border-[#d3a29b] bg-[var(--epx-danger-soft)] text-[var(--epx-danger)] sm:h-8 sm:w-8"
                        disabled={selectedNote.status === "INVOICED"}
                        onClick={() => {
                          if (window.confirm(t("Eliminar {number}?", { number: selectedNote.number }))) {
                            deleteMutation.mutate(selectedNote.id);
                          }
                        }}
                        type="button"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {selectedNote.status === "INVOICED" ? (
                    <p className="mt-3 text-sm text-[var(--epx-focus)]">
                      {t("Este albarán está bloqueado porque ya fue facturado.")}{" "}
                      {selectedNote.invoiceId ? (
                        <Link className="font-semibold underline" to={`/invoices#${selectedNote.invoiceId}`}>
                          {t("Ver factura")}
                        </Link>
                      ) : (
                        <Link className="font-semibold underline" to="/invoices">{t("Ver facturas")}</Link>
                      )}
                    </p>
                  ) : null}
                </div>

                <section className="epx-panel px-3 py-3 text-[var(--epx-text)] sm:px-5 sm:py-4">
                  <div className="flex items-start justify-between gap-4 border-b border-[var(--epx-surface-raised)] pb-4">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--epx-text-muted)]">{t("Empresa")}</p>
                      <p className="mt-1 text-sm font-semibold tracking-tight text-[var(--epx-text)] sm:text-base">
                        {fictionalIssuer}
                      </p>
                      <p className="text-[11px] text-[var(--epx-text)]">{t("Emisor ficticio para demostración")}</p>
                    </div>

                    <div className="min-w-0 text-right">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--epx-text-muted)]">{t("Cliente")}</p>
                      <p className="mt-1 text-xs font-semibold text-[var(--epx-text)] sm:text-sm">{selectedNote.customerName}</p>
                      {selectedNoteCustomer?.address ? <p className="mt-1 text-[11px] text-[var(--epx-text)]">{selectedNoteCustomer.address}</p> : null}
                      {selectedNoteCustomer?.phone ? <p className="text-[11px] text-[var(--epx-text)]">{selectedNoteCustomer.phone}</p> : null}
                      {!selectedNoteCustomer?.phone && selectedNoteCustomer?.email ? (
                        <p className="text-[11px] text-[var(--epx-text)]">{selectedNoteCustomer.email}</p>
                      ) : null}
                    </div>
                  </div>
                  <div className="hidden mt-3 border-b border-[var(--epx-surface-raised)] pb-3 text-[10px] text-[var(--epx-text)]">
                    <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4">
                      <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--epx-text-muted)]">{t("Albaran")}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--epx-text)]">{selectedNote.number}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--epx-text-muted)]">{t("Fecha")}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--epx-text)]">{formatDocumentDate(selectedNote.date)}</p>
                    </div>
                    <div className="sm:col-span-2">
                      <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--epx-text-muted)]">{t("Cliente")}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--epx-text)]">{selectedNote.customerName}</p>
                    </div>
                    <div className="hidden">
                      <p className="font-semibold uppercase tracking-[0.16em] text-[var(--epx-text-muted)]">{t("N.I.F.")}</p>
                      <p className="mt-1 text-sm text-[var(--epx-text)]">—</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--epx-text-muted)]">{t("Telefono")}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--epx-text)]">
                        {selectedNoteCustomer?.phone ?? selectedNoteCustomer?.email ?? "—"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 border-b border-[var(--epx-surface-raised)] pb-3 text-[10px] text-[var(--epx-text)]">
                    <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4">
                      <div>
                        <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--epx-text-muted)]">{t("Albaran")}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--epx-text)]">{selectedNote.number}</p>
                      </div>
                      <div>
                        <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--epx-text-muted)]">{t("Fecha")}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--epx-text)]">{formatDocumentDate(selectedNote.date)}</p>
                      </div>
                      <div className="sm:col-span-2">
                        <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--epx-text-muted)]">{t("Cliente")}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--epx-text)]">{selectedNote.customerName}</p>
                      </div>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.65fr)_minmax(0,1.35fr)]">
                      <div>
                        <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--epx-text-muted)]">{t("Telefono")}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--epx-text)]">{selectedNoteCustomer?.phone ?? "—"}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--epx-text-muted)]">{t("Email")}</p>
                        <p className="mt-0.5 break-all text-[11px] text-[var(--epx-text)]">{selectedNoteCustomer?.email ?? "—"}</p>
                      </div>
                      <div className="col-span-2 min-w-0 sm:col-span-1">
                        <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--epx-text-muted)]">{t("Direccion")}</p>
                        <p className="mt-0.5 break-words text-[11px] text-[var(--epx-text)]">{selectedNoteCustomer?.address ?? "—"}</p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 overflow-x-auto rounded-lg border border-[var(--epx-surface-raised)]" tabIndex={0} role="region" aria-label={t("Piezas del albaran")}>
                    <table className="w-full border-collapse text-left text-xs sm:text-sm">
                      <caption className="sr-only">{t("Piezas del albaran")}</caption>
                      <thead className="bg-[var(--epx-surface-soft)] text-[var(--epx-text-muted)]">
                        <tr>
                          <th className="px-2 py-2.5 font-semibold sm:px-3" scope="col">{t("Descripcion")}</th>
                          <th className="px-2 py-2.5 text-right font-semibold sm:px-3" scope="col">{t("Unid.")}</th>
                          <th className="px-2 py-2.5 text-right font-semibold sm:px-3" scope="col">{t("Precio")}</th>
                          <th className="px-2 py-2.5 text-right font-semibold sm:px-3" scope="col">{t("Importe")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--epx-surface-raised)]">
                        {selectedNote.items.map((item, index) => (
                          <tr key={`${selectedNote.id}-${index}`}>
                            <th className="break-words px-2 py-2.5 font-medium [overflow-wrap:anywhere] sm:px-3" scope="row">{describeItem(item)}</th>
                            <td className="px-2 py-2.5 text-right sm:px-3">{formatNumber(item.quantity)}</td>
                            <td className="whitespace-nowrap px-2 py-2.5 text-right sm:px-3">{formatCurrency(item.customUnitPrice ?? item.unitPrice)}</td>
                            <td className="whitespace-nowrap px-2 py-2.5 text-right font-bold sm:px-3">{formatCurrency(item.totalPrice)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {isNotesOpen ? (
                    <div className="mt-4 border border-[var(--epx-surface-raised)] px-3 py-3 text-sm text-[var(--epx-text)]">
                      {selectedNote.notes ?? t("Sin notas para este albaran.")}
                    </div>
                  ) : null}
                </section>
              </div>

              <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-[var(--epx-surface-raised)] bg-white px-5 py-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
                    {t("Total")}
                  </p>
                  <p className="text-2xl font-bold text-[var(--epx-text)]">
                    {formatCurrency(selectedNote.totalAmount)}
                  </p>
                </div>

                {getStatusAction(selectedNote) ? (
                <button
                  className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold ${
                    selectedNote.status === "REVIEWED"
                      ? "border border-[var(--epx-surface-raised)] bg-white text-[var(--epx-text)]"
                      : "bg-[var(--epx-accent)] text-[#131313]"
                  }`}
                  disabled={statusMutation.isPending}
                  onClick={() => {
                    const statusAction = getStatusAction(selectedNote);
                    if (!statusAction) return;
                    statusMutation.mutate({
                      id: selectedNote.id,
                      status: statusAction.nextStatus
                    });
                  }}
                  type="button"
                >
                  <CheckCircleIcon className="h-5 w-5" />
                  {getStatusAction(selectedNote)?.action}
                </button>
                ) : (
                  <Link className="text-sm font-semibold text-[var(--epx-focus)] underline" to="/invoices">
                    {t("Ver factura")}
                  </Link>
                )}
              </div>
            </article>
          ) : (
            <div className="border border-dashed border-[var(--epx-surface-raised)] p-8 text-sm text-[var(--epx-text-muted)]">
              {t("Selecciona un albaran o crea uno nuevo para empezar.")}
            </div>
          )}
        </div>
      </div>

      {isComposerOpen ? (
        <div className="fixed inset-0 z-40 epx-overlay ">
          <button
            aria-hidden="true"
            className="absolute inset-0"
            onClick={closeComposer}
            tabIndex={-1}
            type="button"
          />

          <div aria-labelledby="delivery-composer-title" aria-modal="true" className="absolute inset-x-0 bottom-0 top-0 mx-auto flex min-h-0 max-w-6xl flex-col overflow-hidden bg-white shadow-[var(--epx-floating-shadow)] sm:inset-6 sm:rounded-xl" ref={composerRef} role="dialog" tabIndex={-1}>
            <div className="shrink-0 border-b border-[var(--epx-surface-raised)] bg-white px-4 py-3 sm:px-5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-[var(--epx-text)] sm:text-lg" id="delivery-composer-title">
                    {editingNoteId ? t("Editar albaran") : t("Nuevo albaran")}
                  </h2>
                  {!editingNoteId && draftSavedAt ? (
                    <p aria-live="polite" className="mt-1 text-xs text-[var(--epx-text-muted)]">
                      {draftWasRestored
                        ? t("Borrador recuperado en este dispositivo")
                        : t("Guardado automaticamente a las {time}", { time: formatTime(new Date(draftSavedAt)) })}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {!editingNoteId && hasDeliveryNoteDraftContent(form, customerSearch) ? (
                    <button
                      className="epx-button"
                      onClick={discardLocalDraft}
                      type="button"
                    >
                      {t("Descartar")}
                    </button>
                  ) : null}
                  <button
                    aria-label={t("Cerrar editor de albaran")}
                    className="epx-button"
                    onClick={closeComposer}
                    type="button"
                  >
                    <XMarkIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {draftStorageError ? (
                <p className="mt-2 text-xs text-[var(--epx-danger)]">
                  {t("No se pudo guardar el borrador en este dispositivo. Manten esta ventana abierta.")}
                </p>
              ) : null}
              {voiceFeedbackMessage ? (
                <p className="mt-3 border border-[var(--epx-accent)]/25 bg-[var(--epx-accent-soft)] px-3 py-2 text-sm text-[var(--epx-text)]">
                  {voiceFeedbackMessage}
                </p>
              ) : null}
            </div>

            <div
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-5 sm:py-4"
              onWheelCapture={handleComposerWheelCapture}
              ref={composerContentRef}
            >
              <div className="space-y-4">
                {!editingNoteId ? (
                  <VoiceAlbaranButton available={voiceCapabilities.data?.enabled ?? false} onDataExtracted={handleVoiceDataExtracted} />
                ) : null}

                <div className="grid gap-4 xl:grid-cols-[0.74fr_1.26fr]">
                <section className="space-y-3">
                  <div className={`border bg-white p-3 sm:p-4 ${customerStepReady ? "border-[var(--epx-accent-line)]" : "border-[var(--epx-surface-raised)]"}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--epx-accent-strong)]">
                          {t("Paso 1")}
                        </p>
                        <h4 className="mt-1 text-base font-semibold text-[var(--epx-text)]">{t("Cliente")}</h4>
                      </div>
                      {selectedCustomer ? (
                        <span className="border border-[var(--epx-accent-line)] bg-[var(--epx-accent-soft)] px-2 py-1 text-[10px] font-semibold text-[var(--epx-accent-strong)]">
                          {t("Seleccionado")}
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-3 space-y-2">
                      {selectedCustomer ? (
                        <div className="border border-[var(--epx-accent-line)] bg-[var(--epx-accent-soft)] px-3 py-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[var(--epx-text)]">{selectedCustomer.name}</p>
                              <p className="mt-1 text-xs text-[var(--epx-text-muted)]">
                                {selectedCustomer.phone ?? selectedCustomer.email ?? t("Sin contacto")}
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                className="border border-[var(--epx-surface-raised)] bg-white px-2 py-1 text-[10px] font-semibold text-[var(--epx-text)]"
                                onClick={() => {
                                  setForm((current) => ({ ...current, customerId: "" }));
                                  setCustomerSearch("");
                                }}
                                type="button"
                              >
                                {t("Borrar")}
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <input
                            className="w-full border border-[var(--epx-surface-raised)] bg-white px-3 py-2.5 text-sm text-[var(--epx-text)] outline-none placeholder:text-[var(--epx-text-muted)]"
                            onChange={(event) => setCustomerSearch(event.target.value)}
                            placeholder={t("Introduce un cliente")}
                            value={customerSearch}
                          />

                          {filteredCustomerSuggestions.map((customer) => (
                            <button
                              className="w-full border border-[var(--epx-surface-raised)] bg-white px-3 py-2.5 text-left text-sm text-[var(--epx-text)] transition-colors hover:border-[var(--epx-accent-line)]"
                              key={customer.id}
                              onClick={() => {
                                setForm((current) => ({ ...current, customerId: customer.id }));
                                setCustomerSearch("");
                              }}
                              type="button"
                            >
                              <p className="font-semibold">{customer.name}</p>
                              <p className="mt-1 text-xs text-[var(--epx-text-muted)]">
                                {customer.phone ?? customer.email ?? t("Sin contacto")}
                              </p>
                            </button>
                          ))}

                        </div>
                      )}
                    </div>
                  </div>

                  <div className="border border-[var(--epx-surface-raised)] bg-white p-3 sm:p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
                          {t("Fecha")}
                        </p>
                        <p className="mt-2 text-sm font-semibold text-[var(--epx-text)]">
                          {formatDocumentDate(form.date)}
                        </p>
                      </div>
                      <button
                        className="border border-[var(--epx-surface-raised)] bg-white px-3 py-2 text-xs font-semibold text-[var(--epx-text)] sm:text-sm"
                        onClick={() => openDatePicker(formDateInputRef.current)}
                        type="button"
                      >
                        {t("Cambiar")}
                      </button>
                    </div>
                    <input
                      className="pointer-events-none absolute opacity-0"
                      onChange={(event) =>
                        setForm((current) => ({ ...current, date: event.target.value }))
                      }
                      ref={formDateInputRef}
                      tabIndex={-1}
                      type="date"
                      value={form.date}
                    />
                  </div>
                </section>

                <section className="space-y-3">
                  <div className={`border bg-white p-3 sm:p-4 ${itemsStepReady ? "border-[var(--epx-accent-line)]" : "border-[var(--epx-surface-raised)]"}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--epx-accent-strong)]">
                          {t("Paso 2")}
                        </p>
                        <h4 className="mt-1 text-base font-semibold text-[var(--epx-text)]">{t("Piezas del albaran")}</h4>
                      </div>
                      <button
                        className="epx-button epx-button-primary"
                        disabled={!selectedCustomer}
                        onClick={() => {
                          setNewItemDraft(emptyItem());
                          setSheetState({ itemId: null, mode: "create", open: true });
                        }}
                        type="button"
                      >
                        <PlusIcon className="h-3.5 w-3.5" />
                        {t("Anadir pieza")}
                      </button>
                    </div>

                    <div className="mt-3 space-y-2">
                      {form.items.length ? (
                        form.items.map((item, index) => (
                          <article
                            className="border border-[var(--epx-surface-raised)] bg-white p-2.5 sm:p-3"
                            key={item.clientId}
                          >
                            <div className="flex items-center gap-2 overflow-hidden whitespace-nowrap text-[10px] text-[var(--epx-text-muted)] sm:text-[11px]">
                              <span className="min-w-0 flex-1 truncate font-semibold text-[var(--epx-text)]">
                                <span className="hidden text-[10px] font-semibold text-[var(--epx-text)] sm:text-[11px]">
                                  {`${describeItem({
                                    color: item.color || t("Sin color"),
                                    description: item.description || t("Pieza pendiente"),
                                    linearMeters: parseMeters(item.linearMeters),
                                    pricingMode: item.pricingMode,
                                    primer: item.hasPrimer,
                                    squareMeters:
                                      parseSquareMetersFromMillimeters(item.widthMm, item.heightMm) ??
                                      parseMetersSquared(item.squareMeters),
                                    widthMm: item.widthMm ? Number.parseFloat(item.widthMm.replace(",", ".")) : null,
                                    heightMm: item.heightMm ? Number.parseFloat(item.heightMm.replace(",", ".")) : null,
                                    texture: item.texture,
                                    thickness: item.hasThickness ? 1 : null
                                  })} · x${item.quantity}${item.pricingMode === "UNIT" ? ` · U ${item.customUnitPrice || "0"}` : ""}${item.saveAsSpecialPiece ? " · ESP" : ""}`}
                                </span>
                                <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-semibold text-[var(--epx-text)] sm:text-[11px]">
                                  <span className="truncate">
                                    {describeItem({
                                      color: item.color || t("Sin color"),
                                      description: item.description || t("Pieza pendiente"),
                                      linearMeters: parseMeters(item.linearMeters),
                                      pricingMode: item.pricingMode,
                                      primer: item.hasPrimer,
                                      squareMeters:
                                        parseSquareMetersFromMillimeters(item.widthMm, item.heightMm) ??
                                        parseMetersSquared(item.squareMeters),
                                      widthMm: item.widthMm ? Number.parseFloat(item.widthMm.replace(",", ".")) : null,
                                      heightMm: item.heightMm ? Number.parseFloat(item.heightMm.replace(",", ".")) : null,
                                      texture: item.texture,
                                      thickness: item.hasThickness ? 1 : null
                                    })}
                                  </span>
                                  <span className="text-[var(--epx-text-muted)]">·</span>
                                  <span>x{item.quantity}</span>
                                  {item.pricingMode === "UNIT" ? (
                                    <>
                                      <span className="text-[var(--epx-text-muted)]">·</span>
                                      <span className="inline-flex items-center gap-1">
                                        <span>U</span>
                                        <span>{item.customUnitPrice || "0"}</span>
                                      </span>
                                    </>
                                  ) : null}
                                  {item.saveAsSpecialPiece ? (
                                    <>
                                      <span className="text-[var(--epx-text-muted)]">·</span>
                                      <span
                                        aria-label={t("Pieza especial")}
                                        className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[var(--epx-accent-soft)] text-[10px] text-[var(--epx-accent-strong)]"
                                        title={t("Pieza especial")}
                                      >
                                        ★
                                      </span>
                                    </>
                                  ) : null}
                                </span>
                                <span className="hidden truncate text-[10px] text-[var(--epx-text-muted)]">
                                  {`${describeItem({
                                    color: item.color || t("Sin color"),
                                    description: item.description || t("Pieza pendiente"),
                                    linearMeters: parseMeters(item.linearMeters),
                                    pricingMode: item.pricingMode,
                                    primer: item.hasPrimer,
                                    squareMeters:
                                      parseSquareMetersFromMillimeters(item.widthMm, item.heightMm) ??
                                      parseMetersSquared(item.squareMeters),
                                    widthMm: item.widthMm ? Number.parseFloat(item.widthMm.replace(",", ".")) : null,
                                    heightMm: item.heightMm ? Number.parseFloat(item.heightMm.replace(",", ".")) : null,
                                    texture: item.texture,
                                    thickness: item.hasThickness ? 1 : null
                                  })} · x${item.quantity}`}
                                </span>
                              </span>
                              <span className="shrink-0 text-[10px] font-semibold text-[var(--epx-accent-strong)] sm:text-xs">
                                {currentPriceBatch?.totals[item.clientId] !== undefined
                                  ? formatCurrency(currentPriceBatch.totals[item.clientId])
                                  : "—"}
                              </span>
                            </div>
                            <div className="hidden mt-3 flex flex-wrap gap-2 text-xs text-[var(--epx-text-muted)]">
                              {item.pricingMode === "UNIT" ? (
                                <span>U {item.customUnitPrice || "0"} €</span>
                              ) : (
                                <>
                                  <span className="inline-flex items-center gap-1">
                                    <UnitToken base="m" suffix="l" />
                                    <span>{item.linearMeters || "0"}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <span>mm</span>
                                    <span>{item.widthMm && item.heightMm ? `${item.widthMm}x${item.heightMm}` : "—"}</span>
                                  </span>
                                </>
                              )}
                              {item.hasThickness ? <span>{t("Grosor")}</span> : null}
                              {item.hasPrimer ? <span>{t("Imprimacion")}</span> : null}
                              {item.saveAsSpecialPiece ? <span>{t("Guardar especial")}</span> : null}
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                className="inline-flex items-center gap-1.5 border border-[var(--epx-surface-raised)] bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--epx-text)]"
                                onClick={() =>
                                  setSheetState({ itemId: item.clientId, mode: "edit", open: true })
                                }
                                type="button"
                              >
                                <PencilSquareIcon className="h-3.5 w-3.5" />
                                {t("Editar")}
                              </button>
                              <button
                                className="inline-flex items-center gap-1.5 border border-[#d3a29b] bg-[var(--epx-danger-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--epx-danger)]"
                                onClick={() => removeItem(item.clientId)}
                                type="button"
                              >
                                <TrashIcon className="h-3.5 w-3.5" />
                                {t("Quitar")}
                              </button>
                            </div>
                          </article>
                        ))
                      ) : (
                        <div className="border border-dashed border-[var(--epx-surface-raised)] bg-white px-3 py-4 text-xs text-[var(--epx-text-muted)] sm:px-4 sm:py-5 sm:text-sm">
                          {t("Todavia no hay piezas. Anade la primera para continuar.")}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="border border-[var(--epx-surface-raised)] bg-white p-3 sm:p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--epx-accent-strong)]">
                      {t("Paso 3")}
                    </p>
                    <h4 className="mt-1 text-base font-semibold text-[var(--epx-text)]">{t("Revision final")}</h4>
                    <textarea
                      className="mt-3 min-h-24 w-full border border-[var(--epx-surface-raised)] bg-white px-3 py-2.5 text-sm text-[var(--epx-text)] outline-none placeholder:text-[var(--epx-text-muted)]"
                      onChange={(event) =>
                        setForm((current) => ({ ...current, notes: event.target.value }))
                      }
                      placeholder={t("Notas del trabajo")}
                      value={form.notes}
                    />

                    {formError || mutationError ? (
                      <p className="mt-3 border border-[#d3a29b] bg-[var(--epx-danger-soft)] px-3 py-2.5 text-sm text-[var(--epx-danger)]">
                        {localizeError(formError ?? mutationError ?? "")}
                      </p>
                    ) : null}
                  </div>
                </section>
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 shrink-0 flex flex-wrap items-end justify-between gap-3 border-t border-[var(--epx-surface-raised)] bg-white px-4 py-3 sm:px-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--epx-text-muted)]">
                  {t("Total del albaran")}
                </p>
                <p className="text-xl font-bold text-[var(--epx-text)] sm:text-2xl">{liveTotal === null ? "—" : formatCurrency(liveTotal)}</p>
                {currentPriceBatch?.failed ? (
                  <p className="text-xs text-[var(--epx-danger)]" role="status">{t("No se pudo calcular el precio")}</p>
                ) : null}
                {!editingNoteId ? <p className="mt-1 max-w-sm text-xs text-[var(--epx-text-muted)]">{t("Después de guardar, puedes marcar el albarán como pendiente desde su detalle.")}</p> : null}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  className="epx-button epx-button-primary"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  onClick={() => void submitForm()}
                  type="button"
                >
                  {editingNoteId ? t("Guardar cambios") : t("Guardar borrador")}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {invoiceSelection.length > 0 && !invoicePreviewData ? (
        <aside
          aria-live="polite"
          className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] z-40 mx-auto max-w-xl rounded-xl border border-[var(--epx-accent-line)] bg-[var(--epx-surface-soft)] shadow-[var(--epx-floating-shadow)] lg:bottom-4"
        >
          <div className="flex min-w-0 items-center gap-2 p-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 px-1">
              <span className="flex h-9 min-w-9 shrink-0 items-center justify-center bg-[var(--epx-accent)] px-2 text-sm font-bold text-[#131313]">
                {invoiceSelection.length}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--epx-text)]">
                  {invoiceSelection.length === 1
                    ? t("1 albarán seleccionado")
                : t("{count} albaranes seleccionados", { count: invoiceSelection.length })}
                </p>
                <p className="truncate text-xs text-[var(--epx-text-muted)]">
                  {t("Puedes seguir añadiendo desde la lista")}
                </p>
              </div>
            </div>
            <button
              aria-label={t("Vaciar selección de factura")}
              className="flex h-11 w-11 shrink-0 items-center justify-center border border-[var(--epx-surface-raised)] text-[var(--epx-text-muted)] transition-colors hover:border-[var(--epx-surface-raised)] hover:text-[var(--epx-text)]"
              disabled={invoicePreviewMutation.isPending}
              onClick={() => setInvoiceSelection([])}
              type="button"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
            <button
              className="min-h-11 shrink-0 bg-[var(--epx-accent)] px-3 text-sm font-bold text-[#131313] disabled:cursor-wait disabled:opacity-60 sm:px-4"
              disabled={invoicePreviewMutation.isPending}
              onClick={confirmInvoice}
              type="button"
            >
              {invoicePreviewMutation.isPending ? t("Preparando…") : t("Revisar factura")}
            </button>
          </div>
          {invoicePreviewMutation.error instanceof ApiError ? (
            <div className="border-t border-[#d3a29b] bg-[var(--epx-danger-soft)] px-3 py-2">
              <p className="text-sm text-[var(--epx-danger)]" role="alert">
                {localizeError(invoicePreviewMutation.error.message, invoicePreviewMutation.error.status)}
              </p>
            </div>
          ) : null}
        </aside>
      ) : null}

      <ItemFormSheet
        availableTemplates={availableItemTemplates}
        customer={selectedCustomer}
        customerId={form.customerId}
        initialItem={currentSheetItem}
        isOpen={sheetState.open}
        mode={sheetState.mode}
        onClose={() => setSheetState({ itemId: null, mode: "create", open: false })}
        onSave={handleSheetSave}
      />
      {invoicePreviewData ? (
        <InvoicePreviewDialog
          key={invoicePreviewData.previewToken}
          data={invoicePreviewData}
          error={invoiceMutation.error instanceof ApiError ? invoiceMutation.error.message : null}
          errorStatus={invoiceMutation.error instanceof ApiError ? invoiceMutation.error.status : undefined}
          isSubmitting={invoiceMutation.isPending}
          onClose={() => {
            if (!invoiceMutation.isPending) {
              invoiceMutation.reset();
              setInvoicePreviewData(null);
            }
          }}
          onConfirm={() =>
            invoiceMutation.mutate({
              deliveryNoteIds: invoicePreviewData.preview.deliveryNotes.map((note) => note.id),
              previewToken: invoicePreviewData.previewToken
            })
          }
        />
      ) : null}
    </section>
  );
};
