# Hobbyist

A real-time multiplayer word game for small groups. Akin to Wordle — guess words, then vote on who submitted them.

Built for office teams to play together via a shared link without user accounts or setup.

---

## How to play

1. One player clicks **Create Game** and shares the room link, this player will act as the host
2. Everyone joins, enters a display name, and submits up to 3 secret words up to related to them in some way, up to 15 characters each
3. The host clicks **Start Game**
4. Each round, one player's word is in play:
   - Everyone else gets an AI-generated hint and tries to guess the word Wordle-style
   - Each guess has a 15-second timer — use it or lose it
   - After guessing, everyone votes on who they think submitted the word
5. Points are awarded for guessing the word correctly (+1) and for identifying the correct owner (+1)
6. After all words have been played, the player with the most points wins. The game can also be concluded by the host at after any round

**3–10 players. A full game takes around 20–30 minutes.**

---

## Tech stack

- **Next.js 14** (App Router) — frontend and API routes
- **Firebase Firestore** — real-time game state sync
- **Firebase Anonymous Auth** — zero-friction player identity, no login required
- **Claude API** — generates a subtle hint for each word
- **Vercel** — hosting

---

## Running locally

### Prerequisites

- Node.js 18+
- A Firebase project with Firestore and Anonymous Auth enabled
- An Anthropic API key

### Setup

```bash
git clone <repo-url>
cd hobbyist-game
npm install
```

Copy the example env file and fill in your credentials:

```bash
cp .env.local.example .env.local
```

Required environment variables:

```
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=

FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=

ANTHROPIC_API_KEY=
```

The `NEXT_PUBLIC_FIREBASE_*` values come from your Firebase project settings. The `FIREBASE_*` server values come from a service account key (Firebase Console → Project Settings → Service Accounts → Generate new private key).

### Firebase setup

In the Firebase Console:
1. **Authentication** → Sign-in method → enable **Anonymous**
2. **Firestore** → Create database (production mode), then deploy the security rules:

```bash
firebase deploy --only firestore:rules
```

Or paste the contents of `firestore.rules` into the Firestore rules editor manually.

### Start the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). To test with multiple players, run with `npm run dev -- -H 0.0.0.0` and connect other devices on your local network using your machine's LAN IP.

---

## Game rules in brief

- Minimum 3 players to start
- Each player submits up to 3 words at the start (max 15 characters)
- Duplicate words across players are removed before the game begins
- The word owner sits out of guessing but participates in voting
- Players can change their vote any time before the timer runs out
- Rooms expire automatically after 24 hours
