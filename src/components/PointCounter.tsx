"use client";

interface PointCounterProps {
  points: number;
}

export default function PointCounter({ points }: PointCounterProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-muted-foreground uppercase">Points</span>
      <span className="text-2xl font-bold font-mono tabular-nums">
        {points}
      </span>
    </div>
  );
}
