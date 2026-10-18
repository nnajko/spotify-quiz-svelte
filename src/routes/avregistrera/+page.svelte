<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { t } from '$lib/i18n';
	import { SEO } from '$lib/components/seo';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import * as Card from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { CircleCheck, CircleAlert, Loader2, MailX } from '@lucide/svelte';
	import { unsubscribeNews, resubscribeNews, type NewsSubscription } from '$lib/api/mailings';

	type View = 'working' | 'unsubscribed' | 'resubscribed' | 'invalid';

	let view = $state<View>('working');
	let subscription = $state<NewsSubscription | null>(null);
	let busy = $state(false);
	const token = page.url.searchParams.get('token') ?? '';

	onMount(async () => {
		if (!token) {
			view = 'invalid';
			return;
		}
		// Unsubscribing happens here (not on a bare GET), so link scanners that prefetch the
		// page without running scripts can't unsubscribe anyone.
		const result = await unsubscribeNews(token);
		if (result.success) {
			subscription = result.data;
			view = 'unsubscribed';
		} else {
			view = 'invalid';
		}
	});

	async function resubscribe() {
		busy = true;
		const result = await resubscribeNews(token);
		busy = false;
		if (result.success) {
			subscription = result.data;
			view = 'resubscribed';
		}
	}

	async function unsubscribeAgain() {
		busy = true;
		const result = await unsubscribeNews(token);
		busy = false;
		if (result.success) {
			subscription = result.data;
			view = 'unsubscribed';
		}
	}
</script>

<SEO title={$t('unsubscribe.pageTitle')} description={$t('unsubscribe.pageDescription')} noindex />

<div class="flex min-h-screen flex-col">
	<Navbar />
	<main id="main-content" class="flex flex-1 items-center justify-center px-4 py-16">
		<Card.Root class="w-full max-w-md">
			<Card.Content class="flex flex-col items-center gap-4 pt-8 pb-8 text-center">
				{#if view === 'working'}
					<Loader2 class="size-10 animate-spin text-muted-foreground motion-reduce:animate-none" aria-hidden="true" />
					<p class="text-muted-foreground" role="status">{$t('unsubscribe.working')}</p>
				{:else if view === 'unsubscribed'}
					<div class="flex size-14 items-center justify-center rounded-full bg-primary/10">
						<MailX class="size-7 text-primary" aria-hidden="true" />
					</div>
					<h1 class="text-2xl font-semibold tracking-tight">{$t('unsubscribe.doneTitle')}</h1>
					<p class="text-muted-foreground">
						{$t('unsubscribe.doneBody', { values: { email: subscription?.maskedEmail ?? '' } })}
					</p>
					<p class="text-sm text-muted-foreground">{$t('unsubscribe.serviceNote')}</p>
					<div class="flex flex-col gap-2 sm:flex-row">
						<Button variant="outline" onclick={resubscribe} disabled={busy}>
							{#if busy}<Loader2 class="mr-2 size-4 animate-spin" aria-hidden="true" />{/if}
							{$t('unsubscribe.resubscribe')}
						</Button>
						<Button href="/">{$t('unsubscribe.toSite')}</Button>
					</div>
				{:else if view === 'resubscribed'}
					<div class="flex size-14 items-center justify-center rounded-full bg-primary/10">
						<CircleCheck class="size-7 text-primary" aria-hidden="true" />
					</div>
					<h1 class="text-2xl font-semibold tracking-tight">{$t('unsubscribe.resubscribedTitle')}</h1>
					<p class="text-muted-foreground">
						{$t('unsubscribe.resubscribedBody', { values: { email: subscription?.maskedEmail ?? '' } })}
					</p>
					<div class="flex flex-col gap-2 sm:flex-row">
						<Button variant="outline" onclick={unsubscribeAgain} disabled={busy}>{$t('unsubscribe.unsubscribeAgain')}</Button>
						<Button href="/">{$t('unsubscribe.toSite')}</Button>
					</div>
				{:else}
					<div class="flex size-14 items-center justify-center rounded-full bg-destructive/10">
						<CircleAlert class="size-7 text-destructive" aria-hidden="true" />
					</div>
					<h1 class="text-2xl font-semibold tracking-tight">{$t('unsubscribe.invalidTitle')}</h1>
					<p class="text-muted-foreground">{$t('unsubscribe.invalidBody')}</p>
					<Button href="/settings">{$t('unsubscribe.toSettings')}</Button>
				{/if}
			</Card.Content>
		</Card.Root>
	</main>
	<Footer />
</div>
