<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { t } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import { createParty } from '$lib/api/party';
	import { translateError } from '$lib/utils/translate-error';
	import { registerUrl } from '$lib/utils/redirect';
	import { isSpotifyOwnedPlaylist, parsePlaylistId } from '$lib/utils/spotify-playlist';
	import { trackFunnel } from '$lib/analytics';
	import { SEO } from '$lib/components/seo';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import * as RadioGroup from '$lib/components/ui/radio-group';
	import { Badge } from '$lib/components/ui/badge';
	import { ListMusic, Loader2, PartyPopper, Smartphone, Sparkles, Tv } from '@lucide/svelte';

	type Mode = 'party' | 'ai';

	let playlistUrl = $state('');
	/** The validated link the mode choice is shown for; null while the paste form is shown. */
	let chosenUrl = $state<string | null>(null);
	let mode = $state<Mode>('party');
	let error = $state<string | null>(null);
	let isStarting = $state(false);

	const playlistParam = $derived(page.url.searchParams.get('playlist'));
	const parsedId = $derived(parsePlaylistId(playlistUrl));
	const ownedBySpotify = $derived(parsedId !== null && isSpotifyOwnedPlaylist(parsedId));

	onMount(() => {
		if (!playlistParam) return;
		playlistUrl = playlistParam;
		// ?start=1: back from signup after choosing party – start right away. Otherwise show the choice.
		if (page.url.searchParams.get('start') === '1') void start(playlistParam);
		else choose(playlistParam);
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

	function submit(event: SubmitEvent) {
		event.preventDefault();
		choose(playlistUrl);
	}

	function confirmChoice(event: SubmitEvent) {
		event.preventDefault();
		if (!chosenUrl) return;
		trackFunnel('party_choice', { mode });
		if (mode === 'party') {
			void start(chosenUrl);
			return;
		}
		// AI questions: the normal create flow with the playlist prefilled (it asks for sign-in itself)
		const createPath = `/quizzes/new?playlist=${encodeURIComponent(chosenUrl)}`;
		goto(auth.isAuthenticated ? createPath : registerUrl(createPath));
	}

	function changePlaylist() {
		chosenUrl = null;
		error = null;
	}

	/**
	 * Makes sure the user is signed in (party mode is free but needs an account; the playlist is
	 * kept through signup), creates the party and opens the host screen straight on the join QR code.
	 */
	async function start(url: string) {
		if (!validate(url)) return;

		isStarting = true;
		await auth.whenReady();
		if (!auth.isAuthenticated) {
			goto(registerUrl(`/party?playlist=${encodeURIComponent(url.trim())}&start=1`), { replaceState: true });
			return;
		}

		const result = await createParty(url.trim());
		if (!result.success) {
			error = translateError(result.error);
			isStarting = false;
			chosenUrl = null;
			return;
		}

		trackFunnel('party_start', { reused: result.data.reused, songs: result.data.songCount });
		goto(`/host/${result.data.quizId}?mode=phones`, { replaceState: true });
	}
</script>

<SEO title={$t('party.seo.title')} description={$t('party.seo.description')} url="/party" />

<main id="main-content" class="container max-w-2xl py-10">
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

		{#if chosenUrl}
			<Card.Root>
				<Card.Content class="pt-6">
					<form class="space-y-4" onsubmit={confirmChoice}>
						<div class="flex items-center justify-between gap-3 text-sm">
							<span class="min-w-0 truncate text-muted-foreground">
								<span class="font-medium text-foreground">{$t('party.choice.playlist')}:</span>
								{chosenUrl}
							</span>
							<button type="button" class="shrink-0 font-medium text-primary underline-offset-4 hover:underline" onclick={changePlaylist}>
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
						{#if error}
							<p class="text-sm text-destructive" role="alert">{error}</p>
						{/if}
						<Button type="submit" size="lg" class="h-12 w-full text-base">
							<Sparkles class="mr-2 size-5" aria-hidden="true" />
							{mode === 'party' ? $t('party.choice.startParty') : $t('party.choice.continueAi')}
						</Button>
					</form>
				</Card.Content>
			</Card.Root>
		{:else}
		<Card.Root>
			<Card.Content class="pt-6">
				<form class="space-y-4" onsubmit={submit}>
					<div class="space-y-2">
						<Label for="party-playlist" class="text-base font-semibold">{$t('party.inputLabel')}</Label>
						<Input
							id="party-playlist"
							bind:value={playlistUrl}
							placeholder="https://open.spotify.com/playlist/…"
							inputmode="url"
							autocomplete="off"
							class="h-12 text-base"
							aria-invalid={error !== null}
							aria-describedby="party-hint"
						/>
						<p id="party-hint" class="text-sm text-muted-foreground">
							{ownedBySpotify ? $t('party.errors.spotifyOwned') : $t('party.inputHint')}
						</p>
					</div>
					{#if error}
						<p class="text-sm text-destructive" role="alert">{error}</p>
					{/if}
					<Button type="submit" size="lg" class="h-12 w-full text-base" disabled={!parsedId || ownedBySpotify}>
						<Sparkles class="mr-2 size-5" aria-hidden="true" />{$t('party.choice.next')}
					</Button>
					<p class="text-center text-sm text-muted-foreground">{$t('party.free')}</p>
				</form>
			</Card.Content>
		</Card.Root>
		{/if}

		<ul class="mt-8 grid gap-4 sm:grid-cols-3">
			{#each [
				{ icon: Sparkles, text: 'party.steps.paste' },
				{ icon: Tv, text: 'party.steps.tv' },
				{ icon: Smartphone, text: 'party.steps.phones' }
			] as step (step.text)}
				<li class="flex flex-col items-center gap-2 rounded-xl border p-4 text-center text-sm">
					<step.icon class="size-6 text-primary" aria-hidden="true" />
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
