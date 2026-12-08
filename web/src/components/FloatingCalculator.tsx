import { useI18n } from "@/i18n/LanguageProvider";
import { CalculatorIcon, ClipboardIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { type KeyboardEvent, useRef, useState } from "react";
import {
  backspace, chooseOperator, enterDecimal, enterDigit, evaluate,
  initialCalculatorState, percent, toggleSign, type CalculatorOperator
} from "@/features/calculator/calculatorEngine";

const keys = ["7", "8", "9", "÷", "4", "5", "6", "×", "1", "2", "3", "−", "0", ".", "=", "+"] as const;
const keyboardOperators: Record<string, CalculatorOperator> = { "+": "+", "-": "−", "*": "×", "/": "÷" };

export const FloatingCalculator = () => {
  const { t, language } = useI18n();
  const [state, setState] = useState(initialCalculatorState);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const display = language === "es" ? state.display.replace(".", ",") : state.display;

  const handleKey = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key;
    if (/^\d$/.test(key)) setState((current) => enterDigit(current, key));
    else if (key === "." || key === ",") setState(enterDecimal);
    else if (key === "=") setState(evaluate);
    else if (key === "Backspace") setState(backspace);
    else if (key === "%") setState(percent);
    else if (keyboardOperators[key]) setState((current) => chooseOperator(current, keyboardOperators[key]));
    else return;
    event.preventDefault();
    setCopyState("idle");
  };

  const press = (key: typeof keys[number]) => {
    setCopyState("idle");
    if (/^\d$/.test(key)) setState((current) => enterDigit(current, key));
    else if (key === ".") setState(enterDecimal);
    else if (key === "=") setState(evaluate);
    else setState((current) => chooseOperator(current, key as CalculatorOperator));
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(display); setCopyState("copied"); }
    catch { setCopyState("failed"); }
  };

  return (
    <>
      <button aria-haspopup="dialog" aria-label={t("Abrir calculadora")} className="epx-button"
        onClick={() => { setCopyState("idle"); dialog.current?.showModal(); }} ref={trigger}
        title={t("Calculadora")} type="button">
        <CalculatorIcon aria-hidden="true" className="h-5 w-5" />
      </button>
      <dialog aria-labelledby="calculator-title"
        className="fixed inset-x-3 bottom-4 top-auto m-0 ml-auto max-h-[calc(100dvh-24px)] w-[calc(100vw-24px)] max-w-[320px] overflow-y-auto rounded-xl bg-white p-4 text-[var(--epx-text)] shadow-[var(--epx-floating-shadow)] backdrop:bg-[#102f3c]/50 sm:inset-x-auto sm:bottom-auto sm:right-6 sm:top-20"
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
        onClose={() => trigger.current?.focus()}
        onKeyDown={handleKey}
        ref={dialog}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold" id="calculator-title">{t("Calculadora")}</h2>
          <button aria-label={t("Cerrar calculadora")} className="epx-button" onClick={() => dialog.current?.close()} type="button">
            <XMarkIcon aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <output aria-live="polite" className="mt-3 block min-h-14 break-all rounded-lg border border-[var(--epx-surface-raised)] bg-[var(--epx-surface-soft)] px-3 py-2 text-right text-3xl font-semibold">
          {display}
        </output>
        <div className="mt-3 grid grid-cols-4 gap-1.5">
          <button aria-label={t("Borrar resultado")} className="epx-button" onClick={() => { setState(initialCalculatorState); setCopyState("idle"); }} type="button">C</button>
          <button aria-label={t("Cambiar signo")} className="epx-button" onClick={() => { setState(toggleSign); setCopyState("idle"); }} type="button">±</button>
          <button aria-label={t("Porcentaje")} className="epx-button" onClick={() => { setState(percent); setCopyState("idle"); }} type="button">%</button>
          <button aria-label={t("Borrar último carácter")} className="epx-button" onClick={() => { setState(backspace); setCopyState("idle"); }} type="button">⌫</button>
          {keys.map((key) => (
            <button className={`epx-button ${key === "=" ? "epx-button-primary" : ""}`} key={key} onClick={() => press(key)} type="button">
              {key === "." && language === "es" ? "," : key}
            </button>
          ))}
        </div>
        <button className="epx-button mt-3 w-full" onClick={() => void copy()} type="button">
          <ClipboardIcon aria-hidden="true" className="h-4 w-4" /> {t("Copiar resultado")}
        </button>
        <div aria-live="polite" className="mt-2 text-sm text-[var(--epx-text-muted)]">
          {copyState === "copied" ? t("Copiado") : copyState === "failed" ? t("No se pudo copiar el resultado.") : null}
        </div>
      </dialog>
    </>
  );
};
