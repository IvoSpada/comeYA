# REMAKE_SPEC.md

Functional source of truth for a from-scratch rewrite of ComeYA. This document describes **what the app does and how a user accomplishes things** — not how it currently looks. Visual design is explicitly out of scope for this document; a new UI/UX may be built freely on top of the behavior described here.

Everything below was reverse-engineered directly from the current codebase (no assumptions carried over from older docs — `estructura_proyecto.md` is a stale generated snapshot and was not used as a source).

---

## 1. What this application is

ComeYA is a mobile-first (Expo/React Native, also builds for web) app, in Spanish (Argentina, "che" register), for **deciding what to cook**. The design intent baked into the current codebase: a user should be able to open the app, get a recipe suggestion, and decide in about a minute — not browse for half an hour. Any ambiguity in the rewrite should be resolved in favor of speed and low friction, consistent with that intent.

Three product surfaces exist: **discover** a recipe (Home, via a "recommend me something" action), **browse/search** a catalog (Recetas tab, with search + filters, plus AI import from a social video URL), and **chat** with an assistant that turns a described dish into a structured recipe (Chat tab, currently mocked).

## 2. Tech stack (context for the rewrite, not a constraint)

- **Expo Router** (file-based routing, typed routes enabled) on Expo SDK 57 / React Native 0.86 / React 19.
- **NativeWind v4** (Tailwind classes via `className`) + inline `style` for raw theme values. `tailwind.config.js` duplicates the color palette from `constants/theme.ts` — the two must be kept in sync in the current app (a rewrite may pick a single system instead).
- **react-native-reanimated v4** + **react-native-worklets** are installed (New Architecture is on: `newArchEnabled: true` in `app.json`). At the time of the last redesign pass they're used for press-scale feedback, list-entrance animation, and a toast fade — not used anywhere else.
- **react-native-safe-area-context**, **@expo/vector-icons** (Ionicons), **expo-secure-store**, **@react-native-async-storage/async-storage** (currently unused — see §5), **@react-native-google-signin/google-signin**.
- No test runner, no state-management library (no Redux/Zustand/Jotai/React Query) — all state is local `useState` or React Context.
- Backend: a **separate repository** ("comeBACK", a Cloudflare Worker) not included in this checkout. Its contract is only knowable from how the client calls it (documented in §8). Default URL `http://localhost:8787` (`http://10.0.2.2:8787` on Android emulator), overridable via `EXPO_PUBLIC_API_URL` / `EXPO_PUBLIC_BACKEND_URL`.
- `.env.example` is stale — its header comment claims "nothing is wired yet," but the code documented in §8 already makes real network calls to the backend for two flows.

## 3. Route map

```
/                          → resolves via auth gate (see §4) to /(auth) or /(tabs)
/(auth)                    → login screen (no back target; it's the root when unauthenticated)
/(tabs)                    → bottom tab navigator, 4 tabs, all shown once authenticated
  /(tabs)/index            → "Home" tab — recommendation flow
  /(tabs)/recipes          → "Recetas" tab — catalog search/filter + AI import
  /(tabs)/chat             → "Chat" tab — conversational recipe assistant
  /(tabs)/profile          → "Perfil" tab — account, equipment, logout, premium upsell
/recipe/[id]               → recipe detail, pushed from Home/Recetas/Chat (not a tab; no bottom nav visible)
/premium                   → subscription upsell, pushed from Profile (not a tab)
```

Route file → URL mapping is standard Expo Router: `app/(tabs)/index.tsx` is the tab's default screen, `app/(auth)/index.tsx` is `/(auth)`'s default, `app/recipe/[id].tsx` is a dynamic segment.

Tab bar order is fixed: **Home → Recetas → Chat → Perfil**. Icons (Ionicons, filled when focused / outline when not): `home`, `book`, `chatbubble-ellipses`, `person`.

### Navigation rules that must survive a rewrite
- `/recipe/[id]` and `/premium` are the only two screens reachable outside the tab navigator. Both currently render their own in-content back control (a floating circular icon over the recipe hero image; a header row with a back arrow on Premium) because the root `Stack` has `headerShown: false` globally — there is no native back chrome anywhere in the app. **Any push screen needs its own explicit way back**, or the user is stuck except for the OS back gesture.
- Screen transitions rely on the native stack's default animation (no custom transition code). Tab switches have no transition (standard tab behavior).
- Deep-link-style navigation used in code: `router.push('/recipe/' + id)`, `router.push('/premium')`, `router.push('/(tabs)/recipes')` (used by Chat's camera/import shortcut button to jump to the Recetas tab), `router.back()`, `router.replace('/(auth)')` / `router.replace('/(tabs)')` (auth gate only).

## 4. Authentication & session

**Provider:** Google Sign-In only. No email/password, no other OAuth provider, no guest mode.

### Flow
1. User taps "Continuar con Google" on `/(auth)`.
   - **Native (iOS/Android):** `@react-native-google-signin/google-signin`. `GoogleSignin.configure({ webClientId: EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, scopes: ['profile','email'] })` runs once at module load (non-web only). On press: `GoogleSignin.hasPlayServices()` → `GoogleSignin.signIn()` → extract `response.data.idToken`.
   - **Web:** no native module. Google's GIS script (`https://accounts.google.com/gsi/client`) is injected once, `google.accounts.id.initialize` + `renderButton` render a real Google button into a `<div>` ref. The GIS callback receives a credential JWT and hands it to a global `window.__handleGoogleWebCallback`, installed by the auth context (bridges the callback-based GIS API into the app's async flow).
2. The obtained Google ID token is POSTed to the backend: `POST {API_URL}/auth/google` with `{ idToken }`. Expected response: `{ ok: true, token: <app JWT/session token>, user: <raw user row> }`. Non-`ok` or non-2xx → error surfaced via `Alert.alert('No pudimos iniciar sesión', ...)` (native path) or silently logged (web path — no user-facing alert on the web callback's catch, only `console.error`; **this is an inconsistency to fix or intentionally preserve** in the rewrite).
3. The raw user row is normalized (`normalizeUser`, see §6) and the session is persisted (`storeSession`) then pushed into React state via `setAuthData`.
4. Root layout's effect watches `token`/`isLoading` and redirects: no token + not in `(auth)` → `/(auth)`; has token + in `(auth)` → `/(tabs)`.

### Session persistence
- **Single source of truth**: `lib/auth.ts` exports `storeSession(token, user)`, `clearSession()`, `getStoredToken()`, `getStoredUser()`. Storage is **SecureStore** on native, **`localStorage`** on web, under fixed keys `app_token` / `app_user` (JSON-serialized `User`).
- `lib/auth-context.tsx` (`AuthProvider`/`useAuth`) must always go through those same functions — a past bug had the context write to AsyncStorage independently while `lib/auth.ts` read from SecureStore, so login "succeeded" but other code (the recipe-import fetch, which reads the token directly via `getStoredToken()`) couldn't find it. **A rewrite must keep exactly one persistence path** that every consumer of the token/user shares.
- On app boot, `AuthProvider` loads `getStoredToken()`/`getStoredUser()` once; while that's in flight `isLoading` is `true` and the root layout shows a full-screen spinner instead of any route content.
- `fetchCurrentUser(token)` (calls `GET {API_URL}/auth/me`) exists in `lib/auth.ts` but **is not called from anywhere in the app** — session refresh/re-validation is not currently wired up, only the initial cached user is trusted for the whole session.

### Logout
`useAuth().logout()` clears in-memory `user`/`token` and calls `clearSession()`. Profile's "Cerrar sesión" button (destructive/`danger` styled) is the only entry point. `lib/auth.ts`'s standalone `logout()` helper additionally calls `GoogleSignin.signOut()` on native — **note this is a second, slightly different logout function that the Profile screen does not currently call** (Profile calls the context's `logout`, which does not sign out of Google natively). Decide during rewrite whether native Google sign-out should happen on every logout.

### Authorization / roles
There is no role-based access control. `User.plan` is `'free' | 'premium'`, but **no screen or action currently checks `plan` to gate a feature** — it only changes a badge's label/color on Profile and whether the upsell banner renders. Premium "subscribing" (see §7.7) does not actually change `user.plan` anywhere (no state update after the simulated purchase) — this is a functional gap in the current app worth deciding on explicitly for the rewrite (fix vs. keep as a known stub).

### User model → app type mapping
Backend rows are snake_case Postgres columns; `normalizeUser(raw)` is the **only** place that adapts them, and must remain the only place (don't add ad-hoc mapping elsewhere):
```
id          ← String(raw.id)
email       ← raw.email
name        ← raw.name, else raw.email's local-part, else 'Usuario'
avatarUrl   ← raw.avatarUrl ?? raw.avatar_url ?? raw.picture ?? null
plan        ← raw.plan ?? 'free'
createdAt   ← raw.createdAt ?? raw.created_at ?? now() [ISO]
```

## 5. State management

No global store. Three tiers:
1. **React Context** — `AuthProvider` (`user`, `token`, `isLoading`, `logout`, `setAuthData`) is the only cross-screen shared state.
2. **Per-screen `useState`** — all filters, form inputs, modal visibility, loading flags. Nothing is lifted higher than the screen that owns it (e.g. Home's complexity/time/ingredient filters do not affect Recetas, and vice versa — they are two independent filter sets despite sharing the same visual chip component).
3. **A module-level in-memory `Map`** (`lib/importedRecipes.ts`) bridging the AI-import flow to the recipe-detail screen (see §9.3). Not persisted — lost on reload/app restart.

`@react-native-async-storage/async-storage` is a declared dependency but, after the auth unification fix described in §4, is **not used anywhere in current code** — don't assume it's the storage layer.

## 6. Data models

```ts
type RecipeComplexity = 'simple' | 'medio' | 'complejo'; // perceived difficulty, not a technical chef metric
type RecipeSource = 'catalog' | 'user'; // 'catalog' = ComeYA's curated set; 'user' = loaded by a user (mock seed data flagged this way, or anything that came through the AI import pipeline)

interface RecipeMacros {
  calories: number; // kcal, for the WHOLE recipe, not per serving
  protein: number;  // grams, whole recipe
  carbs: number;    // grams, whole recipe
  fat: number;      // grams, whole recipe
}

interface RecipeIngredient {
  name: string;
  quantity: number;
  unit: string;          // free text: 'g', 'ml', 'unidad', 'cda', etc. — not an enum
  amountLabel?: string;  // pre-formatted display string (e.g. "200g", "a gusto"); when present, UI shows this INSTEAD of quantity+unit. Used by AI-imported recipes, whose extractor returns one free-text amount instead of separated quantity/unit.
}

interface Recipe {
  id: string;
  title: string;
  imageUrl: string | null;   // null when AI-imported (backend doesn't generate/attach an image)
  complexity: RecipeComplexity;
  timeMinutes: number;
  tools: string[];           // e.g. ['horno'], can be empty
  tags: string[];            // free-text categorization, e.g. ['pollo','horno','invierno'] — drives the Home "algo parecido/diferente" logic (see §7.1)
  macros?: RecipeMacros;     // absent for AI-imported recipes (backend doesn't compute macros yet)
  source: RecipeSource;
  ingredients: RecipeIngredient[];
  steps: string[];           // ordered, plain text, one per array element
}

type UserPlan = 'free' | 'premium';

interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  plan: UserPlan;
  createdAt: string; // ISO 8601
}

interface MockMealHistoryItem { // Home's "últimas comidas" carousel — NOT linked to Recipe by id, purely display strings
  id: string;
  recipeTitle: string;
  date: string; // pre-formatted, e.g. 'Ayer', 'Lun 12'
}
```

**Two recipe data sources must both resolve by id**, and any rewrite must preserve this dual-lookup:
1. `MOCK_RECIPES` (`lib/mockData.ts`) — 10 hardcoded recipes, the static catalog shown in Recetas' grid and eligible for Home's random recommendation.
2. Recipes returned by the AI import endpoint, adapted and cached in-memory (§9.3) — never appear in `MOCK_RECIPES`, only reachable by direct id lookup right after import.

`recipe/[id]` resolves with: `MOCK_RECIPES.find(r => r.id === id) ?? getCachedImportedRecipe(id)`. If neither has it → not-found state (§7.6).

## 7. Screens

### 7.1 Home (`/(tabs)/index`)

**Purpose:** the primary "what do I eat" decision flow.

**Data on screen load:** none fetched — everything is local mock data (`MOCK_RECIPES`, `MOCK_COMMON_INGREDIENTS`, `MOCK_MEAL_HISTORY`) plus the current `user` from auth context (used only for the first-name greeting; falls back to `'che'` if the user has no name).

**Elements & behavior, top to bottom:**
1. **Greeting** — text varies by local time of day: `< 6h` → "Buenas", `6–11h` → "Buen día", `12–19h` → "Buenas tardes", `≥ 20h` → "Buenas noches", followed by the user's first name.
2. **Preference chips (decorative today):**
   - Complexity: Simple / Medio / Complejo — single-select, tap again to deselect (`selectedComplexity: RecipeComplexity | null`).
   - Time available: 15 min / 30 min / 60 min+ — same single-select-toggle pattern (`selectedTime`).
   - "Más filtros" row opens a modal (§7.1a) to multi-select common ingredients (`selectedIngredients: string[]`); the row shows a live count `(N ingredientes)` when non-empty.
   - **Important current behavior:** none of these three filters are actually applied to the recommendation. `handleRequestRecommendation` always calls `pickRandomRecipe()` (uniform random over all 10 mock recipes), ignoring `selectedComplexity`/`selectedTime`/`selectedIngredients` entirely. This is explicitly a stub for a future real recommendation call — a rewrite should decide whether to keep this decorative-only behavior or wire the filters in for real.
3. **Primary CTA "Recomendame algo"** — on press: sets a loading state for a fixed 1400 ms (`RECOMMENDATION_DELAY_MS`, simulating a call to a not-yet-built AI endpoint), clears any previous recommendation, then sets a new one from `pickRandomRecipe()`. Button shows a spinner and re-labels to "Pensando qué te conviene…" while loading.
4. **Result area**, three mutually exclusive states:
   - **Loading:** a rotating-message panel (3 messages, ~2.2 s each) instead of nothing — communicates the app is working.
   - **Has a recommendation:** shows the recommended recipe as a featured card (tap → recipe detail), a full-width "Ver receta completa" button (same destination), then **4 secondary refine actions**, each recomputing `recommendedRecipe` **instantly** (no loading delay — these operate on the recipe already on screen, not a new server call):
     - **"Algo parecido"** — another recipe sharing ≥1 tag with the current one; if none qualify, falls back to any other recipe (never re-shows the same one, and never no-ops).
     - **"Algo diferente"** — another recipe sharing **zero** tags with the current one; same fallback rule.
     - **"Más simple"** — a recipe one complexity step down (`complejo→medio→simple`; already-simple stays simple); prefers a different recipe at that complexity, falls back to any other recipe if none exists.
     - **"Más elaborado"** — mirror of the above, one step up.
     - All four are always visible once any recommendation exists (not just the first time) and always act on whatever is currently displayed, so they can be chained (parecido → diferente → más simple → …).
   - **Nothing requested yet:** an empty-state prompt telling the user to pick filters and tap the button above.
5. **"Tus últimas comidas"** — a horizontal-scroll list of `MOCK_MEAL_HISTORY` (title + pre-formatted date string). Purely decorative/static; **not connected** to any real cooking history (marking a recipe "cocinado" on the detail screen does not add to this list — see §7.6).

**7.1a Ingredients filter modal** (`components/IngredientsFilterModal.tsx`, used only from Home): full-width bottom sheet, checklist of `MOCK_COMMON_INGREDIENTS` (12 fixed strings), multi-select checkboxes, tap outside or the "Listo (N)" button to close. Selection state lives in the Home screen (lifted up), the modal is presentation-only.

### 7.2 Recetas (`/(tabs)/recipes`)

**Purpose:** search/browse the full recipe catalog, and add new recipes via AI video import.

**Data:** `MOCK_RECIPES` only (imported recipes never appear in this list — they only exist by direct id after import redirects straight to the detail page).

**Elements & behavior:**
1. **Search box** — free-text, case-insensitive substring match against `recipe.title`. Clear (×) button appears once non-empty.
2. **Filter chips** — Complexity (Simple/Medio/Complejo) and Time (Hasta 15 min / Hasta 30 min / 60 min+), same single-select-toggle pattern as Home, but **these ones are live and actually filter the grid** (contrast with Home's decorative ones — same `FilterChip` component, different consumer semantics). Time-filter semantics: `'15'` → `timeMinutes <= 15`; `'30'` → `timeMinutes <= 30`; `'60plus'` → `timeMinutes >= 60`. (Note: "Hasta 30 min" also matches everything "Hasta 15 min" matches — the bands overlap, they are not mutually exclusive ranges.)
3. **Result count + "Limpiar filtros"** — live count of matches; the clear-all link appears only when search text or either chip filter is active, and resets all three at once.
4. **Two-column recipe grid** (`FlatList`, `numColumns=2`) of matching recipes; tap → recipe detail. Empty state ("No encontramos recetas…") when the filters produce zero matches.
5. **"Agregar receta desde video"** — a fixed CTA pinned above the tab bar; opens the import modal. This is the **single entry point** to AI recipe extraction in the whole app (a previous, disconnected duplicate of this flow that used to live in the Chat tab was removed — Chat's camera-shortcut button now just navigates here).
6. **Import modal** (bottom sheet):
   - Text input for a raw URL ("Pegá el enlace de Instagram o TikTok…"), autocapitalize off, autocorrect off.
   - "Extraer receta" button → validates the field is non-empty (`Alert.alert('Atención', 'Ingresá un enlace válido')` if not) → calls the import API (§8.2).
   - While in flight: the input/button are replaced by a rotating-message loading panel (4 messages, ~2.2 s each: downloading → analyzing with AI → still working → almost done) — the real pipeline (download the video → upload to Gemini → wait for processing → parse the result) genuinely takes several seconds.
   - On success: the returned recipe is cached in-memory (§9.3), modal closes, input clears, and the user is navigated straight to `/recipe/<new id>`.
   - On failure: `Alert.alert('Error al importar', <message from the API or from the fetch itself>)`, modal stays open, user can retry.
   - Closing (× button, or tapping the dimmed backdrop) is **disabled while the import is loading**, so a request in flight can't be silently abandoned/orphaned from the user's perspective.
   - Requires an auth token to even attempt the request — if none is stored, the import function throws before calling the network (`'Debés iniciar sesión para guardar recetas'`) — practically unreachable in normal use since this tab is behind the auth gate, but the check exists.

### 7.3 Chat (`/(tabs)/chat`)

**Purpose:** describe a dish/ingredients in free text and get back a structured recipe. **Entirely mocked today** — no LLM is called.

**Behavior:**
- Starts with one canned assistant message inviting the user to type what they cooked or what ingredients they have.
- User types free text, taps send (also submittable via the keyboard's send/return key) — message is appended immediately, input clears, a "Escribiendo receta..." typing indicator with spinner appears.
- After a fixed 1500 ms, **regardless of what the user typed**, the assistant "replies" with a fixed message and attaches `MOCK_RECIPES[0]` (always the same recipe, "Milanesas al horno con puré") as a rendered recipe card inside the chat bubble.
- Each assistant message carrying a recipe has a "Guardar receta" / "Guardada" toggle button (bookmark icon ↔ checkmark) — **this is local component state only** (`savedRecipeIds: string[]`), not persisted anywhere, not connected to any other screen (there is no "saved recipes" list feature elsewhere in the app to view these). Toggling it back off is possible (tap again).
- Tapping the attached recipe card navigates to its detail page.
- A round icon button next to the text input (film icon) does not attach a photo/video — it navigates straight to the Recetas tab, since that's the app's one real AI-import entry point (see §7.2).
- Send button is disabled (and visually muted) whenever the input is empty or a reply is already in flight.

### 7.4 Perfil (`/(tabs)/profile`)

**Purpose:** account info, kitchen equipment list, premium upsell entry, logout.

**Elements & behavior:**
1. **User header card** — avatar (`user.avatarUrl`, falling back to a fixed placeholder photo URL if absent), name, email, and a plan pill ("Plan Free" / "Plan Premium", different colors).
2. **Premium upsell banner** — rendered only when `user.plan !== 'premium'`; tapping it pushes `/premium`. Not rendered at all for premium users (there's no "manage subscription" affordance for them anywhere).
3. **"Preferencias de cocina" / equipment list** — starts pre-populated with 5 hardcoded items (Olla a presión, Horno, Air fryer, Licuadora, Sartén antiadherente). Each is a chip; tapping a chip **removes** it (icon + affordance implies "remove", there's no separate edit mode). A text field + "Agregar" button appends a new item — validation: trimmed non-empty AND not already present (case-sensitive exact-string dedupe); submittable via the field's return key too. **This entire list is local `useState` only — not persisted**, resets to the 5 defaults on every app reload, and is not sent anywhere or used by any other feature (e.g. it does not currently filter recipe recommendations by available equipment, despite conceptually overlapping with each recipe's `tools` field).
4. **"Cerrar sesión"** — destructive-styled button, calls the auth context's `logout()` (see §4 for exactly what that does and does not do).

### 7.5 Premium (`/premium`, pushed, not a tab)

**Purpose:** subscription upsell/checkout — **entirely simulated**, no payment provider integrated.

**Elements & behavior:**
- Back button (top-left, in an inline header row — this screen already has its own back affordance, unlike the recipe detail screen before its recent fix).
- Static benefits list (7 hardcoded bullet items — unlimited AI, weekly meal planning, auto shopping list, extended history, priority reel ingestion, pantry photo recognition, multi-profile/family).
- Price card: fixed display "$3.999 / mes", "Sin permanencia mínima."
- "Suscribirme" button: sets a loading spinner for a fixed 1200 ms, then shows `Alert.alert('¡Suscripción simulada!', 'Tu cuenta ha sido actualizada a Premium.', [{ text:'Entendido', onPress: () => router.back() }])`. **No backend call is made, and `user.plan` is never actually updated** — the alert claims the account was upgraded but nothing in state or storage reflects that. This is a known functional gap to explicitly decide on (implement for real, or keep as an intentional stub) when rewriting.

### 7.6 Recipe detail (`/recipe/[id]`, pushed, not a tab)

**Purpose:** the full recipe — everything needed to actually cook it.

**Resolution & not-found:** see §6 dual-lookup. If no recipe matches the id (broken link, stale id, or an imported recipe's in-memory cache already lost to an app restart), shows a dedicated not-found state (icon, explanatory copy, a "Volver" button calling `router.back()`) instead of crashing or rendering blank.

**Elements & behavior, top to bottom:**
1. **Hero** — recipe image if present; if `imageUrl` is null (always true for AI-imported recipes today), a warm placeholder panel with a "video" icon and "Importada desde un video" caption, instead of a broken `<Image>`. A floating circular back button sits over the hero at all times (fixed relative to the screen, not the scroll position) — **this is the only way back on this screen**, since the app's root stack never shows a native header.
2. **Title + quick-glance chips** — complexity badge, time badge, a calorie chip (only when `macros` exist), and one chip per tool in `recipe.tools` (zero tools → zero chips, no placeholder).
3. **Nutrition block** — only rendered when `recipe.macros` is present (never for AI-imported recipes yet): 2×2 grid of calories/protein/carbs/fat, each with an icon, big number, unit, label.
4. **Ingredients** — full list, each row shows the ingredient name and its amount. Amount display rule: use `amountLabel` if present, otherwise `${quantity} ${unit}`. Must handle very long ingredient names or long lists without breaking layout (arbitrary length list, no pagination/virtualized cutoff).
5. **Preparación** — ordered list of steps, each numbered. Must render correctly for any number of steps and any step text length.
6. **Fixed bottom CTA "Marcar como cocinado hoy"** — always reachable regardless of scroll position. On tap: shows a confirmation toast ("¡Buen provecho! Lo anotamos como cocinado hoy.") for 2200 ms, then auto-dismisses. **This does not persist anything** — no write to any store, no update to Home's "Tus últimas comidas" list, nothing survives navigating away and back. Purely local visual feedback, by explicit current design ("paso 2" scope) — a rewrite must decide whether to make this real (persist a cook event, surface it in Home's history) or intentionally keep it a no-op stub, but should not silently drop the toast/feedback affordance either way.

### 7.7 Login (`/(auth)`)

Single screen: logo, "Bienvenido a comeYA" headline, subtitle, and the Google sign-in button (native or web variant per platform, see §4). No other fields, no "skip"/guest option, no alternate auth method.

## 8. Backend integrations (real network calls)

Only two flows call a real backend today; everything else in the app is local mock data. Base URL: `EXPO_PUBLIC_API_URL` (import flow) / `EXPO_PUBLIC_BACKEND_URL` (auth-context's web callback) — **two different env var names are read for what should be the same backend URL**; `lib/auth.ts`'s own `loginWithGoogle` uses yet a third resolution (`EXPO_PUBLIC_API_URL` with a platform-aware localhost/10.0.2.2 default). Consolidate this in the rewrite.

### 8.1 `POST {API_URL}/auth/google`
- **Request:** `{ idToken: string }` (Google ID token/credential JWT), `Content-Type: application/json`, no auth header (this call establishes the session).
- **Success response (assumed contract):** `{ ok: true, token: string, user: <raw snake_case row> }`.
- **Client behavior on failure:** non-2xx or `ok !== true` → throws `data.error` or a generic message; native path shows an `Alert`, web path only logs to console (see §4 inconsistency note).

### 8.2 `POST {API_URL}/recipes/import`
- **Request:** `{ url: string }` (the pasted Instagram/TikTok link), `Content-Type: application/json`, `Authorization: Bearer <token>` from `getStoredToken()`.
- **Success response (assumed contract):** `{ ok: true, recipe: RawImportedRecipeRow }` where:
  ```
  RawImportedRecipeRow {
    id: string | number
    title: string
    complexity: unknown          // expected 'simple'|'medio'|'complejo' but not trusted blindly
    time_minutes: number
    ingredients: { item?: string; amount?: string }[] | null
    steps: string[] | null
    tags: string[] | null
  }
  ```
- **Client-side adaptation** (`adaptImportedRecipe`, must be preserved as the single place this mapping happens):
  - `id` → stringified.
  - `title` → falls back to `'Receta importada'` if empty/falsy.
  - `imageUrl` → always `null` (backend doesn't return one).
  - `complexity` → validated against the 3 known values; **any unexpected value silently falls back to `'medio'`** rather than propagating `undefined`/garbage into badges (defensive against a backend contract change).
  - `timeMinutes` → `Number(time_minutes)`, falls back to `30` if not a valid number.
  - `tools` → always `[]` (backend doesn't return this field at all yet).
  - `tags` → `raw.tags ?? []`.
  - `macros` → always `undefined` (backend doesn't compute this yet).
  - `source` → always `'user'`.
  - `ingredients` → each row's `item` → `name` (fallback `'Ingrediente'`), `quantity: 0`, `unit: ''` (unused placeholders), `amountLabel` → `amount` (fallback `''`) — **the display amount for every AI-imported ingredient always comes through `amountLabel`, never `quantity`/`unit`**.
  - `steps` → `raw.steps ?? []`.
- **Client behavior on failure:** non-2xx or `ok !== true` → throws `data.error` or `'Error al importar receta'`, surfaced via `Alert.alert('Error al importar', ...)`.
- **No auth token stored** → throws before making the request at all: `'Debés iniciar sesión para guardar recetas'`.

### 8.3 `GET {API_URL}/auth/me`
Implemented in `lib/auth.ts` (`fetchCurrentUser`) but **never called anywhere in the current app** — dead code today, listed here because it's an existing capability a rewrite could choose to actually wire up (e.g. to refresh/re-validate the cached user on launch) rather than something to reintroduce from scratch.

### 8.4 Everything else is mock
Explicitly **not** wired to any backend, and must not be silently "fixed" into a real integration without deciding to do so on purpose: Home's recommendation (`pickRandomRecipe` + the 4 refine actions, all pure client-side logic over `MOCK_RECIPES`), Chat's reply generation, "Marcar como cocinado," and Premium's checkout.

## 9. Key business logic to preserve exactly

### 9.1 Recommendation refine logic (Home)
```
pickByTagOverlap(current, wantOverlap):
  candidates = MOCK_RECIPES where (id != current.id) AND (shares ≥1 tag with current) === wantOverlap
  return random(candidates) ?? random(MOCK_RECIPES minus current) ?? current   // never no-ops, never re-shows the same recipe if any alternative exists

pickByComplexityStep(current, direction):
  order = [simple, medio, complejo]
  targetRank = clamp(currentRank ± 1, 0, 2)   // 'down' saturates at simple, 'up' saturates at complejo
  candidates = MOCK_RECIPES where complexity === order[targetRank] AND id != current.id
  return random(candidates) ?? random(MOCK_RECIPES minus current) ?? current
```

### 9.2 Time-filter bands (Recetas)
`'15'` ⇒ `timeMinutes ≤ 15`; `'30'` ⇒ `timeMinutes ≤ 30` (overlaps with the 15 band — not mutually exclusive); `'60plus'` ⇒ `timeMinutes ≥ 60`.

### 9.3 Imported-recipe bridge (`lib/importedRecipes.ts`)
An in-memory `Map<id, Recipe>`, populated by `cacheImportedRecipe()` immediately after a successful import, read by `getCachedImportedRecipe(id)` from the detail screen. **Not persistence** — cleared on reload/app restart, which is an accepted/expected limitation (not a bug to silently fix) given there's still no `GET /recipes/:id` on the backend. A rewrite that adds that endpoint could retire this cache; a rewrite that doesn't must keep an equivalent bridge or an imported recipe becomes unreachable the moment its detail page is left and re-entered after a reload.

### 9.4 Greeting time bands (Home)
`< 6` → "Buenas"; `6–11` → "Buen día"; `12–19` → "Buenas tardes"; `≥ 20` → "Buenas noches". Based on device local time (`Date.getHours()`).

### 9.5 Equipment list validation (Perfil)
Add: trim, reject empty, reject exact-string duplicate (case-sensitive) → append. Remove: tap-to-remove, no confirmation step.

### 9.6 Complexity fallback (defensive, both mock and imported data)
Anything not exactly `'simple' | 'medio' | 'complejo'` is treated as `'medio'` wherever `RecipeComplexity` is derived from untrusted input (currently only in the import adapter, but the same rule should apply to any new untrusted-data path introduced in a rewrite).

## 10. Reusable components inventory

**UI kit** (`components/ui/`, generic/app-wide):
- `AppText` — typographic variants (`display`/`title`/`subtitle`/`body`/`label`/`caption`), each a fixed size/weight/color; accepts `color`/`weight`/`style` overrides.
- `Button` — variants `primary`/`secondary`/`ghost`/`danger`, sizes `md`/`lg`, built-in `loading` (spinner replaces label) and `disabled` states, optional leading icon, `fullWidth` toggle, 48pt minimum tap height enforced.
- `Screen` — safe-area wrapper + standard background color; `edges` prop controls which safe-area edges are respected (screens pushed outside the tab navigator need `['top','bottom']`; tab screens only need `['top']` since the tab bar itself covers the bottom).
- `Card` — bordered surface, `flat` (list rows) or `raised` (shadow, for emphasized single elements) variants, configurable padding.
- `EmptyState` — icon-or-emoji + optional title + description, dashed-border box; accepts arbitrary `children` below the description (e.g. an action button).
- `LoadingState` — spinner + a rotating text message from a provided list (used anywhere a multi-second wait needs to feel alive rather than frozen: AI import, Home's recommendation "thinking" state).
- `Toast` — floating, auto-positioned confirmation banner with an icon + message; caller controls visibility (show/auto-hide timing is the caller's responsibility, not the component's).

**Feature components** (`components/`, not generic):
- `RecipeCard` — `grid` (catalog listing) or `featured` (Home's single highlighted result) variant; shows image-or-placeholder, a subtle source indicator (catalog vs. user-origin icon), title, complexity + time badges.
- `RecipeBadges.tsx` — exports `ComplexityBadge`, `TimeBadge`, `ToolBadge`, `CalorieBadge` (all small pill components, `sm`/`md` sizes) plus `getComplexityColor`/`getComplexityLabel` helpers so the complexity→color/label mapping has one source of truth used by both badges and filter chips.
- `FilterChip` — generic selectable pill; behaves as either a "preference" (Home, doesn't filter anything) or a live filter (Recetas) purely depending on which screen wires its `onPress`/`selected` — the component itself has no filtering logic.
- `IngredientsFilterModal` — bottom-sheet checklist, Home-only.
- `GoogleSignInButton` — the platform bifurcation described in §4.
- `AppLogo` — placeholder brand mark (emoji-in-a-rounded-square); explicitly a stand-in for a future real logo asset.
- `SectionLabel` — small uppercase group heading, shared by Home and Recetas' filter sections.
- `components/home/` — `PressableScale` (press feedback wrapper), `RefineActionTile` (the 4 refine buttons' tile presentation) — Home-specific, not used elsewhere today.
- `components/recipe/` — `RecipeHero`, `RecipeOverviewCard`, `IngredientsSection`, `StepsSection`, `CookedActionBar` — decompose the recipe-detail screen; each owns one section's presentation, all pure/stateless given the recipe (or the handler) as props.

## 11. Cross-cutting UI states to account for on every screen that fetches or mutates something

- **Loading:** Home's recommendation (fixed-delay simulated), Recetas' import (real network, variable duration, rotating messages), auth boot (full-screen spinner), Google sign-in in progress (button shows spinner, disabled), Premium "subscribing" (fixed-delay simulated).
- **Empty:** Home before any recommendation is requested; Recetas when search/filters produce zero matches.
- **Error:** Google sign-in failure (alert, native only — see gap noted in §8.1); recipe import failure (alert, retry allowed); recipe-detail not-found (dedicated screen, not an error toast).
- **Success/confirmation:** recipe import (navigates straight to the new recipe, no separate toast); "marcar como cocinado" (toast); Premium "subscribe" (alert — but see the no-op state-update gap in §7.5); Chat save/unsave (instant icon+label swap, no toast).
- **Disabled states:** Chat's send button (empty input or reply in flight); import modal's close button (while importing); any `Button` with `loading`/`disabled` props.

## 12. Platform & responsive behavior to preserve

- `Platform.OS === 'web'` branches: Google sign-in (entirely different implementation, not just styling), auth storage (`localStorage` vs `SecureStore`), `KeyboardAvoidingView` behavior (`'padding'` on iOS, `'height'` on Android for the import modal, `undefined`/none elsewhere).
- Android emulator gets a different default API host (`10.0.2.2`) than iOS/web (`localhost`) when `EXPO_PUBLIC_API_URL` isn't set.
- Safe-area insets are read explicitly (not assumed) wherever a floating/fixed element could otherwise collide with a device's notch, status bar, or home-indicator gesture area: the recipe-detail back button, its bottom CTA bar, and its toast all compute position from `useSafeAreaInsets()` rather than hardcoded pixels.
- The app also targets web as a first-class output (`npm run web`, `expo.web` config in `app.json`, `output: 'static'`) — layouts should not assume a phone-sized viewport is the only target, even though phone is primary.
- **iPad is explicitly not supported** (`ios.supportsTablet: false` in `app.json`) — so on iOS the only real target is phone-sized, even though the same code also renders on web at arbitrary widths. Decide deliberately in the rewrite whether to keep opting out of iPad or to start supporting it.
- App identity to carry over unless deliberately rebranding: name "ComeYA", scheme `comeya`, iOS bundle id `com.comeya.app`, Android package `com.comeya.app`, light-only `userInterfaceStyle` (no dark mode today), splash/background color `#FBF3E7` (matches the cream theme token).

## 13. Known stubs / intentionally fake behavior (as of this snapshot)

Carry these forward as **explicit product decisions to re-make**, not bugs to silently "fix" during a UI rewrite unless told to wire them up for real:
- Home's recommendation is uniform-random over the mock catalog; the visible complexity/time/ingredient filters do not influence it.
- Chat always replies with the same fixed recipe after a fixed delay, regardless of input.
- "Marcar como cocinado" and Chat's "Guardar receta" persist nothing and don't affect any other screen.
- Premium checkout never touches the backend and never updates `user.plan`.
- Profile's equipment list resets every app launch and isn't used by any recommendation logic despite the conceptual overlap with `Recipe.tools`.
- `GET /auth/me` exists client-side but is never invoked.

## 14. Notable edge cases already handled (preserve the handling, not necessarily the exact presentation)

- Recipe with no `imageUrl` → placeholder panel, not a broken image.
- Recipe with no `macros` → nutrition section omitted entirely, not zeros/blank boxes.
- Recipe with an empty `tools` array → zero tool chips rendered, no placeholder chip.
- Unknown/invalid `complexity` from the backend → falls back to `'medio'` rather than crashing badge rendering.
- Recipe id not found in either data source → dedicated not-found screen with a way back, not a crash or blank screen.
- Import URL field submitted empty → inline alert, request never fires.
- No stored auth token when attempting an import → the request is never attempted; a clear error is thrown instead of an obscure 401 from the network.
- Very long recipe titles / ingredient names / long ingredient lists / many steps → must keep scrolling and layout intact (verified in the most recent detail-page pass: ingredient amount column doesn't get crushed by a long name; the numbered-steps list has no fixed/virtualized cap).

## 15. Explicitly out of scope for this document

Visual styling, exact colors/spacing/typography scale, component internals' styling, and animation choices are **not** requirements to replicate — the whole point of this spec is to free the rewrite to make different visual/UX decisions while keeping every capability listed above intact.
