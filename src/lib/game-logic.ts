import type { TileResult, PlayerGuesses } from "@/types/game";

export const MAX_GUESSES = 7;

export function evaluateGuess(guess: string, answer: string): TileResult[] {
  const g = guess.toLowerCase().split("");
  const a = answer.toLowerCase().split("");
  const n = answer.length;
  const result: TileResult[] = g.map((letter) => ({
    letter: letter.toUpperCase(),
    status: "absent" as const,
  }));

  const answerUsed = new Array(n).fill(false);
  const guessUsed = new Array(n).fill(false);

  for (let i = 0; i < n; i++) {
    if (g[i] === a[i]) {
      result[i].status = "correct";
      answerUsed[i] = true;
      guessUsed[i] = true;
    }
  }

  for (let i = 0; i < n; i++) {
    if (guessUsed[i]) continue;
    for (let j = 0; j < n; j++) {
      if (answerUsed[j]) continue;
      if (g[i] === a[j]) {
        result[i].status = "present";
        answerUsed[j] = true;
        break;
      }
    }
  }

  return result;
}

export function isRoundComplete(
  guesses: Record<string, PlayerGuesses>,
  nonOwnerPlayerIds: string[]
): boolean {
  return nonOwnerPlayerIds.every((pid) => {
    const pg = guesses[pid];
    return pg?.finished === true;
  });
}

export function computeVotePoints(
  votes: Record<string, string>,
  ownerId: string
): Record<string, number> {
  const points: Record<string, number> = {};
  for (const [voterId, votedFor] of Object.entries(votes)) {
    if (votedFor === ownerId && voterId !== ownerId) {
      points[voterId] = (points[voterId] || 0) + 1;
    }
  }
  return points;
}
