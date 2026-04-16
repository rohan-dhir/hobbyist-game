"use client";

import { useEffect, useCallback, useRef } from "react";

interface GuessInputProps {
  currentInput: string;
  onInputChange: (input: string) => void;
  onSubmit: (guess: string) => void;
  disabled: boolean;
}

export default function GuessInput({
  currentInput,
  onInputChange,
  onSubmit,
  disabled,
}: GuessInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus on mount and whenever the input becomes enabled —
  // this opens the native keyboard on mobile.
  useEffect(() => {
    if (!disabled) {
      inputRef.current?.focus();
    }
  }, [disabled]);

  // Re-focus after any element steals focus (e.g. leaderboard toggle button).
  // requestAnimationFrame lets the click event on the other element complete
  // first before we steal focus back.
  const handleBlur = useCallback(() => {
    if (!disabled) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [disabled]);

  // Desktop: keydown fires reliably. preventDefault blocks the character
  // from being inserted into the native input, so onChange won't fire
  // for the same keystroke.
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (disabled) return;

      if (e.key === "Backspace") {
        e.preventDefault();
        onInputChange(currentInput.slice(0, -1));
        return;
      }

      if (e.key === "Enter") {
        e.preventDefault();
        if (currentInput.length === 5) {
          onSubmit(currentInput);
        }
        return;
      }

      if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        if (currentInput.length < 5) {
          onInputChange(currentInput + e.key.toLowerCase());
        }
      }
    },
    [currentInput, onInputChange, onSubmit, disabled]
  );

  // Mobile: keydown fires as "Process" for IME input and doesn't block
  // insertion, so characters land in the native input and onChange fires.
  // Capture whatever was typed, then reset the native input to empty so
  // it never accumulates.
  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (disabled) return;
      const letters = e.target.value.replace(/[^a-zA-Z]/g, "").toLowerCase();
      if (letters.length > 0 && currentInput.length < 5) {
        const toAdd = letters.slice(0, 5 - currentInput.length);
        onInputChange(currentInput + toAdd);
      }
      e.target.value = "";
    },
    [currentInput, onInputChange, disabled]
  );

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode="text"
      autoCapitalize="none"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      onKeyDown={handleKeyDown}
      onChange={handleChange}
      onBlur={handleBlur}
      style={{ position: "fixed", opacity: 0, width: 1, height: 1, top: 0, left: 0 }}
      aria-label="Type your guess"
    />
  );
}
