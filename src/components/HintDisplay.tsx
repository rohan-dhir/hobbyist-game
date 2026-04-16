"use client";

interface HintDisplayProps {
  hint: string;
  animate?: boolean;
}

export default function HintDisplay({ hint, animate = true }: HintDisplayProps) {
  return (
    <div className="text-center px-4">
      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">
        Hint
      </p>
      <p
        className={`text-lg sm:text-xl font-medium italic text-primary ${
          animate ? "animate-slide-up" : ""
        }`}
      >
        &ldquo;{hint}&rdquo;
      </p>
    </div>
  );
}
