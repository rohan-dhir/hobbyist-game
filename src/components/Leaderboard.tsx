"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { Player } from "@/types/game";
import { isPlayerConnected } from "@/lib/player-status";
import { useNow } from "@/hooks/useNow";

interface LeaderboardProps {
  players: Player[];
  currentUid: string;
}

export default function Leaderboard({ players, currentUid }: LeaderboardProps) {
  const [collapsed, setCollapsed] = useState(false);
  const now = useNow(5000);

  const sorted = [...players].sort(
    (a, b) => b.points - a.points || a.uid.localeCompare(b.uid)
  );

  // Assign ranks handling ties
  let rank = 1;
  const ranked = sorted.map((player, i) => {
    if (i > 0 && player.points < sorted[i - 1].points) {
      rank = i + 1;
    }
    return { ...player, rank };
  });

  return (
    <div className="w-full">
      {/* Mobile toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="lg:hidden text-sm text-muted-foreground mb-2 flex items-center gap-1"
      >
        Leaderboard {collapsed ? "▸" : "▾"}
      </button>

      <div
        className={cn(
          "space-y-1 transition-all overflow-hidden",
          collapsed ? "max-h-0 lg:max-h-none" : "max-h-[500px]"
        )}
      >
        <h3 className="text-xs font-semibold uppercase text-muted-foreground tracking-wider mb-2">
          Leaderboard
        </h3>
        {ranked.map((player) => {
          const connected = isPlayerConnected(player, now);
          return (
            <div
              key={player.uid}
              className={cn(
                "flex items-center justify-between py-1.5 px-2 rounded text-sm transition-all",
                player.uid === currentUid
                  ? "bg-primary/10 text-primary font-medium"
                  : "text-muted-foreground",
                !connected && "opacity-50"
              )}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-5 text-center font-mono text-xs shrink-0">
                  #{player.rank}
                </span>
                <span
                  className={cn(
                    "w-1.5 h-1.5 rounded-full shrink-0",
                    connected ? "bg-green-500" : "bg-zinc-500"
                  )}
                  title={connected ? "Online" : "Offline"}
                />
                <span className="truncate max-w-[100px]">{player.name}</span>
              </div>
              <span className="font-mono font-bold">{player.points}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
