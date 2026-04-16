import type { TileResult, PlayerGuesses } from "@/types/game";

export function evaluateGuess(guess: string, answer: string): TileResult[] {
  const g = guess.toLowerCase().split("");
  const a = answer.toLowerCase().split("");
  const result: TileResult[] = g.map((letter) => ({
    letter: letter.toUpperCase(),
    status: "absent" as const,
  }));

  const answerUsed = new Array(5).fill(false);
  const guessUsed = new Array(5).fill(false);

  // First pass: exact matches (green)
  for (let i = 0; i < 5; i++) {
    if (g[i] === a[i]) {
      result[i].status = "correct";
      answerUsed[i] = true;
      guessUsed[i] = true;
    }
  }

  // Second pass: present but wrong position (yellow)
  for (let i = 0; i < 5; i++) {
    if (guessUsed[i]) continue;
    for (let j = 0; j < 5; j++) {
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
