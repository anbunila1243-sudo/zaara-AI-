import { useEffect } from "react";

export function useKeyboardShortcuts({
  inputRef,
  onClearInput,
  onRequestClear,
}) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.ctrlKey && !event.metaKey && !event.altKey) {
        const key = event.key.toLowerCase();
        if (key === "k") {
          event.preventDefault();
          inputRef?.current?.focus?.();
          return;
        }
        if (key === "l") {
          event.preventDefault();
          onRequestClear?.();
          return;
        }
      }

      if (event.key === "Escape") {
        const inputEl = inputRef?.current;
        const isInputTarget =
          !inputEl ||
          document.activeElement === inputEl ||
          event.target === inputEl;

        if (isInputTarget) {
          event.preventDefault();
          onClearInput?.();
          inputEl?.blur?.();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [inputRef, onClearInput, onRequestClear]);
}
