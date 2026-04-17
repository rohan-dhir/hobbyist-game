"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import type { Room } from "@/types/game";
import type { GameState } from "@/hooks/useGameState";
import { isValidGuess } from "@/lib/dictionary";
import { padGuess } from "@/lib/utils";
import { MAX_GUESSES } from "@/lib/game-logic";
import HintDisplay from "@/components/HintDisplay";
import TileGrid from "@/components/TileGrid";
import GuessInput from "@/components/GuessInput";
import Timer from "@/components/Timer";
import OwnerWaitScreen from "@/components/OwnerWaitScreen";
import VotingOverlay from "@/components/VotingOverlay";
import ResultOverlay from "@/components/ResultOverlay";
import Leaderboard from "@/components/Leaderboard";
import PointCounter from "@/components/PointCounter";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api-client";

interface GameBoardProps {
  room: Room;
  uid: string;
  gameState: GameState;
  roomId: string;
  ownerRoundsLoading: boolean;
}

export default function GameBoard({
  room,
  uid,
  gameState,
  roomId,
  ownerRoundsLoading,
}: GameBoardProps) {
  const [currentInput, setCurrentInput] = useState("");
  const [shaking, setShaking] = useState(false);
  const [guessLoading, setGuessLoading] = useState(false);
  const advancingRef = useRef(false);

  const {
    isHost,
    currentRound,
    currentRoundIndex,
    phase,
    isOwner,
    myGuesses,
    playerList,
    playerMap,
    phaseEndsAt,
    totalRounds,
  } = gameState;

  const myPoints = room.players[uid]?.points || 0;
  const isFinishedGuessing = myGuesses?.finished || false;
  const wordLength = currentRound?.wordLength ?? 5;

  const advancePhase = useCallback(
    async (expectedPhase: string) => {
      if (advancingRef.current) return;
      advancingRef.current = true;
      try {
        await apiFetch(`/api/rooms/${roomId}/advance-phase`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ uid, expectedPhase }),
        });
      } catch {
        // Ignore — another client may have already advanced
      }
      setTimeout(() => {
        advancingRef.current = false;
      }, 1000);
    },
    [roomId, uid]
  );

  const submitGuess = useCallback(
    async (guess: string) => {
      if (guessLoading || isFinishedGuessing) return;
      setGuessLoading(true);
      try {
        const res = await apiFetch(`/api/rooms/${roomId}/guess`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ uid, guess }),
        });
        const data = await res.json();
        if (!res.ok) {
          if (data.error === "Not a valid word") {
            setShaking(true);
            setTimeout(() => setShaking(false), 400);
          } else {
            toast.error(data.error);
          }
          setGuessLoading(false);
          return;
        }
        setCurrentInput("");
      } catch {
        toast.error("Failed to submit guess");
      }
      setGuessLoading(false);
    },
    [roomId, uid, guessLoading, isFinishedGuessing]
  );

  const handleGuessTimerExpire = useCallback(() => {
    if (isOwner || isFinishedGuessing) return;
    // Submit as-is if the input is complete and (for 5-letter words) a known
    // valid word. Otherwise truncate to wordLength-1 before padding so the
    // result always contains a '_', bypassing the dictionary check server-side
    // and preventing a rejection loop when the timer re-fires.
    const isComplete = currentInput.length === wordLength;
    const isKnownValid = wordLength === 5 ? isValidGuess(currentInput) : true;
    const padded =
      isComplete && isKnownValid
        ? currentInput.toUpperCase()
        : padGuess(currentInput.slice(0, wordLength - 1), wordLength);
    submitGuess(padded);
  }, [currentInput, submitGuess, isOwner, isFinishedGuessing, wordLength]);

  // Force-complete guessing round if overall deadline passes
  // (handles disconnected players whose clients can't auto-submit)
  useEffect(() => {
    if (phase !== "guessing") return;
    const deadline = currentRound?.guessingDeadline;
    if (!deadline) return;
    const fire = () => advancePhase("guessing");
    const wait = deadline - Date.now();
    if (wait <= 0) {
      fire();
      return;
    }
    const t = setTimeout(fire, wait + 250);
    return () => clearTimeout(t);
  }, [phase, currentRound?.guessingDeadline, advancePhase]);

  const handleGuessSubmit = useCallback(
    (guess: string) => {
      if (wordLength === 5 && !isValidGuess(guess)) {
        setShaking(true);
        setTimeout(() => setShaking(false), 400);
        return;
      }
      submitGuess(guess);
    },
    [submitGuess, wordLength]
  );

  if (!currentRound) return null;

  return (
    <div className="flex min-h-screen">
      {/* Left sidebar: Leaderboard */}
      <aside className="w-48 shrink-0 p-4 border-r border-zinc-800 hidden lg:block">
        <Leaderboard players={playerList} currentUid={uid} />
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col">
        {/* Top bar */}
        <header className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
          <div className="text-sm text-muted-foreground">
            Round{" "}
            <span className="font-bold text-foreground">
              {currentRoundIndex + 1}
            </span>{" "}
            of {totalRounds}
          </div>

          <div className="lg:hidden">
            <Leaderboard players={playerList} currentUid={uid} />
          </div>

          <PointCounter points={myPoints} />
        </header>

        {/* Hint — hidden while ownerRounds are loading (so owners don't briefly
            see their own hint) and hidden for owners during hint/guessing */}
        {currentRound.hint && !ownerRoundsLoading && !(isOwner && (phase === "hint" || phase === "guessing")) && (
          <div className="pt-4 pb-2">
            <HintDisplay
              hint={currentRound.hint}
              animate={phase === "hint"}
            />
          </div>
        )}

        {/* Phase content */}
        <main className="flex-1 flex flex-col items-center justify-center p-4 gap-4">
          {/* HINT PHASE */}
          {phase === "hint" && (
            <div className="text-center space-y-4 animate-fade-in">
              <p className="text-muted-foreground">Get ready...</p>
              <Timer
                endsAt={phaseEndsAt}
                onExpire={() => advancePhase("hint")}
              />
            </div>
          )}

          {/* GUESSING PHASE */}
          {phase === "guessing" && (
            <>
              {ownerRoundsLoading ? (
                <div className="flex justify-center py-8">
                  <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
              ) : isOwner ? (
                <OwnerWaitScreen />
              ) : isFinishedGuessing ? (
                <div className="space-y-4">
                  <TileGrid
                    attempts={myGuesses?.attempts || []}
                    currentInput=""
                    maxGuesses={MAX_GUESSES}
                    shaking={false}
                    wordLength={wordLength}
                  />
                  <p className="text-center text-muted-foreground animate-fade-in">
                    {myGuesses?.solved
                      ? "Nice! Waiting for other players..."
                      : "Out of guesses. Waiting for other players..."}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <TileGrid
                    attempts={myGuesses?.attempts || []}
                    currentInput={currentInput}
                    maxGuesses={MAX_GUESSES}
                    shaking={shaking}
                    wordLength={wordLength}
                  />
                  <div className="flex justify-center">
                    <Timer
                      key={`guess-${myGuesses?.attempts.length || 0}`}
                      endsAt={
                        (myGuesses?.lastAttemptAt ??
                          currentRound.guessingStartedAt ??
                          phaseEndsAt - 15000) + 15000
                      }
                      onExpire={handleGuessTimerExpire}
                      label="Time left"
                    />
                  </div>
                  <GuessInput
                    currentInput={currentInput}
                    onInputChange={setCurrentInput}
                    onSubmit={handleGuessSubmit}
                    disabled={guessLoading}
                    wordLength={wordLength}
                  />
                </div>
              )}
            </>
          )}

          {/* REVEAL PHASE */}
          {phase === "reveal" && (
            <div className="space-y-4 animate-fade-in">
              <TileGrid
                attempts={myGuesses?.attempts || []}
                currentInput=""
                maxGuesses={MAX_GUESSES}
                shaking={false}
                wordLength={wordLength}
                revealAnswer={currentRound.answer}
              />
              <div className="flex justify-center">
                <Timer
                  endsAt={phaseEndsAt}
                  onExpire={() => advancePhase("reveal")}
                />
              </div>
            </div>
          )}

          {/* VOTING PHASE */}
          {phase === "voting" && (
            <div className="w-full max-w-md">
              <VotingOverlay
                players={playerList}
                playerMap={playerMap}
                votes={currentRound.votes || {}}
                uid={uid}
                roomId={roomId}
                phaseEndsAt={phaseEndsAt}
                onTimerExpire={() => advancePhase("voting")}
              />
            </div>
          )}

          {/* RESULT PHASE */}
          {phase === "result" && (
            <div className="w-full max-w-md">
              <ResultOverlay
                round={currentRound}
                playerMap={playerMap}
                isHost={isHost}
                isLastRound={currentRoundIndex >= totalRounds - 1}
                uid={uid}
                roomId={roomId}
              />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
