import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

const FALLBACK_HINT = "Think carefully about this one...";

const HINT_PROMPT = `Generate a short, subtle hint for the five-letter word "{WORD}".
This is for a social word-guessing game. The hint should make the word
*possible* to guess but NOT easy. Follow these rules strictly:

- One sentence, under 12 words.
- Do NOT define, describe, or give the function/purpose of the word.
- Do NOT use direct synonyms, rhymes, or the word itself.
- Do NOT describe physical properties (color, shape, size, texture).
- Instead, hint at a MOOD, SCENE, CONTEXT, or LOOSE ASSOCIATION.
- The hint should make a player think "oh, that could be a few things"
  — not "it's obviously X".
- Be neutral in tone — avoid style cues that reveal the word category.

Reply with ONLY the hint text, nothing else.`;

const VALIDATE_PROMPT = `Does this hint make the word "{WORD}" too obvious? A hint is too obvious if it directly defines the word, describes its physical properties, gives its function, or uses a close synonym.
Hint: "{HINT}"
Reply with only "yes" or "no".`;

async function callClaude(word: string, moreAbstract: boolean): Promise<string> {
  let prompt = HINT_PROMPT.replace("{WORD}", word);
  if (moreAbstract) {
    prompt += "\n\nThe previous hint was too obvious. Be more abstract and tangential this time.";
  }

  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 100,
    messages: [{ role: "user", content: prompt }],
  });

  const text = response.content[0];
  if (text.type === "text") {
    return text.text.trim().replace(/^["']|["']$/g, "");
  }
  throw new Error("Unexpected response format");
}

async function validateHint(word: string, hint: string): Promise<boolean> {
  const prompt = VALIDATE_PROMPT.replace("{WORD}", word).replace("{HINT}", hint);

  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 10,
    messages: [{ role: "user", content: prompt }],
  });

  const text = response.content[0];
  if (text.type === "text") {
    return text.text.trim().toLowerCase() === "yes";
  }
  return false;
}

export async function generateHint(word: string): Promise<string> {
  const MAX_RETRIES = 2;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const hint = await callClaude(word, attempt > 0);
      const tooObvious = await validateHint(word, hint);
      if (!tooObvious) return hint;
    } catch (error) {
      console.error(`Hint generation attempt ${attempt} failed for "${word}":`, error);
    }
  }

  return FALLBACK_HINT;
}

export async function generateHintBatch(words: string[]): Promise<string[]> {
  return Promise.all(words.map(generateHint));
}
