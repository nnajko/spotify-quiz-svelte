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
	import { Loader2, PartyPopper, Smartphone, Sparkles, Tv } from '@lucide/svelte';

	let playlistUrl = $state('');
	let error = $state<string | null>(null);
	let isStarting = $state(false);

	const playlistParam = $derived(page.url.searchParams.get('playlist'));
	const parsedId = $derived(parsePlaylistId(playlistUrl));
	const ownedBySpotify = $derived(parsedId !== null && isSpotifyOwnedPlaylist(parsedId));

	onMount(() => {
		if (playlistParam) {
			playlistUrl = playlistParam;
			void start(playlistParam);
		}
	});

	function submit(event: SubmitEvent) {
		event.preventDefault();
		void start(playlistUrl);
	}

	/**
	 * Validates the link, makes sure the user is signed in (party mode is free but needs an
	 * account; the playlist is kept through signup), creates the party and opens the host screen
	 * straight on the join QR code.
	 */
	async function start(url: string) {
		error = null;
		const id = parsePlaylistId(url);
		if (!id) {
			error = $t('party.errors.invalidLink');
			return;
		}
		if (isSpotifyOwnedPlaylist(id)) {
			error = $t('party.errors.spotifyOwned');
			return;
		}

		isStarting = true;
		await auth.whenReady();
		if (!auth.isAuthenticated) {
			goto(registerUrl(`/party?playlist=${encodeURIComponent(url.trim())}`), { replaceState: true });
			return;
		}

		const result = await createParty(url.trim());
		if (!result.success) {
			error = translateError(result.error);
			isStarting = false;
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
						<Sparkles class="mr-2 size-5" aria-hidden="true" />{$t('party.startButton')}
					</Button>
					<p class="text-center text-sm text-muted-foreground">{$t('party.free')}</p>
				</form>
			</Card.Content>
		</Card.Root>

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
