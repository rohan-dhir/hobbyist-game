"use client";

import { useEffect, useCallback, useRef } from "react";

interface GuessInputProps {
  currentInput: string;
  onInputChange: (input: string) => void;
  onSubmit: (guess: string) => void;
  disabled: boolean;
  wordLength: number;
}

export default function GuessInput({
  currentInput,
  onInputChange,
  onSubmit,
  disabled,
  wordLength,
}: GuessInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!disabled) {
      inputRef.current?.focus();
    }
  }, [disabled]);

  const handleBlur = useCallback(() => {
    if (!disabled) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [disabled]);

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
        if (currentInput.length === wordLength) {
          onSubmit(currentInput);
        }
        return;
      }

      if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        if (currentInput.length < wordLength) {
          onInputChange(currentInput + e.key.toLowerCase());
        }
      }
    },
    [currentInput, onInputChange, onSubmit, disabled, wordLength]
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (disabled) return;
      const letters = e.target.value.replace(/[^a-zA-Z]/g, "").toLowerCase();
      if (letters.length > 0 && currentInput.length < wordLength) {
        const toAdd = letters.slice(0, wordLength - currentInput.length);
        onInputChange(currentInput + toAdd);
      }
      e.target.value = "";
    },
    [currentInput, onInputChange, disabled, wordLength]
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
