<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import type { HubConnection } from '@microsoft/signalr';
	import { t } from '$lib/i18n';
	import Logo from '$lib/components/brand/Logo.svelte';
	import { auth } from '$lib/stores/auth.svelte';
	import { loginUrl } from '$lib/utils/redirect';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { createGameConnection, ensureStarted, hubErrorKey } from '$lib/live/game-connection';
	import { normalizeTvCode, readActiveHostGame, TV_CODE_PATTERN } from '$lib/live/tv';
	import { CheckCircle2, Loader2, Tv } from '@lucide/svelte';

	type Stage = 'working' | 'paired' | 'noGame' | 'error';

	let stage = $state<Stage>('working');
	let errorKey = $state<string | null>(null);
	let connection: HubConnection | null = null;

	const code = $derived(normalizeTvCode(page.params.code ?? ''));

	onMount(async () => {
		await auth.whenReady();
		if (!auth.isAuthenticated) {
			await goto(loginUrl(), { replaceState: true });
			return;
		}
		if (!TV_CODE_PATTERN.test(code)) {
			errorKey = 'tv.errors.codeNotFound';
			stage = 'error';
			return;
		}

		// Scanning the TV's QR code opens a new tab, so find the host's running game in storage
		const game = readActiveHostGame();
		if (!game) {
			stage = 'noGame';
			return;
		}

		try {
			connection = createGameConnection();
			await ensureStarted(connection);
			await connection.invoke('HostConnect', game.code, game.hostKey);
			await connection.invoke('HostPairTv', code);
			stage = 'paired';
			// Continue on the host screen, which now works as the controller
			setTimeout(() => goto(`/host/${game.quizId}`, { replaceState: true }), 1200);
		} catch (err) {
			errorKey = hubErrorKey(err);
			stage = errorKey === 'live.errors.notFound' ? 'noGame' : 'error';
		}
	});

	onDestroy(() => {
		void connection?.stop();
	});
</script>

<svelte:head>
	<title>{$t('tv.pair.pageTitle')}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main-content" class="flex min-h-dvh items-center justify-center bg-background p-4">
	<Card.Root class="w-full max-w-md">
		<Card.Header class="items-center text-center">
			<a href="/" class="mb-4" aria-label={$t('common.brand')}><Logo class="h-8 w-auto" label="" /></a>
			<div class="mb-2 flex size-14 items-center justify-center rounded-full bg-primary/10">
				<Tv class="size-7 text-primary" aria-hidden="true" />
			</div>
			<Card.Title class="text-2xl">{$t('tv.pair.title')}</Card.Title>
			<Card.Description class="font-mono text-lg tracking-widest">{code}</Card.Description>
		</Card.Header>
		<Card.Content class="space-y-4 text-center">
			{#if stage === 'working'}
				<p class="flex items-center justify-center gap-2 text-muted-foreground">
					<Loader2 class="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />{$t('tv.pair.working')}
				</p>
			{:else if stage === 'paired'}
				<p class="flex items-center justify-center gap-2 font-semibold text-primary" role="status">
					<CheckCircle2 class="size-5" aria-hidden="true" />{$t('tv.pair.done')}
				</p>
			{:else if stage === 'noGame'}
				<p>{$t('tv.pair.noGame')}</p>
				<Button href="/quizzes" class="w-full">{$t('tv.pair.toQuizzes')}</Button>
			{:else}
				<p class="text-destructive" role="alert">{errorKey ? $t(errorKey) : $t('tv.errors.codeNotFound')}</p>
				<p class="text-sm text-muted-foreground">{$t('tv.pair.errorHint')}</p>
			{/if}
		</Card.Content>
	</Card.Root>
</main>
