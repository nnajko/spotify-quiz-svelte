<script lang="ts">
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { onMount } from 'svelte';
	import { t, locale } from '$lib/i18n';
	import { credits } from '$lib/stores/credits.svelte';
	import { getCreditPackages, createCheckoutSession } from '$lib/api/payments';
	import { trackBeginCheckout } from '$lib/analytics';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Coins, Sparkles, Check, ArrowLeft, Gift, CreditCard, ShieldCheck } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import { formatDate } from '$lib/utils/date-format';
	import type { CreditInfo, CreditPackage } from '$lib/types/api';

	let packages = $state<CreditPackage[]>([]);

	function getSourceIcon(source: string) {
		switch (source) {
			case 'registration_bonus':
				return Gift;
			case 'purchase':
				return CreditCard;
			case 'admin_grant':
				return ShieldCheck;
			default:
				return Coins;
		}
	}

	// One row per source and day ("3 × Köpt, 12 okt") instead of one row per credit.
	function groupCredits(creditsList: CreditInfo[]) {
		const groups = new Map<string, { source: string; grantedAt: string; count: number }>();
		for (const credit of creditsList) {
			const key = `${credit.source}|${credit.grantedAt.split('T')[0]}`;
			const existing = groups.get(key);
			if (existing) {
				existing.count++;
			} else {
				groups.set(key, { source: credit.source, grantedAt: credit.grantedAt, count: 1 });
			}
		}
		return Array.from(groups.values());
	}
	let isLoading = $state(true);
	let purchasingPackageId = $state<string | null>(null);
	// Consent to immediate delivery / loss of the right of withdrawal (required by the API).
	let acceptedWaiver = $state(false);

	onMount(async () => {
		await loadPackages();
		credits.fetch();
	});

	// Coming back from Stripe with the Back button can restore this page from the back/forward
	// cache with a purchase still "in progress", which would leave every button disabled.
	function handlePageShow(event: PageTransitionEvent) {
		if (event.persisted) {
			purchasingPackageId = null;
		}
	}

	async function loadPackages() {
		isLoading = true;
		const result = await getCreditPackages();
		if (result.success) {
			packages = result.data.packages;
		} else {
			toast.error($t('credits.buy.error.loadFailed'));
		}
		isLoading = false;
	}

	/** Only ever leave the site for Stripe's own https checkout pages. */
	function stripeCheckoutUrl(value: string): string | null {
		try {
			const url = new URL(value);
			return url.protocol === 'https:' && (url.hostname === 'stripe.com' || url.hostname.endsWith('.stripe.com')) ? url.href : null;
		} catch {
			return null;
		}
	}

	async function handlePurchase(packageId: string) {
		if (!acceptedWaiver) return;
		purchasingPackageId = packageId;

		const pkg = packages.find((p) => p.id === packageId);
		if (pkg) {
			trackBeginCheckout(pkg.priceInCents / 100, pkg.currency.toUpperCase(), pkg.name);
		}

		const result = await createCheckoutSession(packageId, acceptedWaiver);
		const checkoutUrl = result.success ? stripeCheckoutUrl(result.data.url) : null;
		if (checkoutUrl) {
			// Redirect to Stripe checkout
			window.location.href = checkoutUrl;
		} else {
			toast.error($t('credits.buy.error.checkoutFailed'));
			purchasingPackageId = null;
		}
	}

	function formatPrice(priceInCents: number, currency: string): string {
		return new Intl.NumberFormat($locale ?? 'en', {
			style: 'currency',
			currency: currency.toUpperCase(),
			minimumFractionDigits: 0,
			maximumFractionDigits: 0
		}).format(priceInCents / 100);
	}

	function calculateDiscount(pkg: CreditPackage): number | null {
		// Compare against the most expensive per-credit price (the single pack), so the
		// percentages follow whatever prices the API returns.
		const basePerCredit = Math.max(...packages.map((p) => p.priceInCents / p.credits));
		const basePrice = pkg.credits * basePerCredit;
		if (pkg.priceInCents >= basePrice) return null;
		const discount = Math.round((1 - pkg.priceInCents / basePrice) * 100);
		return discount;
	}
</script>

<svelte:head>
	<title>{$t('credits.buy.pageTitle')}</title>
</svelte:head>

<svelte:window onpageshow={handlePageShow} />

<div class="container py-8">
	<!-- Back Link -->
	<div class="mb-6">
		<Button variant="ghost" href="/dashboard" class="gap-2">
			<ArrowLeft class="h-4 w-4" />
			{$t('credits.buy.backToDashboard')}
		</Button>
	</div>

	<!-- Header -->
	<div class="mb-8 text-center">
		<div
			class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/10"
		>
			<Coins class="h-8 w-8 text-amber-500" />
		</div>
		<h1 class="text-3xl font-bold tracking-tight">{$t('credits.buy.title')}</h1>
		<p class="mt-2 text-muted-foreground">
			{$t('credits.buy.subtitle')}
		</p>
	</div>

	<!-- Current Balance -->
	<div class="mb-8 flex justify-center">
		<div
			class="inline-flex items-center gap-2 rounded-full border bg-muted/50 px-4 py-2 text-sm font-medium"
		>
			<Coins class="h-4 w-4 text-amber-500" />
			{$t('credits.buy.currentBalance', { values: { count: credits.available } })}
		</div>
	</div>

	<!-- Withdrawal waiver (distansavtalslagen 2 kap. 11 § p. 11) -->
	<div class="mx-auto mb-8 max-w-2xl rounded-lg border bg-muted/30 p-4">
		<label class="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
			<Checkbox
				bind:checked={acceptedWaiver}
				class="mt-1 size-5 shrink-0"
				aria-describedby="withdrawal-waiver-hint"
				aria-required="true"
			/>
			<span>
				{$t('credits.buy.withdrawalWaiver')}
				<a href="/terms#credits" class="ml-1 font-medium text-primary underline underline-offset-2">
					{$t('credits.buy.readTerms')}
				</a>
			</span>
		</label>
		{#if !acceptedWaiver}
			<p id="withdrawal-waiver-hint" class="mt-2 pl-8 text-xs text-muted-foreground">
				{$t('credits.buy.withdrawalWaiverRequired')}
			</p>
		{/if}
	</div>

	<!-- Packages Grid -->
	{#if isLoading}
		<div class="grid gap-6 md:grid-cols-3">
			{#each Array(3) as _}
				<Card.Root>
					<Card.Header>
						<Skeleton class="h-6 w-32" />
						<Skeleton class="mt-2 h-4 w-48" />
					</Card.Header>
					<Card.Content>
						<Skeleton class="h-10 w-24" />
					</Card.Content>
					<Card.Footer>
						<Skeleton class="h-10 w-full" />
					</Card.Footer>
				</Card.Root>
			{/each}
		</div>
	{:else}
		<div class="grid gap-6 md:grid-cols-3">
			{#each packages as pkg (pkg.id)}
				{@const discount = calculateDiscount(pkg)}
				<Card.Root
					class={pkg.isBestValue ? 'border-primary ring-2 ring-primary/20 relative' : 'relative'}
				>
					{#if pkg.isBestValue}
						<div
							class="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground"
						>
							{$t('credits.buy.bestValue')}
						</div>
					{/if}

					<Card.Header class="text-center">
						<Card.Title class="flex items-center justify-center gap-2">
							<Sparkles class="h-5 w-5 text-primary" />
							{pkg.name}
						</Card.Title>
						{#if pkg.description}
							<Card.Description>
								{pkg.description}
							</Card.Description>
						{/if}
					</Card.Header>

					<Card.Content class="text-center h-full">
						<div class="mb-2">
							<span class="text-4xl font-bold">{formatPrice(pkg.priceInCents, pkg.currency)}</span>
						</div>

						{#if discount}
							<Badge variant="secondary" class="mb-4">
								{$t('credits.buy.savePercent', { values: { percent: discount } })}
							</Badge>
						{/if}

						<div class="mt-4 space-y-2">
							<div class="flex items-center justify-center gap-2 text-sm text-muted-foreground">
								<Check class="h-4 w-4 text-green-500" />
								{$t('credits.buy.feature.credits', { values: { count: pkg.credits } })}
							</div>
							<div class="flex items-center justify-center gap-2 text-sm text-muted-foreground">
								<Check class="h-4 w-4 text-green-500" />
								{$t('credits.buy.feature.songLimit')}
							</div>
							<div class="flex items-center justify-center gap-2 text-sm text-muted-foreground">
								<Check class="h-4 w-4 text-green-500" />
								{$t('credits.buy.feature.validity')}
							</div>
							<div class="flex items-center justify-center gap-2 text-sm text-muted-foreground">
								<Check class="h-4 w-4 text-green-500" />
								{$t('credits.buy.feature.noSubscription')}
							</div>
						</div>
					</Card.Content>

					<Card.Footer>
						<Button
							class="w-full"
							variant={pkg.isBestValue ? 'default' : 'outline'}
							disabled={purchasingPackageId !== null || !acceptedWaiver}
							onclick={() => handlePurchase(pkg.id)}
						>
							{#if purchasingPackageId === pkg.id}
								{$t('credits.buy.processing')}
							{:else}
								{$t('credits.buy.buyNow')}
							{/if}
						</Button>
					</Card.Footer>
				</Card.Root>
			{/each}
		</div>
	{/if}

	<!-- Where the current credits came from (moved here from the dashboard) -->
	{#if credits.hasCredits}
		<section class="mx-auto mt-12 max-w-2xl" aria-labelledby="credit-history-title">
			<h2 id="credit-history-title" class="mb-3 text-lg font-semibold">{$t('dashboard.credits.title')}</h2>
			<div class="space-y-2">
				{#each groupCredits(credits.credits) as group (`${group.source}|${group.grantedAt}`)}
					{@const SourceIcon = getSourceIcon(group.source)}
					<div class="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2">
						<div class="flex items-center gap-3">
							<div class="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
								<SourceIcon class="h-4 w-4 text-primary" aria-hidden="true" />
							</div>
							<div>
								<p class="text-sm font-medium">{$t(`dashboard.credits.source.${group.source}`)}</p>
								<p class="text-xs text-muted-foreground">
									{$t('dashboard.credits.grantedAt', { values: { date: formatDate(group.grantedAt, $locale ?? 'sv') } })}
								</p>
							</div>
						</div>
						<Badge variant="outline">{group.count}</Badge>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Info Section -->
	<div class="mt-12 text-center text-sm text-muted-foreground">
		<p>{$t('credits.buy.securePayment')}</p>
	</div>
</div>
