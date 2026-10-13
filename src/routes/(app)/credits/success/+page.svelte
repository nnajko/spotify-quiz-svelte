<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { t } from '$lib/i18n';
	import { credits } from '$lib/stores/credits.svelte';
	import { trackPurchase } from '$lib/analytics';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { CheckCircle, Sparkles, ArrowRight } from '@lucide/svelte';

	let pollTimer: ReturnType<typeof setTimeout> | undefined;

	onMount(() => {
		// Only count each checkout session once, so reloading this page doesn't inflate conversions
		const sessionId = page.url.searchParams.get('session_id');
		const trackedKey = sessionId ? `purchase_tracked_${sessionId}` : null;
		try {
			if (trackedKey && !sessionStorage.getItem(trackedKey)) {
				trackPurchase();
				sessionStorage.setItem(trackedKey, '1');
			}
		} catch {
			// sessionStorage unavailable - skip tracking rather than double count
		}

		// The Stripe webhook may land after the redirect, so poll until the balance goes up
		const initial = credits.available;
		let attempts = 0;
		const poll = async () => {
			await credits.fetch();
			if (credits.available <= initial && ++attempts < 5) {
				pollTimer = setTimeout(poll, 2000);
			}
		};
		poll();
	});

	onDestroy(() => clearTimeout(pollTimer));
</script>

<svelte:head>
	<title>{$t('credits.success.pageTitle')}</title>
</svelte:head>

<div class="container flex min-h-[60vh] items-center justify-center py-8">
	<Card.Root class="w-full max-w-md text-center">
		<Card.Header>
			<div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-500/10">
				<CheckCircle class="h-10 w-10 text-green-500" />
			</div>
			<Card.Title class="text-2xl">{$t('credits.success.title')}</Card.Title>
			<Card.Description>
				{$t('credits.success.description')}
			</Card.Description>
		</Card.Header>
		<Card.Content>
			<div class="rounded-lg bg-muted/50 p-4">
				<p class="text-sm text-muted-foreground">{$t('credits.success.newBalance')}</p>
				<p class="text-3xl font-bold">{credits.available}</p>
			</div>
		</Card.Content>
		<Card.Footer class="flex flex-col gap-3">
			<Button href="/quizzes/new" class="w-full gap-2">
				<Sparkles class="h-4 w-4" />
				{$t('credits.success.createQuiz')}
			</Button>
			<Button href="/dashboard" variant="outline" class="w-full gap-2">
				{$t('credits.success.backToDashboard')}
				<ArrowRight class="h-4 w-4" />
			</Button>
		</Card.Footer>
	</Card.Root>
</div>
