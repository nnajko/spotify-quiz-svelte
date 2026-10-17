<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { t } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import { createParty, getPartyDecades } from '$lib/api/party';
	import { translateError } from '$lib/utils/translate-error';
	import { registerUrl } from '$lib/utils/redirect';
	import { isSpotifyOwnedPlaylist, parsePlaylistId } from '$lib/utils/spotify-playlist';
	import { trackFunnel } from '$lib/analytics';
	import { SEO } from '$lib/components/seo';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import DecadeChips from '$lib/components/party/DecadeChips.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import * as RadioGroup from '$lib/components/ui/radio-group';
	import { Badge } from '$lib/components/ui/badge';
	import type { CreatePartyRequest, PartyDecades } from '$lib/types/api';
	import { ChevronDown, ListMusic, Loader2, PartyPopper, SlidersHorizontal, Smartphone, Sparkles, Tv } from '@lucide/svelte';

	type Mode = 'party' | 'ai';
	type Length = NonNullable<CreatePartyRequest['length']>;
	const LENGTHS: Length[] = ['Short', 'Medium', 'Long'];

	// Library party (the default): random songs from the whole library, optionally one decade
	let decades = $state<PartyDecades | null>(null);
	let decade = $state<number | null>(null);
	let length = $state<Length>('Medium');
	/** Length is a default (Mellan) behind "Anpassa"; only the decade is chosen up front. */
	let showCustomize = $state(false);

	// Own playlist (secondary): paste a link, then choose party or AI questions
	let showPlaylist = $state(false);
	let playlistUrl = $state('');
	/** The validated link the mode choice is shown for; null while the paste form is shown. */
	let chosenUrl = $state<string | null>(null);
	let mode = $state<Mode>('party');

	let error = $state<string | null>(null);
	let isStarting = $state(false);
	/** Play the started party solo (/play/{id}/party) instead of hosting it. */
	let solo = false;

	const parsedId = $derived(parsePlaylistId(playlistUrl));
	const ownedBySpotify = $derived(parsedId !== null && isSpotifyOwnedPlaylist(parsedId));

	onMount(() => {
		void getPartyDecades().then((result) => {
			if (result.success) decades = result.data;
		});

		const params = page.url.searchParams;
		const startNow = params.get('start') === '1';
		// ?solo=1 (from the play page): play the party yourself in the browser instead of hosting it
		solo = params.get('solo') === '1';
		// ?own=1 (from the create page): open the own-playlist section straight away
		if (params.get('own') === '1') showPlaylist = true;
		const playlistParam = params.get('playlist');
		const decadeParam = Number(params.get('decade'));
		if (Number.isInteger(decadeParam) && decadeParam % 10 === 0 && decadeParam >= 1900) decade = decadeParam;
		const lengthParam = params.get('length');
		if (lengthParam && (LENGTHS as string[]).includes(lengthParam)) length = lengthParam as Length;

		if (playlistParam) {
			showPlaylist = true;
			playlistUrl = playlistParam;
			// ?start=1: party was already chosen (landing page or back from signup). Otherwise show the choice.
			if (startNow) void start({ playlistUrl: playlistParam.trim() });
			else choose(playlistParam);
		} else if (startNow) {
			void start({ decade, length });
		}
	});

	function validate(url: string): boolean {
		error = null;
		const id = parsePlaylistId(url);
		if (!id) {
			error = $t('party.errors.invalidLink');
			return false;
		}
		if (isSpotifyOwnedPlaylist(id)) {
			error = $t('party.errors.spotifyOwned');
			return false;
		}
		return true;
	}

	/** A valid link moves on to the mode choice (party is preselected). */
	function choose(url: string) {
		if (validate(url)) chosenUrl = url.trim();
	}

	function submitPlaylist(event: SubmitEvent) {
		event.preventDefault();
		choose(playlistUrl);
	}

	function confirmChoice(event: SubmitEvent) {
		event.preventDefault();
		if (!chosenUrl) return;
		trackFunnel('party_choice', { mode });
		if (mode === 'party') {
			void start({ playlistUrl: chosenUrl });
			return;
		}
		// AI questions: the normal create flow with the playlist prefilled (it asks for sign-in itself)
		const createPath = `/quizzes/new?playlist=${encodeURIComponent(chosenUrl)}`;
		goto(auth.isAuthenticated ? createPath : registerUrl(createPath));
	}

	function startLibrary(event: SubmitEvent) {
		event.preventDefault();
		void start({ decade, length });
	}

	/** Where signup should come back to, so the party starts with the same choices. */
	function returnPath(request: CreatePartyRequest): string {
		if (request.playlistUrl) return `/party?playlist=${encodeURIComponent(request.playlistUrl)}&start=1`;
		const query = new URLSearchParams({ start: '1', length: request.length ?? 'Medium' });
		if (request.decade) query.set('decade', String(request.decade));
		if (solo) query.set('solo', '1');
		return `/party?${query}`;
	}

	/**
	 * Makes sure the user is signed in (party is free but needs an account; the choices are kept
	 * through signup), creates the party and opens the host screen straight on the join QR code.
	 */
	async function start(request: CreatePartyRequest) {
		if (request.playlistUrl && !validate(request.playlistUrl)) return;

		isStarting = true;
		error = null;
		await auth.whenReady();
		if (!auth.isAuthenticated) {
			goto(registerUrl(returnPath(request)), { replaceState: true });
			return;
		}

		const result = await createParty(request);
		if (!result.success) {
			error = translateError(result.error);
			isStarting = false;
			chosenUrl = null;
			return;
		}

		trackFunnel('party_start', {
			source: request.playlistUrl ? 'playlist' : 'library',
			decade: request.decade ?? 'all',
			reused: result.data.reused,
			songs: result.data.songCount
		});
		goto(solo ? `/play/${result.data.quizId}/party` : `/host/${result.data.quizId}?mode=phones`, { replaceState: true });
	}
</script>

<SEO title={$t('party.seo.title')} description={$t('party.seo.description')} url="/party" />

<div class="flex min-h-screen flex-col">
<Navbar />
<main id="main-content" class="container max-w-2xl flex-1 py-10">
	{#if isStarting}
		<div class="flex flex-col items-center gap-4 py-16 text-center" role="status">
			<Loader2 class="size-12 animate-spin text-primary" aria-hidden="true" />
			<p class="text-xl font-semibold">{$t('party.starting')}</p>
			<p class="text-muted-foreground">{$t('party.startingHint')}</p>
		</div>
	{:else}
		<div class="mb-8 text-center">
			<div class="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-primary/15">
				<PartyPopper class="size-8 text-primary" aria-hidden="true" />
			</div>
			<h1 class="text-3xl font-extrabold tracking-tight md:text-4xl">{$t('party.title')}</h1>
			<p class="mt-3 text-lg text-muted-foreground">{$t('party.subtitle')}</p>
		</div>

		{#if error}
			<p class="mb-4 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" role="alert">{error}</p>
		{/if}

		<Card.Root>
			<Card.Content class="pt-6">
				<form class="space-y-5" onsubmit={startLibrary}>
					<div class="space-y-2">
						<p id="party-decade-label" class="text-base font-semibold">{$t('party.library.decadeLabel')}</p>
						<DecadeChips {decades} value={decade} onchange={(d) => (decade = d)} label={$t('party.library.decadeLabel')} />
					</div>
					<div class="rounded-lg border">
						<button
							type="button"
							class="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							aria-expanded={showCustomize}
							aria-controls="party-customize-panel"
							onclick={() => (showCustomize = !showCustomize)}
						>
							<SlidersHorizontal class="size-4 shrink-0 text-primary" aria-hidden="true" />
							<span class="font-medium">{$t('party.library.customize')}</span>
							<span class="min-w-0 flex-1 truncate text-muted-foreground">{$t(`party.library.length.${length}`)}</span>
							<ChevronDown class="size-4 shrink-0 text-muted-foreground transition-transform {showCustomize ? 'rotate-180' : ''}" aria-hidden="true" />
						</button>
						{#if showCustomize}
							<div id="party-customize-panel" class="space-y-2 border-t p-3">
								<p id="party-length-label" class="text-sm font-semibold">{$t('party.library.lengthLabel')}</p>
								<div class="grid grid-cols-3 gap-2" role="radiogroup" aria-labelledby="party-length-label">
									{#each LENGTHS as option (option)}
										<button
											type="button"
											role="radio"
											aria-checked={length === option}
											onclick={() => (length = option)}
											class="rounded-lg border-2 px-2 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring {length === option
												? 'border-primary bg-primary/5 font-semibold'
												: 'border-border hover:border-primary/50'}"
										>
											{$t(`party.library.length.${option}`)}
										</button>
									{/each}
								</div>
							</div>
						{/if}
					</div>
					<Button type="submit" size="lg" class="h-12 w-full text-base">
						<PartyPopper class="mr-2 size-5" aria-hidden="true" />{$t('party.library.start')}
					</Button>
					<p class="text-center text-sm text-muted-foreground">{$t('party.free')}</p>
				</form>
			</Card.Content>
		</Card.Root>

		<!-- Own playlist: secondary, behind a disclosure -->
		<div class="mt-6">
			<button
				type="button"
				class="mx-auto flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				aria-expanded={showPlaylist}
				aria-controls="party-playlist-panel"
				onclick={() => (showPlaylist = !showPlaylist)}
			>
				{$t('party.playlist.toggle')}
				<ChevronDown class="size-4 transition-transform {showPlaylist ? 'rotate-180' : ''}" aria-hidden="true" />
			</button>

			{#if showPlaylist}
				<div id="party-playlist-panel" class="mt-4">
					<Card.Root>
						<Card.Content class="pt-6">
							{#if chosenUrl}
								<form class="space-y-4" onsubmit={confirmChoice}>
									<div class="flex items-center justify-between gap-3 text-sm">
										<span class="min-w-0 truncate text-muted-foreground">
											<span class="font-medium text-foreground">{$t('party.choice.playlist')}:</span>
											{chosenUrl}
										</span>
										<button
											type="button"
											class="shrink-0 font-medium text-primary underline-offset-4 hover:underline"
											onclick={() => {
												chosenUrl = null;
												error = null;
											}}
										>
											{$t('party.choice.change')}
										</button>
									</div>
									<p id="party-mode-label" class="text-base font-semibold">{$t('party.choice.title')}</p>
									<RadioGroup.Root
										bind:value={() => mode, (v) => (mode = v as Mode)}
										name="party-mode"
										aria-labelledby="party-mode-label"
										class="grid gap-2"
									>
										{#each [
											{ value: 'party', icon: PartyPopper, key: 'party' },
											{ value: 'ai', icon: ListMusic, key: 'ai' }
										] as option (option.value)}
											<label
												for="party-mode-{option.value}"
												class="flex cursor-pointer items-start gap-3 rounded-lg border-2 p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring {mode ===
												option.value
													? 'border-primary bg-primary/5'
													: 'border-border hover:border-primary/50'}"
											>
												<option.icon class="mt-0.5 size-6 shrink-0 text-primary" aria-hidden="true" />
												<span class="min-w-0 flex-1">
													<span class="flex flex-wrap items-center gap-2">
														<span class="font-semibold">{$t(`party.choice.${option.key}.title`)}</span>
														<Badge variant={option.value === 'party' ? 'default' : 'secondary'} class="text-xs">
															{$t(`party.choice.${option.key}.badge`)}
														</Badge>
													</span>
													<span class="mt-0.5 block text-sm text-muted-foreground">{$t(`party.choice.${option.key}.body`)}</span>
												</span>
												<!-- Visually hidden but focusable; last so it adds no gap before the icon -->
												<RadioGroup.Item value={option.value} id="party-mode-{option.value}" class="sr-only" />
											</label>
										{/each}
									</RadioGroup.Root>
									<Button type="submit" size="lg" class="h-12 w-full text-base">
										<Sparkles class="mr-2 size-5" aria-hidden="true" />
										{mode === 'party' ? $t('party.choice.startParty') : $t('party.choice.continueAi')}
									</Button>
								</form>
							{:else}
								<form class="space-y-4" onsubmit={submitPlaylist}>
									<div class="space-y-2">
										<Label for="party-playlist" class="text-base font-semibold">{$t('party.inputLabel')}</Label>
										<Input
											id="party-playlist"
											bind:value={playlistUrl}
											placeholder="https://open.spotify.com/playlist/…"
											inputmode="url"
											autocomplete="off"
											class="h-12 text-base"
											aria-describedby="party-hint"
										/>
										<p id="party-hint" class="text-sm text-muted-foreground">
											{ownedBySpotify ? $t('party.errors.spotifyOwned') : $t('party.inputHint')}
										</p>
									</div>
									<Button type="submit" size="lg" variant="outline" class="h-12 w-full text-base" disabled={!parsedId || ownedBySpotify}>
										{$t('party.choice.next')}
									</Button>
								</form>
							{/if}
						</Card.Content>
					</Card.Root>
				</div>
			{/if}
		</div>

		<ul class="mt-8 grid gap-3 sm:grid-cols-3 sm:gap-4">
			{#each [
				{ icon: Sparkles, text: 'party.steps.pick' },
				{ icon: Tv, text: 'party.steps.tv' },
				{ icon: Smartphone, text: 'party.steps.phones' }
			] as step (step.text)}
				<li class="flex items-center gap-3 text-sm text-muted-foreground sm:flex-col sm:text-center">
					<span class="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10"><step.icon class="size-5 text-primary" aria-hidden="true" /></span>
					{$t(step.text)}
				</li>
			{/each}
		</ul>
		<p class="mt-6 text-center text-sm text-muted-foreground">
			{$t('party.wantQuestions')}
			<a class="font-medium text-primary underline-offset-4 hover:underline" href="/quizzes/new">{$t('party.wantQuestionsLink')}</a>
		</p>
	{/if}
</main>
<Footer />
</div>
