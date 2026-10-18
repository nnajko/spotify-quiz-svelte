<script lang="ts">
	import './layout.css';
	import '$lib/i18n';
	import favicon from '$lib/assets/favicon.svg';
	import { auth } from '$lib/stores/auth.svelte';
	import { Toaster } from '$lib/components/ui/sonner';
	import { ModeWatcher } from 'mode-watcher';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import ConfirmDialogHost from '$lib/components/app/ConfirmDialogHost.svelte';
	import { onMount } from 'svelte';
	import { isLoading, locale } from 'svelte-i18n';
	import { enableLanguageSwitcher } from '$lib/i18n';
	import { JsonLd } from '$lib/components/seo';
	import { afterNavigate } from '$app/navigation';
	import { trackPageView } from '$lib/analytics';
	import CookieConsent from '$lib/components/app/CookieConsent.svelte';
	import SiteBanner from '$lib/components/app/SiteBanner.svelte';
	import InstallPrompt from '$lib/components/app/InstallPrompt.svelte';
	import FeedbackDialog from '$lib/components/app/FeedbackDialog.svelte';
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { t } from '$lib/i18n';

	// The (app) and admin layouts render their own skip link
	const hasOwnSkipLink = $derived(
		!!page.route.id && (page.route.id.startsWith('/(app)') || page.route.id.startsWith('/admin'))
	);

	// Only gate on i18n loading when language switcher is enabled.
	// Swedish is loaded synchronously, so $isLoading is false immediately
	// in production (Swedish-only mode), allowing SSR to render real content.
	const showLoading = $derived(enableLanguageSwitcher && $isLoading);

	let { children, data } = $props();

	// Organization structured data for SEO
	const organizationSchema = {
		'@type': 'Organization',
		name: 'Quizlas',
		url: 'https://www.quizlas.se',
		logo: 'https://www.quizlas.se/logo.png',
		sameAs: []
	};

	onMount(() => {
		auth.initialize();
	});

	// Keep the html lang attribute in sync with the active locale
	$effect(() => {
		if (browser && $locale) {
			document.documentElement.lang = $locale;
		}
	});

	// Track page views on client-side navigation
	afterNavigate(({ to }) => {
		if (to?.url) {
			trackPageView(to.url.pathname);
		}
	});
</script>

<svelte:head><link rel="icon" href={favicon} type="image/svg+xml" /></svelte:head>

<JsonLd schema={organizationSchema} />

{#if showLoading}
	<div class="flex min-h-screen items-center justify-center">
		<div class="animate-pulse text-muted-foreground">Loading...</div>
	</div>
{:else}
	<ModeWatcher />
	<Toaster />
	{#if !hasOwnSkipLink}
		<a
			href="#main-content"
			class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:underline focus:shadow"
		>
			{$t('common.skipToContent')}
		</a>
	{/if}
	<!-- The admin backoffice has its own full-height shell; the TV screen shows only the game -->
	{#if !page.route.id?.startsWith('/admin') && !page.route.id?.startsWith('/tv')}
		<SiteBanner banner={data.banner} />
	{/if}
	<Tooltip.Provider delayDuration={300}>
		{@render children()}
	</Tooltip.Provider>
	{#if page.route.id !== '/tv'}
		<CookieConsent />
	{/if}
	<!-- "Lägg till på hemskärmen" after the first finished game; never on the TV or in the backoffice -->
	{#if !page.route.id?.startsWith('/tv') && !page.route.id?.startsWith('/admin')}
		<InstallPrompt />
	{/if}
	<ConfirmDialogHost />
	{#if page.route.id !== '/tv'}
		<FeedbackDialog />
	{/if}
{/if}
