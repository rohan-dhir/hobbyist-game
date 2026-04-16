"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { isValidAnswer } from "@/lib/dictionary";

interface WordSubmissionFormProps {
  roomId: string;
  uid: string;
  existingNames: string[];
  onSubmit: () => void;
}

export default function WordSubmissionForm({
  roomId,
  uid,
  existingNames,
  onSubmit,
}: WordSubmissionFormProps) {
  const [name, setName] = useState("");
  const [words, setWords] = useState(["", "", ""]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const nameError = (() => {
    if (!name.trim()) return "";
    if (name.trim().length > 16) return "Max 16 characters";
    if (!/^[a-zA-Z0-9 ]+$/.test(name.trim())) return "Letters, numbers, and spaces only";
    if (
      existingNames.some(
        (n) => n.toLowerCase() === name.trim().toLowerCase()
      )
    )
      return "Name already taken";
    return "";
  })();

  const filledWords = words.filter((w) => w.length > 0);

  const canSubmit =
    name.trim().length > 0 &&
    !nameError &&
    filledWords.length > 0 &&
    filledWords.every((w) => w.length === 5) &&
    Object.keys(errors).filter((k) => k.startsWith("word")).length === 0 &&
    !submitting;

  function handleWordChange(index: number, value: string) {
    const filtered = value.replace(/[^a-zA-Z]/g, "").slice(0, 5);
    const newWords = [...words];
    newWords[index] = filtered;
    setWords(newWords);

    // Clear error for this field
    const newErrors = { ...errors };
    delete newErrors[`word${index}`];
    setErrors(newErrors);
  }

  async function handleSubmit() {
    const newErrors: Record<string, string> = {};
    const filledWords = words.filter((w) => w.length > 0);

    if (filledWords.length === 0) {
      newErrors["word0"] = "Enter at least one word";
      setErrors(newErrors);
      return;
    }

    words.forEach((word, i) => {
      if (word.length === 0) return; // optional — skip empty
      if (word.length !== 5) {
        newErrors[`word${i}`] = "Must be exactly 5 letters";
      } else if (!isValidAnswer(word)) {
        newErrors[`word${i}`] = "Not a valid word";
      }
    });

    // Check self-duplicates among filled words only
    const lower = filledWords.map((w) => w.toLowerCase());
    words.forEach((word, i) => {
      if (word.length === 0) return;
      const w = word.toLowerCase();
      if (lower.indexOf(w) !== lower.lastIndexOf(w)) {
        newErrors[`word${i}`] = "Already used this word";
      }
    });

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/rooms/${roomId}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid,
          name: name.trim(),
          words: filledWords.map((w) => w.toLowerCase()),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrors({ form: data.error });
        setSubmitting(false);
        return;
      }

      onSubmit();
    } catch {
      setErrors({ form: "Failed to join. Try again." });
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 w-full max-w-sm animate-fade-in">
      <div className="space-y-2">
        <label className="text-sm font-medium">Display Name</label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && canSubmit) handleSubmit(); }}
          placeholder="Enter your name"
          maxLength={16}
          className={nameError ? "border-red-500" : ""}
        />
        {nameError && (
          <p className="text-red-500 text-xs">{nameError}</p>
        )}
      </div>

      <div className="space-y-3">
        <label className="text-sm font-medium">Secret Words</label>
        {words.map((word, i) => (
          <div key={i} className="space-y-1">
            <div className="relative">
              <Input
                value={word}
                onChange={(e) => handleWordChange(i, e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && canSubmit) handleSubmit(); }}
                placeholder={i === 0 ? "Word 1" : `Word ${i + 1} (optional)`}
                maxLength={5}
                className={`uppercase tracking-widest font-mono text-center ${
                  errors[`word${i}`] ? "border-red-500" : ""
                }`}
              />
            </div>
            {errors[`word${i}`] && (
              <p className="text-red-500 text-xs">{errors[`word${i}`]}</p>
            )}
          </div>
        ))}
      </div>

      {errors.form && (
        <p className="text-red-500 text-sm text-center">{errors.form}</p>
      )}

      <Button
        onClick={handleSubmit}
        disabled={!canSubmit}
        className="w-full"
        size="lg"
      >
        {submitting ? "Joining..." : "Submit & Join"}
      </Button>
    </div>
  );
}
