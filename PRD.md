# Product Requirements Document
## Hobbyist — Real-Time Social Word Deduction Game

### 1. Product Summary

A multiplayer, browser-based word game for small groups (3–10 players). Players submit five-letter words, then take turns guessing each other's words Wordle-style while trying to figure out who submitted each word. Combines word puzzles with social deduction for a quick, casual office game.

**Target audience**: Office coworkers, played monthly via shared link.

---

### 2. Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | Next.js (App Router) + React | UI, routing, API routes for Claude calls |
| Styling | TailwindCSS + shadcn/ui | Component library, theming, animations |
| Realtime + State | Firebase Firestore (Realtime listeners) | Game state sync, room management |
| Auth | Firebase Anonymous Auth | Zero-friction player identity + reconnection |
| AI Hints | Claude API (via Next.js API route) | Generate hints per word at submission time |
| Hosting | Vercel | Frontend + API routes |
| Word Dictionary | Bundled static JSON | Client + server-side validation |

**No traditional backend server or database migrations required.** Firebase Firestore acts as both the database and the realtime sync layer. All game logic runs in Next.js API routes (serverless) or directly via Firestore security rules.

---

### 3. Data Model (Firestore)

```
rooms/{roomId}
├── status: "lobby" | "in_progress" | "finished"
├── hostId: string (Firebase anonymous UID)
├── createdAt: timestamp
├── currentRound: number
├── totalRounds: number
├── players/{playerId}
│   ├── name: string
│   ├── uid: string (Firebase anonymous UID)
│   ├── points: number
│   ├── connected: boolean
│   └── words: [{ value, accepted }]
├── rounds/{roundIndex}
│   ├── wordId: string
│   ├── ownerId: string
│   ├── hint: string
│   ├── phase: "hint" | "guessing" | "reveal" | "voting" | "result"
│   ├── phaseEndsAt: timestamp
│   ├── guesses/{playerId}
│   │   ├── attempts: [{ value, result: [{letter, status}] }]
│   │   └── solved: boolean
│   └── votes/{playerId}
│       └── votedFor: string (playerId)

# Server-only (NOT accessible to clients):
rooms_private/{roomId}
├── wordPool: [{ wordId, value, ownerId, hint, used }]
```

**Notes:**
- `wordPool` is stored in a **separate server-only collection** (`rooms_private`). Clients never read this directly. Round data (word, hint, ownerId) is drip-fed into each `rounds/{roundIndex}` document by the server when a round starts. This prevents players from inspecting Firestore to see upcoming words or owners.
- Firestore security rules must **deny all client reads** on `rooms_private`.
- `totalRounds` is set at game start (word pool size) so clients can display "Round X of Y" without accessing the pool.
- `result` in each guess attempt is an array of `{ letter: "A", status: "correct" | "present" | "absent" }`.
- Timestamps for phase transitions are stored server-side; clients read them and render countdown timers locally.

---

### 4. User Flow

#### 4.1 Landing Page

- Single "Create Game" button.
- On click:
  - Firebase Anonymous Auth silently assigns a persistent UID.
  - Generate a short room ID (6-character alphanumeric).
  - Redirect to `/room/{roomId}`.
  - **Host goes through the same join flow as all other players** — they must enter a display name and submit 3 words before the lobby is fully set up. The room document is created in Firestore with `status: "lobby"` and the host's UID once they complete this step. The host then sees the lobby with the shareable link, player list, and "Start Game" button.

#### 4.2 Room Lobby

**Lobby screen (same view for all players):**
- Shareable room link (click to copy).
- Host indicator — shows who is hosting the game (e.g., "Hosted by: Alex").
- **Player count** displayed above the player list (e.g., "Players: 4 joined").
- Live-updating player list (shows names and who has submitted words).
- "Start Game" button — **visible only to the host**, enabled when 3+ players have joined and submitted words.

**Player join flow:**
1. Open room link → Firebase Anonymous Auth silently assigns a persistent UID.
2. Enter display name:
   - **Required** — cannot be empty or whitespace-only.
   - Max **16 characters**, alphanumeric + spaces only.
   - **Must be unique within the room** — the name field checks against existing players in real-time. If the name is taken, the field highlights red with an inline message (e.g., "Name already taken"). Player must choose a different name before proceeding.
3. Submit 3 five-letter words via 3 separate input fields:
   - Each input field is **hard-limited to exactly 5 characters** — the field does not accept fewer or more than 5 alphabetic characters (enforce via `maxLength` and input filtering, strip non-alpha characters on keystroke).
   - The "Submit" button remains **disabled** until all 3 fields contain exactly 5 characters each.
   - On submit attempt, validate all 3 words:
     - **Exactly 5 letters** (a-z only, case-insensitive) — reject otherwise with inline error.
     - **Exists in dictionary** — reject with "not a valid word" error per field.
     - **No duplicates within own submission** — reject with "you already used this word" error.
   - Server-side validation repeats all checks + cross-player duplicate detection.
   - If any word fails server validation, the submission is rejected and the player corrects inline.
4. On successful submission → player appears in lobby player list.

**Duplicate word handling:**
- At game start, the server scans all submitted words across all players.
- Any word submitted by more than one player is **removed from all players** who submitted it.
- Affected players simply have fewer words in the pool (fewer rounds as the owner).
- No replacement submission — game proceeds with the reduced pool.

#### 4.3 Game Start

When the host clicks "Start Game":
1. Server assembles the word pool (post-dedup).
2. Randomizes the order of words (and by extension, which player is the owner each round).
3. Stores the full pool in `rooms_private/{roomId}` (server-only, clients cannot read).
4. Sets `totalRounds` on the room document.
5. Generates AI hints for the **first 3 words** via Claude API (with quality gate). Shows a brief loading state ("Setting up the game...").
6. Once the first 3 hints are ready, sets `status: "in_progress"` and starts Round 1.
7. **Background hint generation**: Every 3 rounds, the server pre-generates hints for the next 3 words in the background (no loading screen — players keep playing). This continues until all words in the pool have hints. If a round starts and its hint isn't ready yet (unlikely edge case), fall back to the generic hint.

---

### 5. Round Structure

Each round uses one word from the pool. The round progresses through 5 phases in sequence.

#### Phase 1: Hint Reveal (5 seconds)

- An AI-generated hint animates onto the screen (typewriter or fade-in effect).
- **The hint remains visible for the entire round — it never disappears.**
- No player interaction during this 5-second window; guess input is disabled.
- Purpose: give players time to read and think before guessing begins.

#### Phase 2: Guessing (15 seconds per guess, max 5 guesses)

**Board layout:**
- 5×5 tile grid (5 columns for letters, 5 rows for guesses), styled like a Scrabble/Wordle board.
- Each letter occupies its own tile.
- Hint text remains visible above or below the grid.

**For non-owner players:**
- Physical keyboard input only (no on-screen keyboard).
- Type a 5-letter word → tiles fill in with default color.
- **Backspace** removes the last typed letter. The current row is fully editable (type/delete freely) until the guess is locked.
- Press Enter to lock in the guess:
  - Client validates the word exists in the dictionary.
  - If invalid → shake animation, guess not consumed.
  - If valid → tiles flip one-by-one (left to right, staggered animation) revealing colors:
    - **Green**: correct letter, correct position.
    - **Yellow**: correct letter, wrong position.
    - **Gray/default**: letter not in the word.
- Timer (15 seconds) counts down per guess:
  - Visible countdown indicator on screen.
  - If timer hits 0 → **auto-submit whatever is currently typed**, padding any empty tile positions with blank characters to always form a 5-character guess. Examples:
    - 5 letters typed → submitted as-is (validated normally).
    - 3 letters typed (e.g., "HEL") → submitted as "HEL__" (2 blanks padded).
    - 0 letters typed → submitted as "_____" (full blank guess).
  - Blank-padded guesses will almost certainly not match the word and will return gray results for all tiles, but they still consume a guess.
  - Timer resets to 15 seconds after each guess.
- Phase ends when **every** non-owner player has either:
  - Guessed the word correctly, OR
  - Used all 5 guesses.
- No early termination — all players must finish.

**For the word owner:**
- No grid displayed.
- Screen shows a message: *"Your word is in play! Don't give it away — pretend you're guessing too!"*
- Owner waits for the phase to end.

#### Phase 3: Word Reveal (10 seconds)

- The correct word is revealed at the bottom of the board for all players.
- Tiles flip in with animation to reveal the answer.
- **No indication of which players guessed correctly.** This preserves the social deduction element — players shouldn't know who found it easily.
- After 10 seconds, transition to voting.

#### Phase 4: Voting (30 seconds)

- All players (including the word owner) see the same voting screen.
- UI displays a list of all players with a vote button next to each.
- Live poll bars show **totals only** in real-time as votes come in (e.g., "Alex: 3 votes") — individual votes are hidden during this phase.
- Players can **change their vote as many times as they want** during the 30-second window.
- When the timer hits 0, votes are locked.
- The owner participates to blend in — they can strategically vote for the wrong person to deflect suspicion.

#### Phase 5: Result Reveal

- The actual word owner is revealed.
- **Individual votes are now revealed** — shows who voted for whom (e.g., "Jordan voted for Alex, Sam voted for Riley..."). This adds social fun and post-round discussion.
- Final vote distribution is also displayed as a summary.
- Points are awarded:
  - **+1 point** for guessing the word correctly (during Phase 2).
  - **+1 point** for voting for the correct owner (during Phase 4).
- Leaderboard and point counters update in real-time.
- Host sees two buttons:
  - **"Next Round"** — proceeds to the next word in the pool.
  - **"End Game"** — ends the game immediately, winner determined by current points.
- If the word pool is exhausted, only "End Game" is shown.

---

### 6. Scoring and Leaderboard

**Point counter (top-right corner):**
- Shows the current player's total points.
- Updates with animation after each round's result reveal.

**Live leaderboard (left sidebar):**
- Ranked list of all players by points.
- Updates in real-time after each result reveal.
- Shows: rank, player name, total points.
- Highlights the current player's row.
- On mobile: collapsible or accessible via a toggle button to save screen space.

**Game end:**
- When the host clicks "End Game" or the word pool is exhausted:
  - Full-screen results/leaderboard displayed.
  - Shows final rankings, total points per player.
  - **Ties**: If multiple players share the top score, all are listed as winners (shared placement, no tiebreaker). E.g., "Winners: Alex & Jordan — 8 points each."
  - Host can return to the landing page.

---

### 7. AI Hint Generation

**Provider:** Claude API (via Anthropic SDK in a Next.js API route).

**When:** Hints are generated in **batches of 3**, cached in the `wordPool` array in `rooms_private`. The first batch (rounds 1–3) is generated at game start before Round 1 begins. Subsequent batches are generated in the background every 3 rounds, so players never see a loading screen mid-game.

**Hint philosophy:** Hints should be **tangential and atmospheric** — they nudge players in a general direction without defining the word. Think of them as setting a mood or evoking a loosely related scene, not describing the word itself.

**Bad hints (too obvious):**
- "BOOKS" → "Something you would read" (directly defines the word)
- "BANANA" → "A yellow curvy fruit" (physical description is a giveaway)
- "FLAME" → "What a candle produces" (functional definition)

**Good hints (tangential):**
- "BOOKS" → "Dust jackets and quiet afternoons"
- "BANANA" → "A common lunchbox companion"
- "FLAME" → "Campers gather around one at night"

**Prompt structure:**
```
Generate a short, subtle hint for the five-letter word "{WORD}".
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
```

**Fallback:** If the Claude API call fails for a word, use a generic hint like *"Think carefully about this one..."* so the game is never blocked.

**Quality gate:** After generating a hint, a second Claude call validates it:
```
Does this hint make the word "{WORD}" too obvious?
Hint: "{HINT}"
Reply with only "yes" or "no".
```
If "yes", regenerate with an appended instruction: *"The previous hint was too obvious. Be more abstract this time."* Max 2 retries before falling back to the generic hint.

**Visibility:** All players see the hint except the word owner (who sees the "your word is in play" message instead). The hint persists on screen throughout the guessing phase.

---

### 8. Reconnection and Session Handling

- **Firebase Anonymous Auth** assigns a persistent UID per browser. This UID is stored in the browser and survives tab closes and refreshes.
- When a player revisits the room link (`/room/{roomId}`):
  - Firebase re-authenticates with the same UID.
  - If the UID matches a player in the room → restore their game state (current phase, their guesses, etc.).
  - If the UID is unknown → treat as a new visitor. If the game is in progress, show a "game in progress" message (late joins not allowed).
- **Player disconnect detection:**
  - Use Firestore presence via `onDisconnect` or a heartbeat field.
  - Disconnected players during guessing → their remaining guesses count as blank.
  - Disconnected players during voting → no vote cast.
  - They can rejoin at any time by reopening the link.

---

### 9. Edge Cases

| Scenario | Handling |
|---|---|
| All words are duplicates between players | Game cannot start — show message to resubmit |
| Only 1-2 words remain after dedup | Game proceeds with fewer rounds |
| Player disconnects mid-guess | Remaining guesses are blank; they can rejoin |
| Host disconnects | Reassign host to the next player in the list |
| Player tries to join after game starts | Show "game in progress" screen with option to spectate (MVP: just a message) |
| All non-owner players solve on guess 1 | Phase 2 ends immediately, proceed to reveal |
| No one guesses the word | Phase 2 ends after all players exhaust guesses, proceed to reveal as normal |
| Only 2 players in lobby | "Start Game" stays disabled — minimum 3 players required |
| Room expires | Rooms auto-expire 24 hours after creation via Firestore TTL or a scheduled cleanup |

---

### 10. UI Screens and Layout

#### Screen 1: Landing Page
- Clean, centered layout.
- Game title/logo.
- "Create Game" button.

#### Screen 2: Lobby (same view for all players)
- Room link with copy button.
- Host indicator (e.g., "Hosted by: Alex").
- Player count above the list (e.g., "Players: 4 joined").
- Player list (live-updating, shows names and who has submitted words).
- Word submission form (3 inputs, validation feedback).
- "Start Game" button (host only, visible only to host, enabled at 3+ players).

#### Screen 3: Game Board
- **Top-left**: Round indicator (e.g., "Round 3 of 12").
- **Top-center**: Hint text (animated in, persistent).
- **Top-right**: Player's point counter.
- **Left sidebar**: Live leaderboard.
- **Center**: 5×5 tile grid for guessing.
- **Bottom**: Guess timer countdown.
- Phase-specific overlays for reveal, voting, and results.

#### Screen 4: Voting Overlay
- List of all player names with vote buttons.
- Live poll bars (horizontal bar chart style).
- Countdown timer.

#### Screen 5: Result Overlay
- Owner reveal with animation.
- Individual vote breakdown (who voted for whom).
- Vote distribution summary.
- Points awarded this round.
- "Next Round" / "End Game" buttons (host only).

#### Screen 6: Game Over
- Full leaderboard with final standings.
- Winner(s) highlighted — ties show all winners with shared placement.
- "Back to Home" button.

---

### 11. Animations and Visual Polish

| Element | Animation |
|---|---|
| Tile letter entry | Letters pop/scale in as typed |
| Guess submission | Tiles flip left-to-right (staggered 100ms delay per tile), revealing colors on the back face |
| Word reveal | Same flip animation for the answer row |
| Hint text | Typewriter or fade-in effect during the 5s buffer |
| Vote bars | Smooth width transitions as votes update |
| Owner reveal | Card flip or spotlight animation |
| Leaderboard changes | Smooth position transitions when rankings shift |
| Phase transitions | Fade or slide transitions between phases |
| Invalid guess | Horizontal shake on the current row |
| Timer running low | Pulse/color change in the last 3 seconds |

---

### 12. Word Dictionary

- Use a bundled JSON file containing valid 5-letter English words.
- Source: Standard Wordle word list (~2,300 answer words + ~10,000 valid guess words).
- **Answer words** (the ones players can submit) are the curated ~2,300 list — common, recognizable words.
- **Guess words** (the full ~12,000 list) are accepted as valid guesses during gameplay.
- Loaded client-side for instant validation; also validated server-side via Firestore security rules or API route.

---

### 13. Security and Validation

- All word submissions validated server-side (length, dictionary, duplicates).
- **Word pool protection**: The `rooms_private` collection is **completely locked from client reads/writes** via Firestore security rules. All word pool operations (round start, hint retrieval) go through Next.js API routes that read from `rooms_private` and write only the current round's data to the client-readable `rounds` subcollection. This prevents players from inspecting upcoming words or owners.
- Firestore security rules enforce:
  - `rooms_private/{roomId}` → **deny all client access** (read/write).
  - Players can only write to their own player document.
  - Guesses can only be submitted during the guessing phase.
  - Votes can only be submitted during the voting phase.
- Display name uniqueness enforced server-side per room.
- Rate limiting on the Claude API route to prevent abuse.
- Room IDs are short but random enough to prevent guessing (6 alphanumeric chars = ~2 billion combinations).

---

### 14. MVP Scope

**Must have:**
- Room creation with shareable link
- Player join with name + word submission
- Duplicate word detection and removal
- AI hint generation (Claude API)
- Wordle-style guessing with tile flip animations
- Per-guess countdown timer
- Word reveal
- Voting with live polls
- Result reveal with points
- Live leaderboard
- Host controls (start, next round, end game)
- Reconnection via room link
- Mobile-responsive layout

**Not in MVP:**
- Sound effects
- Player accounts / login
- Game history / stats across sessions
- Spectator mode
- Configurable timer durations
- On-screen keyboard
- Chat functionality

---

### 15. Deployment

| Service | Plan | Purpose |
|---|---|---|
| Vercel | Free / Hobby | Next.js frontend + API routes |
| Firebase | Spark (free) | Firestore, Anonymous Auth |
| Claude API | Pay-per-use | Hint generation (~30 calls per game max) |

**Environment variables needed:**
- `NEXT_PUBLIC_FIREBASE_*` — Firebase config (public)
- `ANTHROPIC_API_KEY` — Claude API key (server-side only)
