"use client";

import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import type { TileStatus } from "@/types/game";

interface TileProps {
  letter?: string;
  status?: TileStatus;
  delay?: number;
  state: "idle" | "active" | "revealed";
}

const statusColors: Record<string, string> = {
  correct: "bg-green-600 border-green-600 text-white",
  present: "bg-yellow-500 border-yellow-500 text-white",
  absent: "bg-zinc-700 border-zinc-700 text-white",
  empty: "bg-transparent border-zinc-600",
};

export default function Tile({ letter, status, delay = 0, state }: TileProps) {
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    if (state === "revealed" && status) {
      const timer = setTimeout(() => setFlipped(true), delay);
      return () => clearTimeout(timer);
    }
    setFlipped(false);
  }, [state, status, delay]);

  const frontClasses = cn(
    "w-full h-full flex items-center justify-center border-2 rounded text-2xl font-bold uppercase",
    state === "active" && letter
      ? "border-zinc-400 bg-transparent"
      : "border-zinc-600 bg-transparent"
  );

  const backClasses = cn(
    "w-full h-full flex items-center justify-center border-2 rounded text-2xl font-bold uppercase",
    statusColors[status || "empty"]
  );

  return (
    <div className="tile-container w-14 h-14 sm:w-16 sm:h-16">
      <div className={cn("tile-inner w-full h-full", flipped && "flipped")}>
        <div className={cn("tile-front", frontClasses)}>
          <span className={letter ? "animate-pop-in" : ""}>
            {letter || ""}
          </span>
        </div>
        <div className={cn("tile-back", backClasses)}>
          {letter || ""}
        </div>
      </div>
    </div>
  );
}
