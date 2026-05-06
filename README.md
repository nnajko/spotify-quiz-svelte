<a id="readme-top"></a>

<!-- PROJECT LOGO -->
<br />
<div align="center">
  <a href="https://github.com/nnajko/spotify-quiz">
    <img src="static/logo.webp" alt="Logo" width="80" height="80">
  </a>

<h3 align="center">Quizlas Frontend</h3>

  <p align="center">
    A SvelteKit application for creating and playing music trivia quizzes built from public Spotify playlists with AI-generated questions and iTunes 30-second song previews. No Spotify login required for end users.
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
    <li><a href="#project-structure">Project Structure</a></li>
    <li><a href="#routes">Routes</a></li>
    <li><a href="#play-modes">Play Modes</a></li>
    <li><a href="#spotify-integration">Spotify Integration</a></li>
    <li><a href="#internationalization">Internationalization</a></li>
    <li><a href="#environment-variables">Environment Variables</a></li>
    <li><a href="#deployment">Deployment</a></li>
    <li><a href="#contributing">Contributing</a></li>
    <li><a href="#license">License</a></li>
  </ol>
</details>

<!-- ABOUT THE PROJECT -->
## About The Project

Quizlas is a music trivia platform where users paste a public Spotify playlist URL and the backend generates an AI-powered quiz from its tracks. Quizzes can be played solo with automatic scoring or hosted for groups with manual pacing. Songs are previewed via 30-second iTunes clips with an "Open in Spotify" deep link for the full track. The platform includes a credit-based system for quiz generation, an admin panel for content moderation, and SEO-optimized public quiz browsing. End users never authenticate with Spotify.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

### Built With

* [![Svelte][Svelte.dev]][Svelte-url] - Svelte 5 with runes for reactive state
* [SvelteKit 2.x](https://kit.svelte.dev/) - Full-stack web framework
* [TailwindCSS v4](https://tailwindcss.com/) - Utility-first CSS (CSS-first configuration)
* [shadcn-svelte](https://www.shadcn-svelte.com/) - UI component library (bits-ui)
* [TypeScript](https://www.typescriptlang.org/) - Type safety
* [svelte-i18n](https://github.com/kaisermann/svelte-i18n) - Internationalization (EN/SV)
* [Vite 7](https://vitejs.dev/) - Build tool

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- GETTING STARTED -->
## Getting Started

To get a local copy up and running follow these steps.

### Prerequisites

- Node.js 22+
- pnpm (recommended)
- Backend API running (see [backend README](https://github.com/nnajko/spotify-quiz))

### Installation

1. Clone the repo
   ```sh
   git clone https://github.com/nnajko/spotify-quiz.git
   ```
2. Install dependencies
   ```sh
   pnpm install
   ```
3. Create a `.env` file based on the example
   ```env
   PUBLIC_API_URL=http://localhost:8080
   PUBLIC_GA_MEASUREMENT_ID=your_ga4_measurement_id (optional)
   ```
   Note: no Spotify client ID is needed in the frontend — Spotify access is server-side only and lives in the backend's `appsettings.json`.
4. Run the development server
   ```sh
   pnpm dev
   ```
   The app will be available at `https://localhost:5173` (HTTPS via `@vitejs/plugin-basic-ssl`)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- FEATURES -->
## Features

- **Public Playlist Import** - Paste any public Spotify playlist link; the backend resolves it via Client Credentials and builds a quiz
- **AI-Powered Quiz Generation** - Automatically generate trivia questions using Google Gemini AI
- **Quiz Cover Images** - Each quiz gets a cover image from Unsplash, displayed across the app
- **Credit System** - Purchase credits via Stripe to generate quizzes (1 free credit on registration)
- **Public Quiz Sharing** - Share quizzes with anyone via a simple link (no account required to play)
- **Play Modes** - Solo mode with automatic scoring or Host mode for groups
- **Track Previews** - 30-second clips from iTunes Search API plus an "Open in Spotify" link for the full track — no Spotify Premium required
- **Internationalization** - Full support for English and Swedish
- **Artist Guessing** - Each question includes guessing the song's artist with fuzzy matching
- **Admin Panel** - Full CRUD management for users, quizzes, songs, questions, sections, and contact messages
- **Explore Page** - Browse and discover public quizzes
- **SEO** - Dynamic Open Graph images, JSON-LD structured data, dynamic sitemap
- **Analytics** - Google Analytics 4 with GDPR-compliant cookie consent
- **Contact Form** - Public contact form with email notifications
- **Dark/Light Mode** - Supports system theme preferences
- **Responsive Design** - Works on desktop and mobile devices

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- PROJECT STRUCTURE -->
## Project Structure

```
src/
├── lib/
│   ├── analytics/                  # Google Analytics 4 integration
│   │   ├── index.ts
│   │   └── gtag.ts                 # GA4 with cookie consent
│   ├── api/                        # API client layer
│   │   ├── index.ts                # Barrel exports
│   │   ├── client.ts               # Base fetch wrapper with JWT handling
│   │   ├── auth.ts                 # Authentication endpoints
│   │   ├── songs.ts                # Songs CRUD operations
│   │   ├── quizzes.ts              # Quizzes CRUD + generation + publication
│   │   ├── questions.ts            # Questions CRUD operations
│   │   ├── sections.ts             # Sections CRUD operations
│   │   ├── admin.ts                # Admin panel API (users, credits, approvals, messages)
│   │   ├── contact.ts              # Contact form submission
│   │   ├── payments.ts             # Stripe payment packages + checkout
│   │   └── credits.ts              # User credits retrieval
│   ├── stores/
│   │   ├── auth.svelte.ts          # Authentication state (Svelte 5 runes)
│   │   └── credits.svelte.ts       # Credits reactive store
│   ├── components/
│   │   ├── ui/                     # shadcn-svelte components (17 component sets)
│   │   ├── app/                    # Application-specific components
│   │   │   ├── Navbar.svelte
│   │   │   ├── PreviewPlayer.svelte # iTunes 30s preview + Open in Spotify deep link
│   │   │   ├── LanguageSwitcher.svelte
│   │   │   ├── Footer.svelte       # Footer with navigation + legal links
│   │   │   └── CookieConsent.svelte # GDPR cookie consent banner
│   │   ├── admin/                  # Admin components
│   │   │   └── AdminNavbar.svelte
│   │   └── seo/                    # SEO components
│   │       ├── SEO.svelte          # Meta tags, Open Graph, canonical URLs
│   │       └── JsonLd.svelte       # Structured data / JSON-LD
│   ├── i18n/                       # Internationalization
│   │   ├── index.ts                # i18n configuration
│   │   ├── en.json                 # English translations
│   │   └── sv.json                 # Swedish translations
│   ├── types/
│   │   └── api.ts                  # TypeScript interfaces for API
│   └── utils/
│       ├── fuzzy-match.ts          # Levenshtein distance for artist matching
│       ├── date-format.ts          # Localized date/time formatting
│       └── relative-time.ts        # Relative time formatting ("2 hours ago")
├── routes/
│   ├── +layout.svelte              # Root layout with i18n init
│   ├── +page.svelte                # Landing page
│   ├── +page.server.ts             # SSR data loading for public quizzes
│   ├── (auth)/                     # Authentication routes (public)
│   │   ├── login/
│   │   └── register/
│   ├── (app)/                      # Protected routes (requires auth)
│   │   ├── +layout.svelte          # Auth guard + navigation
│   │   ├── dashboard/
│   │   ├── quizzes/
│   │   │   ├── +page.svelte        # Quiz list
│   │   │   ├── new/                # Quiz builder wizard
│   │   │   └── [id]/               # Quiz detail
│   │   ├── credits/                # Credits management
│   │   │   ├── +page.svelte        # Buy credits
│   │   │   ├── success/            # Payment success
│   │   │   └── cancel/             # Payment cancellation
│   │   └── spotify/
│   │       └── callback/           # OAuth callback handler
│   ├── admin/                      # Admin panel (requires admin role)
│   │   ├── +layout.svelte          # Admin auth guard
│   │   ├── +page.svelte            # Admin dashboard (6 quick links with entity counts)
│   │   ├── users/                  # User management (list, create, edit, role change)
│   │   ├── quizzes/                # Unified quiz management (paginated, search, status filter, approve/reject/unpublish)
│   │   ├── songs/                  # Song management (list, search, add by Spotify ID, edit, delete)
│   │   ├── questions/              # Question management (list, search, create with song selector, edit, delete)
│   │   ├── sections/               # Section management (list, search, create, edit, delete)
│   │   └── messages/               # Contact messages
│   ├── explore/                    # Browse public quizzes
│   ├── quiz/[quizId]/              # Quiz mode selection (solo/host)
│   ├── play/[quizId]/              # Solo play mode
│   │   └── results/                # Score and review
│   ├── host/[quizId]/              # Host mode for groups
│   │   └── summary/                # All answers review
│   ├── contact/                    # Contact form
│   ├── privacy/                    # Privacy policy
│   ├── terms/                      # Terms of service
│   ├── og/+server.ts               # Dynamic OG image generation
│   └── sitemap.xml/+server.ts      # Dynamic sitemap
└── app.html                        # HTML template
```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- ROUTES -->
## Routes

### Public Routes

| Route | Description |
|-------|-------------|
| `/` | Landing page with public quizzes |
| `/login` | User login |
| `/register` | User registration |
| `/explore` | Browse and discover public quizzes |
| `/quiz/[quizId]` | Quiz mode selection (solo or host) |
| `/play/[quizId]` | Play quiz solo |
| `/play/[quizId]/results` | Solo mode results |
| `/host/[quizId]` | Host quiz for a group |
| `/host/[quizId]/summary` | Host mode answer summary |
| `/contact` | Contact form |
| `/privacy` | Privacy policy |
| `/terms` | Terms of service |
| `/og` | Dynamic Open Graph image generation |
| `/sitemap.xml` | Dynamic sitemap |

### Protected Routes (requires authentication)

| Route | Description |
|-------|-------------|
| `/dashboard` | User dashboard |
| `/quizzes` | List and manage quizzes |
| `/quizzes/new` | Create a new quiz |
| `/quizzes/[id]` | View quiz details |
| `/credits` | Manage and purchase credits |
| `/credits/success` | Stripe payment success |
| `/credits/cancel` | Stripe payment cancellation |

### Admin Routes (requires admin role)

| Route | Description |
|-------|-------------|
| `/admin` | Admin dashboard (6 quick links with entity counts) |
| `/admin/users` | User management (list, create, edit, role change) |
| `/admin/quizzes` | Unified quiz management (server-side paginated, search, status filter, approve/reject/unpublish) |
| `/admin/songs` | Song management (list, search, add by Spotify ID, edit, delete) |
| `/admin/questions` | Question management (list, search, create with song selector, edit, delete) |
| `/admin/sections` | Section management (list, search, create, edit, delete) |
| `/admin/messages` | Contact message management |

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- PLAY MODES -->
## Play Modes

### Solo Mode (`/play/[quizId]`)

- Answer questions yourself
- Guess both the answer AND the artist for each question
- Artist matching uses fuzzy matching (80% similarity threshold)
- Automatic scoring: 1 point for answer + 1 point for artist
- Results page shows breakdown and review

### Host Mode (`/host/[quizId]`)

- Control the quiz for a group of participants
- Participants write answers on paper
- Playback: 30-second iTunes preview clip + "Open in Spotify" deep link for full track
- Manual pacing: "Reveal Answer" -> "Next Question"
- Summary page shows all questions with correct answers and replay

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- SPOTIFY INTEGRATION -->
## Spotify Integration

The frontend does not authenticate with Spotify. The user pastes a link to a public Spotify playlist; the backend (Client Credentials flow) resolves the playlist and persists the resulting song metadata.

### Track Previews

During quiz playback the `PreviewPlayer` component plays a 30-second MP3 clip sourced from Apple's iTunes Search API (the URL is fetched server-side at quiz creation time and stored on the `Song` row). Each track also renders an "Open in Spotify" deep link (`https://open.spotify.com/track/{id}`) for users who want to hear the full track in Spotify.

If iTunes has no preview for a track, the player falls back to just the deep-link button.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- INTERNATIONALIZATION -->
## Internationalization

The app supports English and Swedish. Language is:

1. Auto-detected from browser preferences
2. Stored in `localStorage` for persistence
3. Switchable via the language dropdown in the navbar

### Adding a New Language

1. Create `src/lib/i18n/{locale}.json` with translations
2. Update `src/lib/i18n/index.ts` to register the new locale
3. Add the language option to `LanguageSwitcher.svelte`

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- ENVIRONMENT VARIABLES -->
## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `PUBLIC_API_URL` | Backend API base URL | Yes |
| `PUBLIC_GA_MEASUREMENT_ID` | Google Analytics 4 Measurement ID | No |

## Available Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start development server (HTTPS) |
| `pnpm build` | Build for production |
| `pnpm preview` | Preview production build |
| `pnpm check` | Run svelte-check for type errors |
| `pnpm check:watch` | Run svelte-check in watch mode |

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- DEPLOYMENT -->
## Deployment

### Docker

The project includes a multi-stage Dockerfile using `node:22-alpine`:

```bash
# Build the Docker image
docker build -t quizlas-frontend .

# Run the container
docker run -p 3000:3000 quizlas-frontend
```

The container runs on port 3000 via `node build` using `@sveltejs/adapter-node`.

### Build for Production

```bash
pnpm build
```

The project uses `@sveltejs/adapter-node` for production deployments.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- CONTRIBUTING -->
## Contributing

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Run `pnpm check` to verify no type errors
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
