# ComeYA

A ground-up rewrite of ComeYA — a Spanish-language (Argentina) app for deciding what to
cook — built from [`REMAKE_SPEC.md`](./REMAKE_SPEC.md), the functional source of truth,
under the constraints in [`CLAUDE.md`](./CLAUDE.md). The original app's functionality is
fully preserved; its visual design and information architecture were not.

## Stack

Expo Router (iOS/Android/Web) + TypeScript strict mode. Styling is plain React Native
`StyleSheet` against a shared token module (`src/lib/theme/`) rather than NativeWind —
see the implementation plan for the rationale. No global store: React Context for auth,
per-screen state everywhere else, and two small local-persistence modules for the
session and cook history.

## Getting started

```bash
npm install
cp .env.example .env   # fill in the two vars below
npm start 
```

- `EXPO_PUBLIC_API_URL` — base URL of the comeBACK backend. Unset falls back to
  `http://localhost:8787` (`http://10.0.2.2:8787` on the Android emulator). Google
  Sign-In and recipe import will show a clear connection error if nothing is running
  there — that's expected without a backend attached.
- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` — required for Google Sign-In to work on either
  platform.

`npm run typecheck` and `npm run lint` should both stay clean.

## What's real vs. intentionally mocked

Per the functional spec and explicit product decisions made for this rewrite:

**Real (client-side, no backend needed):**
- Home's complexity/time/ingredient filters actually narrow the recommendation pool
  (`src/lib/recipes/recommend.ts`), falling back to the full catalog if a combination
  matches nothing.
- "Marcar como cocinado" persists a cook event (`src/lib/storage/cook-history.ts`) that
  Home's "Tus últimas comidas" reads back.
- Premium's "Suscribirme" actually flips `user.plan` to `'premium'`, persisted through
  the same session store used by auth.

**Intentionally still mocked/non-persistent** (do not "fix" these without a product
decision — see `REMAKE_SPEC.md` §13):
- Chat's replies are always the same canned recipe after a fixed delay, regardless of
  input.
- Chat's save/unsave toggle and Profile's equipment list are local component state only
  — they reset on every app launch.
- The AI-imported recipe cache (`src/lib/recipes/imported-cache.ts`) is in-memory only;
  an imported recipe becomes unreachable after a reload once its detail page is left.

## Real backend integrations

Three endpoints, all resolved through the one function in `src/lib/api/client.ts`:
`POST /auth/google`, `POST /recipes/import`, `GET /auth/me`. Everything else in the app
is local mock data (`src/lib/recipes/mock-catalog.ts`, `src/lib/chat/mock-replies.ts`).
