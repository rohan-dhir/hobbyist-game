"use client";

import { useState, useEffect } from "react";
import Tile from "@/components/Tile";
import type { Attempt } from "@/types/game";

interface TileGridProps {
  attempts: Attempt[];
  currentInput: string;
  maxGuesses: number;
  shaking: boolean;
  wordLength: number;
  revealAnswer?: string;
}

function getTileClasses(wordLength: number): { sizeClass: string; textClass: string } {
  if (wordLength <= 5) return { sizeClass: "w-14 h-14 sm:w-16 sm:h-16", textClass: "text-2xl" };
  if (wordLength <= 7) return { sizeClass: "w-11 h-11 sm:w-12 sm:h-12", textClass: "text-xl" };
  if (wordLength <= 9) return { sizeClass: "w-9 h-9 sm:w-10 sm:h-10", textClass: "text-lg" };
  return { sizeClass: "w-8 h-8 sm:w-9 sm:h-9", textClass: "text-base" };
}

export default function TileGrid({
  attempts,
  currentInput,
  maxGuesses,
  shaking,
  wordLength,
  revealAnswer,
}: TileGridProps) {
  const [revealedAnswer, setRevealedAnswer] = useState(false);
  const { sizeClass, textClass } = getTileClasses(wordLength);

  useEffect(() => {
    if (revealAnswer) {
      const timer = setTimeout(() => setRevealedAnswer(true), 300);
      return () => clearTimeout(timer);
    }
    setRevealedAnswer(false);
  }, [revealAnswer]);

  const rows = [];

  // Completed guess rows
  for (let r = 0; r < attempts.length; r++) {
    const attempt = attempts[r];
    rows.push(
      <div key={`row-${r}`} className="flex gap-1.5 justify-center">
        {attempt.result.map((tile, c) => (
          <Tile
            key={`${r}-${c}`}
            letter={tile.letter}
            status={tile.status}
            delay={c * 100}
            state="revealed"
            sizeClass={sizeClass}
            textClass={textClass}
          />
        ))}
      </div>
    );
  }

  // Active input row
  if (attempts.length < maxGuesses) {
    const inputLetters = currentInput.toUpperCase().split("");
    rows.push(
      <div
        key="active"
        className={`flex gap-1.5 justify-center ${shaking ? "animate-shake" : ""}`}
      >
        {Array.from({ length: wordLength }).map((_, c) => (
          <Tile
            key={`active-${c}`}
            letter={inputLetters[c]}
            state="active"
            sizeClass={sizeClass}
            textClass={textClass}
          />
        ))}
      </div>
    );

    // Empty remaining rows
    for (let r = attempts.length + 1; r < maxGuesses; r++) {
      rows.push(
        <div key={`empty-${r}`} className="flex gap-1.5 justify-center">
          {Array.from({ length: wordLength }).map((_, c) => (
            <Tile key={`${r}-${c}`} state="idle" sizeClass={sizeClass} textClass={textClass} />
          ))}
        </div>
      );
    }
  }

  return (
    <div className="space-y-1.5">
      {rows}
      {/* Answer reveal row */}
      {revealAnswer && (
        <div className="mt-4 pt-4 border-t border-zinc-700">
          <p className="text-center text-xs text-muted-foreground mb-2">
            The answer was:
          </p>
          <div className="flex gap-1.5 justify-center">
            {revealAnswer
              .toUpperCase()
              .split("")
              .map((letter, c) => (
                <Tile
                  key={`answer-${c}`}
                  letter={letter}
                  status="correct"
                  delay={c * 100}
                  state={revealedAnswer ? "revealed" : "idle"}
                  sizeClass={sizeClass}
                  textClass={textClass}
                />
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
