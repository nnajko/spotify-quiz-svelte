<a id="readme-top"></a>

<!-- PROJECT LOGO -->
<br />
<div align="center">
  <a href="https://github.com/nnajko/spotify-quiz">
    <img src="static/logo.svg" alt="Quizlas" width="240">
  </a>

<h3 align="center">Quizlas Frontend</h3>

  <p align="center">
    A SvelteKit app for creating, playing and hosting music quizzes built from public Spotify playlists, with AI-generated questions and 30-second song previews. Players never need a Spotify account.
    <br />
    <a href="https://www.quizlas.se">View Live Site</a>
  </p>
</div>

<!-- TABLE OF CONTENTS -->
<details>
  <summary>Table of Contents</summary>
  <ol>
    <li>
      <a href="#about-the-project">About The Project</a>
      <ul>
        <li><a href="#built-with">Built With</a></li>
      </ul>
    </li>
    <li>
      <a href="#getting-started">Getting Started</a>
      <ul>
        <li><a href="#prerequisites">Prerequisites</a></li>
        <li><a href="#installation">Installation</a></li>
      </ul>
    </li>
    <li><a href="#features">Features</a></li>
    <li><a href="#routes">Routes</a></li>
    <li><a href="#play-modes">Play Modes</a></li>
    <li><a href="#project-structure">Project Structure</a></li>
    <li><a href="#design-and-ui">Design and UI</a></li>
    <li><a href="#seo">SEO</a></li>
    <li><a href="#legal-pages-and-privacy">Legal Pages and Privacy</a></li>
    <li><a href="#internationalization">Internationalization</a></li>
    <li><a href="#environment-variables">Environment Variables</a></li>
    <li><a href="#deployment">Deployment</a></li>
    <li><a href="#contributing">Contributing</a></li>
    <li><a href="#license">License</a></li>
  </ol>
</details>

<!-- ABOUT THE PROJECT -->
## About The Project

Quizlas is a music trivia platform. Users paste a link to a public Spotify playlist (or up to three), pick a style and a length, and the backend generates a quiz with Google Gemini. Quizzes can be played solo, hosted on a big screen, or played live with everyone answering on their phones while the host controls the game from their own phone. Song previews are 30-second clips played in the browser.

The Swedish site is the default; English is available through the language switcher.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

### Built With

* [![Svelte][Svelte.dev]][Svelte-url] - Svelte 5 with runes
* [SvelteKit 2](https://kit.svelte.dev/) with `@sveltejs/adapter-node`
* [Tailwind CSS v4](https://tailwindcss.com/) - CSS-first configuration in `src/routes/layout.css`
* [shadcn-svelte](https://www.shadcn-svelte.com/) on [bits-ui](https://bits-ui.com/) - UI components
* [TypeScript](https://www.typescriptlang.org/)
* [svelte-i18n](https://github.com/kaisermann/svelte-i18n) - Swedish and English
* [@microsoft/signalr](https://www.npmjs.com/package/@microsoft/signalr) - Live games and phone remote
* [satori](https://github.com/vercel/satori) + [resvg](https://github.com/yisibl/resvg-js) - Dynamic Open Graph images
* [Vite 7](https://vitejs.dev/)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- GETTING STARTED -->
## Getting Started

### Prerequisites

- Node.js 22+
- pnpm
- The backend API running locally (see the backend README)

### Installation

1. Clone the repo and install dependencies
   ```sh
   git clone https://github.com/nnajko/spotify-quiz.git
   pnpm install
   ```
2. Create a `.env` file (see `.env.example`)
   ```env
   PUBLIC_API_URL=http://localhost:8080
   PUBLIC_GA_MEASUREMENT_ID=            # optional
   PUBLIC_ENABLE_LANGUAGE_SWITCHER=true # optional
   ```
   No Spotify or Google keys are needed in the frontend; Google sign-in reads its client ID from the API.
3. Start the dev server
   ```sh
   pnpm dev
   ```
   The app runs at `https://localhost:5173` (HTTPS via `@vitejs/plugin-basic-ssl`). Use `localhost` rather than an IP address if you test Google sign-in.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- FEATURES -->
## Features

- **Create quizzes** from up to three public Spotify playlists (each becomes a round), in three styles (Festligt, Klassiskt, Nördigt) and three lengths (Kort 10, Mellan 15, Lång 25). Progress is shown while the AI works, with a notification when the quiz is ready.
- **Edit quizzes**: reorder sections and questions, rewrite a question with AI (with undo), replace a song that has no preview, and see open error reports per question.
- **Play** solo, host on a big screen, or let everyone answer on their phones with teams and a live scoreboard, a "get ready" screen and 3-2-1 countdown before the first question, songs that start automatically on the TV, multiple-choice questions that close and reveal themselves when the countdown ends, a short animated leaderboard between questions, and (for the host only) each player's time away from the game page. The host can use their phone as a remote. Printable answer sheets and host scripts are available.
- **Daily challenge** (Dagens quiz): five songs a day, the same for everyone, with a shareable result link that shows the player's squares in social previews.
- **Discover**: explore published quizzes (search and sort), leaderboards, ratings, favourites, public profiles and remixing.
- **Accounts**: email and password with verification, optional Google sign-in, redirect back after login.
- **Credits**: Stripe Checkout with a required immediate-delivery consent.
- **Publishing**: submit for review; automated moderation feedback appears in the editor. Players can report wrong or inappropriate questions.
- **Business page** (`/foretag`) with a quote request form.
- **Seasonal quizzes**: evergreen pages (`/julquiz`, `/nyarsquiz`, `/melodifestivalen-quiz`, `/midsommarquiz`, `/studentquiz`) with hand-picked quizzes, an FAQ and a "make your own" link that themes the AI prompt (`/quizzes/new?tema=<slug>`). The running season is promoted on the landing page and explore. Seasons are defined in `src/lib/seasons.ts` (and `SeasonCatalog` in the backend).
- **Admin panel** for users, quizzes, songs, questions, sections, banners, the daily challenge, moderation, reports, contact messages and the re-engagement campaign.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- ROUTES -->
## Routes

### Public

| Route | Description |
|-------|-------------|
| `/` | Landing page (server-rendered): one "Spela nu" button to `/spela` |
| `/spela`, `/spela/...` | Play wizard: själv/tillsammans → mobil/papper (group only) → musik/frågesport → pick a quiz, slumpa, party (or dagens quiz/snabbspel solo). Each step has its own URL (`/spela/tillsammans/mobil/musik`); choices map to `/play/{id}?start=1`, `/host/{id}?mode=phones` or `/host/{id}?mode=single` |
| `/skapa` | Create hub: musikquiz from a playlist, frågesport from a topic, party from a playlist |
| `/explore` | Published quizzes (server-rendered, `?page=N`); old `/explore/<theme>` links 301 here |
| `/quiz/[quizId]` | Quiz page: play, host, leaderboard, rating, remix, report (server-rendered; drafts open with `?preview=1`) |
| `/play/[quizId]`, `/play/[quizId]/results` | Solo play and results (parties go to the party round) |
| `/play/[quizId]/party` | Solo replay of a party: four options per song, scored in the browser |
| `/party` | Start a party: random songs from the library (decade chips, length) or, behind "eller använd en egen spellista", a playlist. `?decade=1980&length=Medium&start=1` or `?playlist=<url>&start=1` start at once; signed-out users go via `/register` and come back. `?solo=1` plays the party solo, `?own=1` opens the own-playlist section |
| `/host/[quizId]`, `/host/[quizId]/summary` | Host on one screen or with phones, and the answer summary |
| `/join`, `/join/[code]` | Join a live game on a phone |
| `/resultat` | Shared live-game result (`?k=&p=&n=&s=&q=`, numbers only; noindex) with an OG image from `/og?type=game` |
| `/remote/[token]` | Phone remote control for the host |
| `/tv` | "Visa på TV": a TV (or any big screen) shows a code, the host pairs it and the TV shows the game |
| `/tv/pair/[code]` | Opened from the TV's QR code on the host's phone; pairs the TV with the running game |
| `/avregistrera` | Unsubscribe link from news emails (`?token=`, no login, client-only, noindex); unsubscribes on load and offers "Prenumerera igen" |
| `/daily` | Daily challenge (`?n=&r=` shared result links) |
| `/[season]` | Seasonal page, e.g. `/julquiz` (server-rendered; the `season` param matcher only accepts the fixed slugs) |
| `/quick-play` | Guess random songs |
| `/u/[username]` | Public profile (server-rendered) |
| `/quizzes/[id]/print` | Printable answer sheets and host script |
| `/guide` | How Quizlas works |
| `/foretag` | Offer for companies and events |
| `/contact`, `/privacy`, `/terms` | Contact form and legal pages |
| `/login`, `/register`, `/verify-email`, `/check-email`, `/forgot-password`, `/reset-password` | Authentication |
| `/og`, `/sitemap.xml` | Open Graph images and sitemap (endpoints) |

### Signed in

| Route | Description |
|-------|-------------|
| `/dashboard` | Overview and first-quiz onboarding |
| `/quizzes`, `/quizzes/new`, `/quizzes/[id]`, `/quizzes/[id]/analytics` | Own quizzes, creation, editor and play statistics |
| `/favorites`, `/settings` | Favourites and account settings |
| `/credits`, `/credits/success`, `/credits/cancel` | Buy credits and Stripe return pages |

### Admin

`/admin`, `/admin/users`, `/admin/quizzes`, `/admin/seasons`, `/admin/banners`, `/admin/daily`, `/admin/moderation`, `/admin/moderation/terms`, `/admin/reports`, `/admin/messages` (contact messages and "Tyck till" feedback, filterable by kind), `/admin/mailings`, `/admin/reengagement`, `/admin/song-failures` ("Låtar som inte spelas": clips that failed to play in the last 7/30 days, with fetch-new-preview, remove-preview and mark-as-resolved), `/admin/tools`. "Skapa quiz med AI" (on quizzes and seasons) generates a Quizlas-owned quiz without credits, with optional extra AI instructions, a theme, a season to add it to and immediate publishing. **Utskick** (`/admin/mailings`) sends news emails: write in a small markup with `{förnamn}`, `{villkorsdatum}`, `{spelaUrl}` and `{skapaUrl}` (help under "Så formaterar du"), preview it as the admin would receive it (sandboxed iframe), send a test to yourself, pick the audience (all verified, paying customers or only me), optionally give a bonus credit, then start; sending is paced by the API and the page shows progress, pause/resume/cancel and failed recipients to retry. "Ny från mall" opens the "Quizlas 2.0 + uppdaterade villkor" template (`src/lib/components/admin/mailing-template.ts`).

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- PLAY MODES -->
## Play Modes

### Solo (`/play/[quizId]`)

- Guess the artist and answer the AI's question for each song; empty answers can be skipped
- Progress bar and "Avsluta och se resultat" to finish early (unanswered questions count as wrong)
- Answers are scored on the server for published quizzes and saved to the leaderboard for signed-in players
- **Gissa året** (toggle on the intro, on by default): a year slider for songs with a checked original year; 3/2/1 points for exact/±2/±5 years, shown as separate "årspoäng" that don't count on the leaderboard
- With two or more rounds the last round counts double, also on the leaderboard

### Host (`/host/[quizId]`)

- **One screen**: show the quiz on a TV; guests answer on paper
- **Phones**: guests join with a code or QR at `/join`; answers are scored automatically with teams and a live scoreboard
- **Guided start**: "Hur många är ni?" and "Har alla en mobil?" pick a mode; "Spela i lag" with team names sits right in the recommendation
- **Extra skoj** (switches, all on by default): *Gissa året* (year slider on the phones, 9/6/3 points), *Snabbhetsbonus* (phones only: +4/+2 for correct answers in the first/second third of 30 seconds) and *Dubbla poäng i finalen* (last round ×2, announced with a "Final – dubbla poäng!" screen on the TV). Reveals show points per part (Artist / Fråga / År / Snabb / 2×)
- **End screen**: podium, each player's place and a share link (`/resultat`) on the phones
- Large text readable across a room, fullscreen, keyboard shortcuts (Space play/pause, R/Enter reveal, ←/→ navigate, S scoreboard, F fullscreen)
- **Phone remote**: pair your phone with a single-use QR code to control the game; the answer is blurred until tapped
- **Visa på TV**: open quizlas.se/tv on the TV (no login), enter its code in the host screen or scan its QR code; the TV shows the game and plays the songs (after one press on OK to allow sound), and the host's screen becomes the controller with the answer key, scores and time away

### Party and Frågesport (multiple choice)

- **Party**: "Vilken låt?" / "Vilken artist?" with four options, wrong options taken from the party's other songs (same era first). Started from the play page (`/spela`, "Party") or `/party` with random songs from the whole library, optionally one decade (`DecadeChips`, counts from `/api/party/decades`), or from a playlist (at least 8 songs with clips). Free, needs an account. Parties are private party-only quizzes; ordinary music quizzes are always played classic
- **Frågesport** (trivia quizzes): pick "Frågesport" on `/quizzes/new`, write a topic, and the AI writes multiple-choice questions (one credit). The editor edits the question, the right answer and three wrong ones. `/explore?kind=Trivia` lists only trivia
- The TV shows A–D with colours and shapes (`McOptions`), a countdown and, after the reveal, how many picked each option; phones lock the first tap. A right answer is 10 points plus up to 10 for speed (live), the final round counts double

The "Open in Spotify" link is only shown after a question is answered, since it would reveal the song.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- PROJECT STRUCTURE -->
## Project Structure

```
src/
├── hooks.server.ts             # noindex headers for private routes, apex → www redirect
├── app.html
├── lib/
│   ├── api/                    # Typed API clients (client.ts handles JWT and single-flight token refresh)
│   ├── live/                   # SignalR connections for live games and the phone remote
│   ├── stores/                 # auth, credits, quiz generations, confirm dialogs (Svelte 5 runes)
│   ├── components/
│   │   ├── ui/                 # shadcn-svelte components
│   │   ├── app/                # App components (Navbar, PreviewPlayer, ResponsiveDialog, Tip, ReportDialog, …)
│   │   ├── host/               # Host audio player, join QR code, remote-control dialog
│   │   ├── admin/              # Admin navbar, moderation review summary
│   │   └── seo/                # SEO meta tags and JSON-LD
│   ├── legal/                  # Privacy policy and terms (sv/en) and seller details (business.ts)
│   ├── i18n/                   # sv.json (default), en.json; admin.sv.json/admin.en.json (backoffice, loaded by the admin layout)
│   ├── server/                 # SSR API helper (internal URL, timeouts, shared cache) and LRU
│   ├── analytics/              # Google Analytics with consent and withdrawal
│   ├── types/                  # API and live-game types
│   └── utils/                  # Fuzzy matching, redirects, JSON-LD escaping, quiz duration, …
└── routes/                     # See Routes above; layout.css holds the theme tokens
```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- DESIGN -->
## Design and UI

- **Theme**: brand-green tokens for light and dark mode in `src/routes/layout.css` (AA contrast in light mode, Spotify-style dark mode). Use the tokens (`text-primary`, `bg-primary`, …) rather than fixed colours.
- **Components**: shadcn-svelte (`src/lib/components/ui`), added with the CLI version matching bits-ui. `layout.css` maps the newer components' `data-open`/`data-checked` variants to the `data-state` attributes bits-ui emits.
- **Patterns**: `ResponsiveDialog` (dialog on desktop, bottom drawer on phones), `Tip` (tooltips instead of `title`), the `confirm` store with `ConfirmDialogHost` (instead of `window.confirm`), `ErrorState`, `PageNav` (pagination with real links).
- **Accessibility**: skip links, reduced-motion support, labelled icon buttons, text next to colour cues.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- SEO -->
## SEO

- Server-rendered public pages (landing, explore, quiz, profile, season pages) with real 404s
- JSON-LD (Organization, FAQ, Quiz, Service, BreadcrumbList), escaped against script injection
- Dynamic Open Graph images at `/og` (quiz covers from an allowlist of hosts only)
- `X-Robots-Tag: noindex` for private, auth, play, host and admin routes, set in `hooks.server.ts`
- The server always renders Swedish; English is client-side only (no `/en` URLs yet)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- LEGAL -->
## Legal Pages and Privacy

- The privacy policy and terms live in `src/lib/legal/` as structured content in Swedish and English. Update `LEGAL_TEXTS_VERSION` in `business.ts` (and `LegalConstants.TermsVersion` in the backend) when either changes.
- Seller details (name, legal form, organisation number, address, email) are in `business.ts`; empty fields are hidden.
- Google Analytics loads only after consent; "Cookieinställningar" in the footer reopens the banner, and declining removes the GA cookies.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- INTERNATIONALIZATION -->
## Internationalization

Swedish is the default and the only server-rendered language. With `PUBLIC_ENABLE_LANGUAGE_SWITCHER=true` users can switch to English; the choice is stored in `localStorage`. Add new strings to both `sv.json` and `en.json`. API error codes are translated under `apiErrors.<Code>`.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- ENVIRONMENT VARIABLES -->
## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `PUBLIC_API_URL` | Backend API base URL (also used for the SignalR hub at `/hubs/game`) | Yes |
| `API_INTERNAL_URL` | API address for server-side rendering only, e.g. `http://api:8080` or `http://127.0.0.1:8080` on the same host, so SSR calls don't go out through Cloudflare. Falls back to `PUBLIC_API_URL` | No |
| `PUBLIC_GA_MEASUREMENT_ID` | Google Analytics 4 ID | No |
| `PUBLIC_ENABLE_LANGUAGE_SWITCHER` | Show the sv/en switcher | No |

## Available Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Development server (HTTPS) |
| `pnpm build` | Production build |
| `pnpm preview` | Preview the production build |
| `pnpm check` | Type check with svelte-check (should report 0 errors and 0 warnings) |

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- DEPLOYMENT -->
## Deployment

### Docker

```bash
make build                                  # docker build
docker run -p 3000:3000 quiz.fe:latest      # runs `node build` on port 3000
```

Multi-stage build on `node:22-alpine` with a non-root user.

### Behind nginx

- Use `proxy_buffer_size 16k` (SvelteKit's `Link` preload headers exceed nginx's 4 KB default) and `127.0.0.1` instead of `localhost` in `proxy_pass`
- Proxy `/hubs/` to the API with WebSocket upgrade headers for live games and the remote
- Deploy the frontend and backend together when API contracts change

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- CONTRIBUTING -->
## Contributing

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Run `pnpm check` and `pnpm build` (no errors or warnings)
4. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
5. Push to the Branch (`git push origin feature/AmazingFeature`)
6. Open a Pull Request

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- LICENSE -->
## License

Distributed under the MIT License. See `LICENSE` for more information.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- MARKDOWN LINKS & IMAGES -->
[Svelte.dev]: https://img.shields.io/badge/Svelte-4A4A55?style=for-the-badge&logo=svelte&logoColor=FF3E00
[Svelte-url]: https://svelte.dev/
