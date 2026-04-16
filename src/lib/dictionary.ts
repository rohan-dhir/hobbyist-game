import answerWords from "@/data/answer-words.json";
import validGuesses from "@/data/valid-guesses.json";

const answerSet = new Set<string>(answerWords as string[]);
const guessSet = new Set<string>(validGuesses as string[]);

export function isValidAnswer(word: string): boolean {
  return answerSet.has(word.toLowerCase());
}

export function isValidGuess(word: string): boolean {
  const lower = word.toLowerCase();
  return guessSet.has(lower) || answerSet.has(lower);
}

export function getAnswerWords(): string[] {
  return answerWords as string[];
}
