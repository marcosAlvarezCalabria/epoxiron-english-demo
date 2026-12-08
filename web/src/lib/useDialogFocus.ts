import { useEffect, useRef } from "react";

const stack: HTMLElement[] = [];
let previousBodyOverflow = "";
let previousRootOverflow = "";
const focusable = 'button:not([disabled]), a[href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const visibleControls = (dialog: HTMLElement) =>
  Array.from(dialog.querySelectorAll<HTMLElement>(focusable))
    .filter((element) => element.tabIndex >= 0 && element.getClientRects().length > 0);

export const useDialogFocus = <T extends HTMLElement = HTMLDivElement>(open: boolean, close: () => void, canClose = true) => {
  const ref = useRef<T>(null);
  const action = useRef({ close, canClose });

  useEffect(() => {
    action.current = { close, canClose };
  }, [close, canClose]);

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const previous = document.activeElement;
    if (!stack.length) {
      previousBodyOverflow = document.body.style.overflow;
      previousRootOverflow = document.documentElement.style.overflow;
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
    }
    stack.push(dialog);
    const frame = window.requestAnimationFrame(() => {
      if (stack.at(-1) !== dialog) return;
      (dialog.querySelector<HTMLElement>("[data-dialog-focus]") ?? visibleControls(dialog)[0] ?? dialog).focus();
    });

    const onKey = (event: KeyboardEvent) => {
      if (stack.at(-1) !== dialog) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (action.current.canClose) action.current.close();
        return;
      }
      if (event.key !== "Tab") return;
      const controls = visibleControls(dialog);
      const first = controls[0];
      const last = controls.at(-1);
      if (!first || !last) {
        event.preventDefault();
        dialog.focus();
      } else if (!dialog.contains(document.activeElement) ||
        (event.shiftKey ? document.activeElement === first : document.activeElement === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };

    document.addEventListener("keydown", onKey, true);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKey, true);
      const index = stack.lastIndexOf(dialog);
      if (index >= 0) stack.splice(index, 1);
      if (!stack.length) {
        document.body.style.overflow = previousBodyOverflow;
        document.documentElement.style.overflow = previousRootOverflow;
      }
      const parent = stack.at(-1);
      if (previous instanceof HTMLElement && previous.isConnected && (!parent || parent.contains(previous))) {
        previous.focus();
      } else {
        (parent ?? document.getElementById("work-main"))?.focus();
      }
    };
  }, [open]);

  return ref;
};
