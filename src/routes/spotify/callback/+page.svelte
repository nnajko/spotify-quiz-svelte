<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { handleSpotifyCallback } from '$lib/api/spotify';
	import { t } from '$lib/i18n';
	import { trackSpotifyConnect } from '$lib/analytics';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import * as Card from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Music, AlertCircle } from '@lucide/svelte';

	let status = $state<'loading' | 'success' | 'error'>('loading');
	let errorMessage = $state('');

	onMount(async () => {
		const code = page.url.searchParams.get('code');
		const error = page.url.searchParams.get('error');

		if (error) {
			status = 'error';
			errorMessage = error === 'access_denied'
				? $t('spotify.callback.error.accessDenied')
				: $t('spotify.callback.error.generic', { values: { error } });
			return;
		}

		if (!code) {
			status = 'error';
			errorMessage = $t('spotify.callback.error.noCode');
			return;
		}

		const success = await handleSpotifyCallback(code);

		if (success) {
			status = 'success';
			trackSpotifyConnect();
			// Redirect to the original page (or quiz builder as fallback)
			const returnUrl = sessionStorage.getItem('spotify_return_url') || '/quizzes/new';
			sessionStorage.removeItem('spotify_return_url');

			setTimeout(() => {
				goto(returnUrl);
			}, 1500);
		} else {
			status = 'error';
			errorMessage = $t('spotify.callback.error.failed');
		}
	});
</script>

<svelte:head>
	<title>{$t('spotify.callback.pageTitle')}</title>
</svelte:head>

<div class="container flex min-h-[calc(100vh-4rem)] items-center justify-center">
	<Card.Root class="w-full max-w-md">
		<Card.Content class="flex flex-col items-center py-12">
			{#if status === 'loading'}
				<div class="flex h-16 w-16 items-center justify-center rounded-full bg-green-500/20 mb-4">
					<Music class="h-8 w-8 text-green-500 animate-pulse" />
				</div>
				<h2 class="text-xl font-semibold mb-2">{$t('spotify.callback.connecting.title')}</h2>
				<p class="text-muted-foreground text-center">
					{$t('spotify.callback.connecting.description')}
				</p>
				<Skeleton class="h-2 w-48 mt-4" />
			{:else if status === 'success'}
				<div class="flex h-16 w-16 items-center justify-center rounded-full bg-green-500/20 mb-4">
					<Music class="h-8 w-8 text-green-500" />
				</div>
				<h2 class="text-xl font-semibold mb-2">{$t('spotify.callback.success.title')}</h2>
				<p class="text-muted-foreground text-center">
					{$t('spotify.callback.success.description')}
				</p>
			{:else}
				<div class="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/20 mb-4">
					<AlertCircle class="h-8 w-8 text-destructive" />
				</div>
				<h2 class="text-xl font-semibold mb-2">{$t('spotify.callback.error.title')}</h2>
				<p class="text-muted-foreground text-center mb-4">
					{errorMessage}
				</p>
				<div class="flex gap-2">
					<Button variant="outline" href="/quizzes/new">{$t('common.goBack')}</Button>
					<Button href="/quizzes/new">{$t('common.tryAgain')}</Button>
				</div>
			{/if}
		</Card.Content>
	</Card.Root>
</div>
