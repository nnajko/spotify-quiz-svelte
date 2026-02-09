# AI Agent Guidelines for Quizlas Frontend

This document provides context and guidelines for AI coding assistants working on this codebase.

## Project Overview

This is a SvelteKit frontend for Quizlas (https://www.quizlas.se), a Spotify Quiz application. Users can:
1. Connect their Spotify account
2. Import playlists
3. Generate AI-powered trivia quizzes (using credits)
4. Share quizzes for others to play (solo or host mode)
5. Browse and discover public quizzes
6. Purchase credits via Stripe for quiz generation

Quizzes include cover images fetched from Unsplash, displayed throughout the app (explore page, quiz mode selection, user quizzes, landing page, admin panel, and OG images).

The app also includes a full admin panel with CRUD management for users, quizzes, songs, questions, sections, and contact messages.

## Key Technologies

- **SvelteKit 2.x** with **Svelte 5** (uses runes: `$state`, `$derived`, `$effect`)
- **TailwindCSS v4** (CSS-first configuration, no `tailwind.config.*` file)
- **shadcn-svelte** for UI components (bits-ui)
- **svelte-i18n** for internationalization (English + Swedish)
- **TypeScript** for type safety
- **Vite 7** with `@vitejs/plugin-basic-ssl` for HTTPS dev server
- **`@sveltejs/adapter-node`** for production (Node.js deployment)

## Important Patterns

### Svelte 5 Runes

This project uses Svelte 5 runes for reactivity. Do NOT use legacy `let` declarations for reactive state:

```typescript
// CORRECT - Svelte 5 runes
let count = $state(0);
let doubled = $derived(count * 2);

// INCORRECT - Legacy Svelte 4 syntax
let count = 0; // Not reactive in components
$: doubled = count * 2; // Deprecated
```

### Internationalization (i18n)

All user-facing strings should use the `$t()` function:

```svelte
<script>
  import { t } from '$lib/i18n';
</script>

<h1>{$t('page.title')}</h1>
<p>{$t('page.greeting', { values: { name: user.name } })}</p>
```

Translation files are in `src/lib/i18n/`:
- `en.json` - English (default)
- `sv.json` - Swedish

When adding new strings:
1. Add the key to both `en.json` and `sv.json`
2. Use nested objects for organization (e.g., `page.section.key`)
3. Use ICU message format for pluralization and interpolation

### State Management

Authentication state is managed via `src/lib/stores/auth.svelte.ts`:

```typescript
import { auth } from '$lib/stores/auth.svelte';

// Access state
auth.user              // Current user or null
auth.isAuthenticated   // Boolean
auth.isLoading         // Boolean
auth.isAdmin           // Boolean (checks user role)

// Actions
await auth.login({ email, password });
await auth.register({ email, firstName, lastName, password });
await auth.logout();
```

Spotify player state is managed via `src/lib/stores/spotify-player.svelte.ts`:

```typescript
import { spotifyPlayer } from '$lib/stores/spotify-player.svelte';

// State
spotifyPlayer.isConnected   // SDK connected and ready
spotifyPlayer.isPlaying     // Currently playing
spotifyPlayer.currentTrack  // Current track info

// Actions
await spotifyPlayer.initialize();
await spotifyPlayer.playTrack(trackId);
await spotifyPlayer.pause();
```

Credits state is managed via `src/lib/stores/credits.svelte.ts`:

```typescript
import { credits } from '$lib/stores/credits.svelte';

// State
credits.balance   // Current credit balance
credits.isLoading // Loading state

// Actions
await credits.refresh();
```

### Spotify Token Management

Spotify tokens are stored in `localStorage` with automatic refresh:

```typescript
import { 
  isSpotifyConnected,      // Check if token exists
  getValidAccessToken,     // Get token (auto-refreshes if needed)
  initiateSpotifyAuth,     // Start OAuth flow
  disconnectSpotify        // Clear tokens
} from '$lib/api/spotify';

// Always use getValidAccessToken() for API calls - it handles refresh
const token = await getValidAccessToken();
```

Token data structure in localStorage (`spotify_token_data`):
```typescript
{
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // Unix timestamp in ms
}
```

### API Client

All API calls go through the typed client in `src/lib/api/`:

```typescript
import { getSongs, addSong } from '$lib/api/songs';

// Returns Result<T> = { success: true, data: T } | { success: false, error: ApiError }
const result = await getSongs();
if (result.success) {
  console.log(result.data); // Song[]
} else {
  console.error(result.error.message);
}
```

### Component Imports

shadcn-svelte components use namespace imports for compound components:

```svelte
<script>
  import { Button } from '$lib/components/ui/button';
  import * as Card from '$lib/components/ui/card';
  import * as Dialog from '$lib/components/ui/dialog';
</script>

<Card.Root>
  <Card.Header>
    <Card.Title>Title</Card.Title>
  </Card.Header>
  <Card.Content>Content</Card.Content>
</Card.Root>
```

Available shadcn-svelte UI components: `alert`, `avatar`, `badge`, `button`, `card`, `dialog`, `dropdown-menu`, `input`, `label`, `select`, `separator`, `sheet`, `skeleton`, `sonner`, `table`, `tabs`, `textarea`.

### Route Groups

- `(auth)` - Public authentication pages (login, register)
- `(app)` - Protected pages requiring authentication (dashboard, quizzes, credits, spotify callback)
- `admin/` - Admin-only pages with full CRUD management (requires `auth.isAdmin`): users, quizzes, songs, questions, sections, messages
- `quiz/` - Quiz mode selection (public)
- `play/` - Solo quiz player (public)
- `host/` - Host mode for groups (public)
- `explore/` - Public quiz browsing
- `contact/` - Contact form (public)
- `privacy/`, `terms/` - Legal pages (public)

### SEO Components

Use the SEO components for all pages:

```svelte
<script>
  import { SEO, JsonLd } from '$lib/components/seo';
</script>

<SEO
  title="Page Title"
  description="Page description"
  url="https://www.quizlas.se/page"
/>
```

### Analytics

Google Analytics 4 is integrated with cookie consent:

```typescript
import { trackEvent } from '$lib/analytics';

// Events are only sent if user has accepted cookies
trackEvent('quiz_started', { quiz_id: quizId });
```

## File Naming Conventions

- Components: `PascalCase.svelte`
- Routes: `+page.svelte`, `+layout.svelte`, `+server.ts`, `+page.server.ts`
- Stores: `*.svelte.ts` (required for Svelte 5 runes in .ts files)
- Types: `*.ts`
- Translations: `{locale}.json`

## Key Files Reference

| File | Purpose |
|------|---------|
| `src/lib/api/client.ts` | Base fetch wrapper with JWT handling |
| `src/lib/api/spotify.ts` | Spotify OAuth, token refresh, API calls |
| `src/lib/api/admin.ts` | Admin panel API (users, credits, approvals, messages, getAllQuizzes, createUser, updateUser) |
| `src/lib/api/sections.ts` | Sections CRUD (including createSection, deleteSection) |
| `src/lib/api/payments.ts` | Stripe payment packages + checkout |
| `src/lib/api/credits.ts` | User credits retrieval |
| `src/lib/api/contact.ts` | Contact form submission |
| `src/lib/stores/spotify-player.svelte.ts` | Web Playback SDK state |
| `src/lib/stores/auth.svelte.ts` | User authentication state (includes admin role) |
| `src/lib/stores/credits.svelte.ts` | Credits reactive store |
| `src/lib/i18n/index.ts` | i18n configuration |
| `src/lib/utils/fuzzy-match.ts` | Levenshtein distance for artist matching |
| `src/lib/utils/date-format.ts` | Localized date/time formatting |
| `src/lib/utils/relative-time.ts` | Relative time formatting |
| `src/lib/analytics/gtag.ts` | GA4 integration with consent |
| `src/lib/components/seo/SEO.svelte` | Meta tags, Open Graph, canonical URLs |
| `src/lib/components/seo/JsonLd.svelte` | Structured data / JSON-LD |
| `src/lib/components/app/CookieConsent.svelte` | GDPR cookie consent banner |
| `src/lib/components/app/Footer.svelte` | Footer with navigation + legal links |
| `src/routes/quiz/[quizId]/+page.svelte` | Mode selection (solo/host) |
| `src/routes/play/[quizId]/+page.svelte` | Solo play mode |
| `src/routes/host/[quizId]/+page.svelte` | Host mode |
| `src/lib/types/api.ts` | TypeScript interfaces (includes AdminQuizSummary, AllQuizzesResponse, GetAllQuizzesParams; PublicQuizSummary, Quiz, AdminQuizSummary, PendingApprovalQuiz include cover image fields) |
| `src/routes/admin/+layout.svelte` | Admin auth guard (checks auth.isAdmin) |
| `src/routes/admin/+page.svelte` | Admin dashboard (6 quick links: Users, Quizzes, Songs, Questions, Sections, Messages with entity counts) |
| `src/routes/admin/songs/+page.svelte` | Full CRUD for songs (list, search, add by Spotify ID, edit, delete) |
| `src/routes/admin/questions/+page.svelte` | Full CRUD for questions (list, search, create with song selector, edit, delete) |
| `src/routes/admin/sections/+page.svelte` | Full CRUD for sections (list, search, create, edit, delete) |
| `src/routes/admin/quizzes/+page.svelte` | Unified quiz management (server-side paginated, search + status filter, approve/reject/unpublish) |
| `src/lib/components/admin/AdminNavbar.svelte` | Admin navbar (polls unread messages only, no pending approval polling) |
| `src/routes/og/+server.ts` | Dynamic OG image generation (accepts optional `image` query param for quiz cover image background) |
| `src/routes/sitemap.xml/+server.ts` | Dynamic sitemap |

## Common Tasks

### Adding a New Protected Route

1. Create directory under `src/routes/(app)/`
2. Add `+page.svelte`
3. The `(app)/+layout.svelte` handles auth guard automatically

### Adding a New Public Route

1. Create directory under `src/routes/`
2. Add `+page.svelte`
3. No auth guard needed

### Adding a New Admin Route

1. Create directory under `src/routes/admin/`
2. Add `+page.svelte`
3. The `admin/+layout.svelte` handles admin role check automatically

### Adding a New API Endpoint

1. Add types to `src/lib/types/api.ts`
2. Create or update file in `src/lib/api/`
3. Use the `api` helper from `client.ts`:

```typescript
export async function getMyResource(id: string): Promise<Result<MyResource>> {
  return api.get<MyResource>(`/api/my-resource/${id}`);
}
```

4. Export from `src/lib/api/index.ts` if needed

### Adding a shadcn Component

```bash
npx shadcn-svelte@latest add <component-name>
```

Components are installed to `src/lib/components/ui/`.

### Adding Translations

1. Add keys to `src/lib/i18n/en.json`
2. Add corresponding keys to `src/lib/i18n/sv.json`
3. Use `$t('key.path')` in components

### Toast Notifications

Use `svelte-sonner` for toasts:

```typescript
import { toast } from 'svelte-sonner';

toast.success('Operation completed');
toast.error('Something went wrong', { description: 'Details here' });
```

### Cleanup on Page Navigation

When a page uses Spotify playback, add cleanup:

```svelte
<script>
  import { onDestroy } from 'svelte';
  import { spotifyPlayer } from '$lib/stores/spotify-player.svelte';

  onDestroy(() => {
    if (spotifyPlayer.isPlaying) {
      spotifyPlayer.pause();
    }
  });
</script>
```

## Quiz System Architecture

### Answer Format

Each question requires two answers stored together:

```typescript
type QuestionAnswer = {
  answer: string;   // Answer to the quiz question
  artist: string;   // Artist guess for the song
};

// Stored in Map<questionId, QuestionAnswer>
// Persisted to sessionStorage for results page
```

### Scoring

- Each question worth 2 points (1 for answer, 1 for artist)
- Answer matching: exact match (case-insensitive)
- Artist matching: fuzzy match with 80% similarity threshold (Levenshtein distance)

### Play Modes

**Solo Mode** (`/play/[quizId]`):
- User types answers
- Automatic scoring with fuzzy matching
- Results page with breakdown

**Host Mode** (`/host/[quizId]`):
- Host controls playback and pacing
- Participants write on paper
- No automatic scoring
- Summary page with all answers

### Playback Modes (Host)

1. **Premium** (`playbackMode = 'premium'`):
   - Uses Web Playback SDK
   - Streams in browser
   - Requires Spotify Premium

2. **Links** (`playbackMode = 'links'`):
   - Opens `spotify:track:ID` URI
   - Launches Spotify app
   - Works for all users

### Quiz Publication Workflow

Quizzes go through a publication workflow:
1. **Draft** - Initial state, only visible to owner
2. **PendingApproval** - Submitted for admin review
3. **Approved** - Publicly visible on explore page
4. **Rejected** - Rejected by admin (with reason)

Users can submit/withdraw quizzes. Admins can approve/reject/unpublish via the admin panel.

### Credit System

- Quiz generation requires 1 credit
- New users receive 1 free credit on registration
- Additional credits can be purchased via Stripe
- Credit packages: single (1), pack5 (5), pack10 (10)
- Rate limit: 30 minutes between quiz generations

## Backend API Reference

The backend is an ASP.NET Core API at `PUBLIC_API_URL`. Key endpoints:

### Authentication & Users

| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `/api/users` | POST | No | Register new user |
| `/api/users/login` | POST | No | Login, returns tokens |
| `/api/users/refresh-token` | POST | No | Refresh access token |
| `/api/users/logout` | POST | Yes | Revoke refresh token |
| `/api/users/change-password` | PUT | Yes | Change password |
| `/api/users/me` | DELETE | Yes | Delete own account |

### Content

| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `/api/songs` | GET/POST | Admin | List/add songs (admin management only) |
| `/api/quizzes` | GET | Yes | List user's quizzes |
| `/api/quizzes/generate` | POST | Yes | Start quiz generation (costs 1 credit) |
| `/api/quizzes/{id}/public` | GET | No | Get quiz for playing |
| `/api/quizzes/public` | GET | No | Paginated public quizzes with search |
| `/api/quizzes/{id}/submit` | POST | Yes | Submit quiz for approval |
| `/api/quizzes/{id}/withdraw` | POST | Yes | Withdraw quiz submission |
| `/api/sections` | GET | Yes | List sections |
| `/api/sections/{id}` | GET/PUT | Yes | Get/update section |

### Credits & Payments

| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `/api/credits` | GET | Yes | Get user credit balance |
| `/api/payments/packages` | GET | No | List credit packages |
| `/api/payments/checkout` | POST | Yes | Create Stripe checkout session |

### Contact

| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `/api/contact` | POST | No | Submit contact message |

### Admin

| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `/api/admin/users/{id}/role` | POST | Admin | Change user role |
| `/api/admin/credits/grant` | POST | Admin | Grant credit to user |
| `/api/admin/credits/adjust` | POST | Admin | Adjust user credits |
| `/api/admin/quizzes` | GET | Admin | All quizzes (paginated, search, status filter) |
| `/api/admin/quizzes/pending-approval` | GET | Admin | Quizzes awaiting approval |
| `/api/admin/quizzes/{id}/approve` | POST | Admin | Approve quiz |
| `/api/admin/quizzes/{id}/reject` | POST | Admin | Reject quiz |
| `/api/admin/quizzes/{id}/unpublish` | POST | Admin | Unpublish quiz |
| `/api/admin/contact-messages` | GET | Admin | Paginated contact messages |
| `/api/admin/contact-messages/{id}/read` | POST | Admin | Mark message as read |
| `/api/admin/contact-messages/{id}` | DELETE | Admin | Delete message |

## Testing Guidelines

Currently no test framework is configured. When adding tests:

1. Use Vitest for unit tests
2. Use Playwright for E2E tests
3. Test API client functions with mocked fetch
4. Test stores by checking state after actions

## Performance Considerations

- Images from Spotify are external URLs - consider lazy loading for lists
- The API client automatically handles token refresh - no manual intervention needed
- Quiz generation is async (background job) - poll for status
- Spotify SDK loads on demand, not on page load
- SSR is disabled for `(app)` routes via `export const ssr = false` in `+layout.ts`

## Security Notes

- Never expose `SPOTIFY_CLIENT_SECRET` (not needed for PKCE flow)
- JWT tokens are stored in localStorage - acceptable for this use case
- Spotify tokens are stored in localStorage with refresh token
- Always validate user input before API calls
- Cookie consent required before GA4 tracking

## Common Pitfalls

1. **Forgetting `$state()`**: Plain `let` declarations aren't reactive in Svelte 5
2. **Wrong imports for shadcn**: Use namespace imports for compound components
3. **Auth guard bypass**: Always use the `(app)` route group for protected pages
4. **Admin guard**: Always use the `admin/` route group for admin pages
5. **API error handling**: Always check `result.success` before accessing `result.data`
6. **Missing translations**: Add to BOTH `en.json` and `sv.json`
7. **Spotify token expiry**: Use `getValidAccessToken()` - it auto-refreshes
8. **Forgetting cleanup**: Add `onDestroy` to pause music when leaving quiz pages
9. **Hardcoded strings**: Use `$t()` for all user-facing text
10. **TailwindCSS v4**: No `tailwind.config.*` - styles are configured in `src/routes/layout.css`
11. **HTTPS in dev**: Dev server uses HTTPS via `@vitejs/plugin-basic-ssl`

## Code Style

- Use TypeScript for all new code
- Prefer `const` over `let` when possible
- Use descriptive variable names
- Keep components focused and small
- Extract reusable logic into `$lib/`

## Reference Documentation

- SvelteKit docs: https://kit.svelte.dev/docs
- Svelte 5 docs: https://svelte.dev/docs
- shadcn-svelte: https://www.shadcn-svelte.com/docs
- svelte-i18n: https://github.com/kaisermann/svelte-i18n
- Spotify Web API: https://developer.spotify.com/documentation/web-api
- Spotify Web Playback SDK: https://developer.spotify.com/documentation/web-playback-sdk
- Stripe.js: https://stripe.com/docs/js
