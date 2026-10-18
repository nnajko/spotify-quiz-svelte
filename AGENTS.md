# AI Agent Guidelines for Quizlas Frontend

Context and conventions for AI coding assistants working on this codebase. See README.md for the feature overview and route list.

## Project Overview

SvelteKit frontend for Quizlas (https://www.quizlas.se), a music-quiz platform:

1. Users paste up to three **public** Spotify playlist links (no Spotify login anywhere in the app), choose a style (Festligt/Klassiskt/Nördigt) and a length (10/15/25), and the backend generates a quiz with Gemini.
2. Quizzes are played solo, hosted on a big screen, or played live with players on their phones (SignalR) while the host uses a phone remote.
3. Daily challenge, leaderboards, ratings, favourites, remix, error reports, credits via Stripe, and an admin panel.

Swedish is the default language and the only server-rendered one.

## Key Technologies

- **SvelteKit 2** + **Svelte 5 runes** (`$state`, `$derived`, `$effect`, `$props`) – no legacy reactive syntax
- **Tailwind CSS v4** – theme tokens in `src/routes/layout.css` (no `tailwind.config.*`)
- **shadcn-svelte** on **bits-ui 2.19** – components in `src/lib/components/ui`
- **svelte-i18n** – `src/lib/i18n/sv.json` (default) and `en.json`; backoffice texts (`admin.*`) in `admin.sv.json`/`admin.en.json`, loaded by `admin/+layout.ts` (only `admin.nav.title` stays in the main files for the navbar)
- **@microsoft/signalr** – live games and remote (`src/lib/live`)
- **@sveltejs/adapter-node**, Vite 7, TypeScript

## Commands

```bash
pnpm dev      # https://localhost:5173
pnpm check    # svelte-check – must report 0 errors and 0 warnings
pnpm build    # production build – must have no warnings
```

## Important Patterns

### Svelte 5

```typescript
let count = $state(0);
const doubled = $derived(count * 2);
let { quiz, onClose }: Props = $props();
```

Don't return a value from SignalR `.on(...)` handlers (use a block body), or SignalR reports "Result given … not expecting a result".

### Internationalization

All user-facing text goes through `$t('…')`, with keys in **both** `sv.json` and `en.json`. API error codes are translated under `apiErrors["<Code>"]` (flat keys like `"Spotify.PlaylistNotFound"`); `translateError()` falls back to the backend's English message. Edit the JSON files with small, targeted changes – don't re-serialize them wholesale.

### API client

All calls go through `src/lib/api/*` using `api.get/post/…` from `client.ts`, which returns `Result<T>` (`{ success, data } | { success, error }`). The client attaches the JWT, refreshes it with a single in-flight refresh (refresh tokens rotate), and sends the refresh token in the JSON body.

```typescript
const result = await getQuiz(id);
if (!result.success) { toast.error(translateError(result.error)); return; }
```

### Auth and state

- `src/lib/stores/auth.svelte.ts` – user, tokens (localStorage), `whenReady()`, restores sessions via refresh on load, `loginWithGoogle()`
- `credits.svelte.ts`, `generations.svelte.ts` (polls quiz generations app-wide and shows the "ready" toast), `confirm.svelte.ts` (promise-based confirm dialog)
- Redirect back after login with `loginUrl()`/`safeRedirect()` from `src/lib/utils/redirect.ts` – never redirect to unvalidated URLs

### UI components and patterns

Use the shared building blocks instead of hand-rolling:

| Need | Use |
|------|-----|
| Dialog that becomes a bottom sheet on phones | `ResponsiveDialog` |
| Tooltip on icon buttons/badges | `Tip` (never `title=` for hints) |
| Confirmation | `await askConfirm({...})` from `confirm.svelte.ts` (rendered by `ConfirmDialogHost`; never `window.confirm`) |
| Error with retry | `ErrorState` |
| Pagination with crawlable links | `PageNav` |
| Radio cards / toggles | shadcn `RadioGroup` / `ToggleGroup` |
| Progress | shadcn `Progress` |
| Admin page | `PageHeader`, `DataTable` (server-side, URL-synced) and a `Sheet` for details – see `src/lib/components/admin` |
| Logo | `Logo` from `$lib/components/brand` (`variant="full" | "mark"`, follows the theme). Static copies: `static/logo*.svg`, `logo.png` (JSON-LD), `logo-email.png` (emails), favicons/app icons; sources in `design/` |

Use theme tokens (`bg-primary`, `text-primary`, `text-muted-foreground`, …), never hard-coded greens. `layout.css` maps the newer shadcn `data-open:`/`data-checked:` variants to bits-ui's `data-state` attributes – keep that block when updating components. Add components with the shadcn-svelte CLI version that matches bits-ui.

### Routes and rendering

- `(app)` routes: signed in, `ssr = false`
- `admin/` routes: Admin role (the API enforces it too)
- Server-rendered public pages (`+page.server.ts`): landing, explore, quiz, profile, daily, season pages (`[season=season]`). Missing content must return a real `error(404)`.
- Seasons (`src/lib/seasons.ts`, texts under `seasons.<slug>`): add a season there and in the backend's `SeasonCatalog`. Compute "active season" in server loads (landing, explore) so SSR and hydration agree.
- Unpublished quizzes: link owners/admins to `/quiz/{id}?preview=1`; plain `/quiz/{id}` returns 404 for drafts.
- `hooks.server.ts` adds `X-Robots-Tag: noindex` for private routes – add new private route prefixes there.

### Server-side data and caching

- SSR loads call the API through `apiGet()` in `src/lib/server/api.ts`: it uses `API_INTERNAL_URL` when set, always has a timeout, never throws, and can cache **anonymous** responses in-process (`cacheMs`). Only cache data that is identical for every visitor (public lists, published quizzes, seasons, profiles, the banner); never pass auth or cache `?preview=1`.
- Public pages also send `s-maxage`/`stale-while-revalidate` for Cloudflare; private ones send `private, no-store` or nothing.
- The site banner is server-rendered from the root `+layout.server.ts`; a dismissed banner is hidden before paint by the inline script in `app.html`.
- `/og` keeps rendered PNGs in an LRU keyed by the validated inputs; the sitemap is rebuilt at most every 10 minutes.
- Load heavy, rarely used UI lazily (see `ReportDialog` → `ReportDialogContent`).

### SEO and security

- Use `SEO` for every public page (title gets " | Quizlas" appended) and `JsonLd` for structured data – it escapes `<`, `>` and `&`. Never interpolate user content into `{@html}` without escaping.
- `/og` only loads images from an allowlist of hosts and caps text lengths.
- Analytics only after consent (`$lib/analytics`); keep the footer "Cookieinställningar" working.

### Legal texts

Privacy policy and terms live in `src/lib/legal/` (structured sv/en content rendered by `LegalDocument`). When data handling changes (new data, new provider, new retention), update `privacy.ts`, and bump `LEGAL_TEXTS_VERSION` in `business.ts` together with the backend's `LegalConstants.TermsVersion` when the terms change.

## Play modes (summary)

- **Solo** `/play/[quizId]`: artist + question per song, skip allowed, early finish, answers scored server-side for published quizzes
- **Host** `/host/[quizId]`: one screen or phones (`/join/[code]`), teams, live scoreboard, keyboard shortcuts, phone remote (`/remote/[token]`), end podium and `/resultat` share links; "Kör igen" (`NextRoundDialog` → `POST /api/live-games/{code}/next-round`) plays another round on the same game so players, teams and a paired TV stay, with evening totals (`eveningScore`); host volume (`hostAudio.setVolume`, sent to a paired TV with `HostSetTvVolume`) and a screen wake lock (`src/lib/live/wake-lock.ts`)
- **Players** keep their identity (`live_player_{code}` in localStorage, 12 h) and rejoin with their player key after a reload or browser restart; `/join?code=` redirects to `/join/{code}` and the last nickname is prefilled
- **Tyck till**: one `FeedbackDialog` in the root layout, opened with `feedback.show(source)` from `$lib/stores/feedback.svelte` (footer, profile menu, `FeedbackLink` after games). It sends the page path only (`page.url.pathname`), never the query string
- **Clip failures**: anything that gives up on a preview clip calls `reportClipFailure(url, clipErrorType(error))` from `$lib/utils/clip-report` (fire-and-forget, deduplicated per hour, query string stripped, source derived from the route). Never report `NotAllowedError` (autoplay policy) or aborted loads. `PreviewPlayer` and `hostAudio` already do it; the admin overview is `/admin/song-failures`
- **Utskick** `/admin/mailings`: admin news emails (`$lib/api/mailings`). The body markup is rendered and escaped by the API (`MailingMarkup`); the preview is a sandboxed `srcdoc` iframe – never render mailing HTML with `{@html}`. Every mailing carries an unsubscribe link to `/avregistrera?token=` (client-only page that unsubscribes on load), and users can switch news off under Inställningar (`news` in email preferences)
- **Visa på TV** `/tv`: a display-only screen paired by code (`TvPairDialog` on the host, `/tv/pair/[code]` from the TV's QR). It renders `LiveGameTvView` with `TvGameScreen` and plays the clips through `hostAudio`; while a TV is connected the host page shows `TvControllerPanel` and stays silent (`tvActive`). The running game is also kept in localStorage (`$lib/live/tv`) so a new tab can pair. Never show host-only data on the TV
- **Host start**: one screen with sensible defaults (phones, extras on, teams off) and one Start; everything else is under "Fler inställningar". The last setup is remembered per browser (`src/lib/utils/host-setup.ts`). `TvHelpDialog` explains how to get the host screen onto a TV
- **Phone-mode start and audio**: Start shows a `Ready` screen, then a 3-2-1 countdown; the server opens question 1 and auto-reveals multiple-choice questions when the 20 s window ends (phones lock their buttons at 0). The host screen uses one shared audio element (`$lib/live/host-audio.svelte.ts`) unlocked in the Start click, so songs autoplay when a question opens; call `hostAudio.unlock()` in new start/next click handlers and never create separate `<audio>` elements on the host page
- **Between questions** (phones): Next after a reveal goes to the server's `Standings` phase (not after the last question). The host screen shows `StandingsBoard` (rank changes from `previousRank`/`lastQuestionPoints`) and moves on after 5 s; phones show only their own place and the player directly ahead
- **Time away** (host only): phones report `ReportPageHidden`/`ReportPageVisible` from the Page Visibility API; the server counts it only while a question is open and puts it in the host view (and the host's remote), never in player views or share links. "Visa tid borta" only hides it on the TV. On becoming visible, the phone reconnects at once (`connectionActionOnVisible`)
- **Extras** (`extras.*` texts): *Gissa året* only for songs with `song.yearVerified`; speed bonus (phones) and the double-points final come from the server's `LiveGameExtras`/`LiveGamePointsBreakdown`. Solo mirrors the server with `src/lib/utils/solo-scoring.ts` and `year-guess.ts` – change both sides together
- **Daily** `/daily`: 5 songs per day; shared links `?n=&r=` drive the social preview
- **Multiple choice** (party and trivia): use `McOptions`/`McCountdown` from `src/lib/components/mc` (theme tokens `mc-a`…`mc-d`, each with a shape). Live games get options from the server (`view.options`, `hostView.options`; the right one only after the reveal) and the host page matches the current question by `hostView.currentQuestionId`, since party rounds skip songs without a clip. Trivia questions carry `wrongAnswers` and `options` (fixed A–D order) on the shared `Question` type; `solo-scoring.ts` counts them as 1 point with no artist part, mirroring the server
- **Play and create hubs**: the navbar has one main item, Spela (`/spela`, the play wizard; paths parsed by `src/lib/utils/play-wizard.ts`). Creating lives at `/skapa` (`CreateOptions`, also on the dashboard) and in the profile menu. After a round, point to `/skapa` (`CreateOwnCard`, `CreatorCta`)
- **Party**: the play page links to `/party?decade=<1980>&start=1` (library, `&solo=1` to play it alone) and `/party` handles `?playlist=` too; party-only quizzes (`quiz.isPartyOnly`) are the only quizzes played as party (the quiz decides the mode – there is no Klassiskt/Party choice) and can't be published
- The "Open in Spotify" link is hidden until a question is answered

## Common Pitfalls

1. Forgetting `$state()` – plain `let` isn't reactive in Svelte 5
2. Missing translations in one of the two JSON files
3. Using `title=` tooltips, `window.confirm` or hard-coded colours instead of the shared patterns
4. Linking to `/quiz/{id}` for drafts without `?preview=1`
5. Fetching in `onMount` for pages that should be crawlable – use `+page.server.ts`
6. Not checking `result.success` before using `result.data`
7. Spotify-owned playlists (`37i9dQZF…`) can't be used – the API returns `Spotify.SpotifyOwnedPlaylist`

## Commits

No `Co-Authored-By` lines in commit messages.
