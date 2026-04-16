"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export default function Landing() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleCreate() {
    setLoading(true);
    try {
      const res = await fetch("/api/rooms", { method: "POST" });
      const data = await res.json();
      if (data.roomId) {
        router.push(`/room/${data.roomId}`);
      }
    } catch (error) {
      console.error("Failed to create room:", error);
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-8 px-4">
      <div className="text-center space-y-4 animate-fade-in">
        <h1 className="text-6xl font-bold tracking-tight">Hobbyist</h1>
        <p className="text-muted-foreground text-lg max-w-md">
          How well do you know each other? Guess the word, vote on who submitted it.
        </p>
      </div>
      <Button
        size="lg"
        onClick={handleCreate}
        disabled={loading}
        className="text-lg px-8 py-6 animate-fade-in"
        style={{ animationDelay: "0.2s" }}
      >
        {loading ? "Creating..." : "Create Game"}
      </Button>
    </div>
  );
}
