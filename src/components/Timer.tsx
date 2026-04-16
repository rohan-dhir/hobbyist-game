"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { cn } from "@/lib/utils";

interface TimerProps {
  endsAt: number;
  onExpire: () => void;
  label?: string;
}

export default function Timer({ endsAt, onExpire, label }: TimerProps) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
  );
  const expiredRef = useRef(false);

  const handleExpire = useCallback(() => {
    if (!expiredRef.current) {
      expiredRef.current = true;
      onExpire();
    }
  }, [onExpire]);

  useEffect(() => {
    expiredRef.current = false;
    setRemaining(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));

    const interval = setInterval(() => {
      const secs = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setRemaining(secs);
      if (secs <= 0) {
        clearInterval(interval);
        handleExpire();
      }
    }, 200);

    return () => clearInterval(interval);
  }, [endsAt, handleExpire]);

  const isWarning = remaining <= 3 && remaining > 0;

  return (
    <div className="flex items-center gap-2">
      {label && (
        <span className="text-sm text-muted-foreground">{label}</span>
      )}
      <span
        className={cn(
          "text-2xl font-mono font-bold tabular-nums",
          isWarning && "animate-pulse-warning"
        )}
      >
        {remaining}s
      </span>
    </div>
  );
}
