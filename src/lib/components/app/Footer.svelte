<script lang="ts">
	import { onMount } from 'svelte';
	import { t } from 'svelte-i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import { openCookieSettings } from '$lib/analytics';
	import { SEASONS } from '$lib/seasons';
	import { setMode, userPrefersMode } from 'mode-watcher';
	import Logo from '$lib/components/brand/Logo.svelte';
	import { feedback } from '$lib/stores/feedback.svelte';

	const linkClass = 'text-muted-foreground transition-colors hover:text-primary';

	const playLinks = [
		{ href: '/spela', key: 'nav.play' },
		{ href: '/skapa', key: 'nav.createQuiz' },
		{ href: '/explore', key: 'footer.links.explore' },
		{ href: '/explore?kind=Trivia', key: 'footer.links.trivia' },
		{ href: '/daily', key: 'nav.daily' },
		{ href: '/quick-play', key: 'nav.quickPlay' }
	];

	const aboutLinks = [
		{ href: '/guide', key: 'footer.links.guide' },
		{ href: '/foretag', key: 'business.footerLink' },
		{ href: '/contact', key: 'footer.links.contact' }
	];

	const themes = ['light', 'dark', 'system'] as const;

	// The stored theme is only known in the browser; mark the active one after hydration so the
	// server-rendered (and CDN-cached) HTML is the same for everyone.
	let mounted = $state(false);
	onMount(() => (mounted = true));
	const activeMode = $derived(mounted ? userPrefersMode.current : null);
</script>

<footer class="border-t bg-muted/30">
	<div class="container py-12">
		<div class="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
			<!-- Brand -->
			<div class="sm:col-span-2">
				<a href="/" class="mb-4 inline-flex" aria-label={$t('common.brand')}>
					<Logo label="" class="h-9 w-auto" />
				</a>
				<p class="max-w-sm text-sm text-muted-foreground">{$t('footer.tagline')}</p>
				<div class="mt-5 inline-flex rounded-lg border bg-background p-0.5 text-xs" role="group" aria-label={$t('nav.themeLabel')}>
					{#each themes as mode (mode)}
						<button
							type="button"
							onclick={() => setMode(mode)}
							aria-pressed={activeMode === mode}
							class="rounded-md px-2.5 py-1 font-medium transition-colors {activeMode === mode
								? 'bg-muted text-foreground'
								: 'text-muted-foreground hover:text-foreground'}"
						>
							{$t(`nav.theme.${mode}`)}
						</button>
					{/each}
				</div>
			</div>

			<!-- Play -->
			<nav aria-labelledby="footer-play">
				<h2 id="footer-play" class="mb-4 text-sm font-semibold">{$t('footer.play')}</h2>
				<ul class="space-y-2 text-sm">
					{#each playLinks as link (link.href)}
						<li><a href={link.href} class={linkClass}>{$t(link.key)}</a></li>
					{/each}
					{#each SEASONS as season (season.slug)}
						<li><a href="/{season.slug}" class={linkClass}>{$t(`seasons.${season.slug}.name`)}</a></li>
					{/each}
				</ul>
			</nav>

			<!-- About -->
			<nav aria-labelledby="footer-about">
				<h2 id="footer-about" class="mb-4 text-sm font-semibold">{$t('footer.navigation')}</h2>
				<ul class="space-y-2 text-sm">
					{#each aboutLinks as link (link.href)}
						<li><a href={link.href} class={linkClass}>{$t(link.key)}</a></li>
					{/each}
					<li>
						<button type="button" onclick={() => feedback.show('footer')} class={linkClass}>
							{$t('feedback.footerLink')}
						</button>
					</li>
					{#if !auth.isAuthenticated}
						<li><a href="/login" class={linkClass}>{$t('footer.links.login')}</a></li>
						<li><a href="/register" class={linkClass}>{$t('footer.links.register')}</a></li>
					{/if}
				</ul>
			</nav>

			<!-- Legal -->
			<nav aria-labelledby="footer-legal">
				<h2 id="footer-legal" class="mb-4 text-sm font-semibold">{$t('footer.legal')}</h2>
				<ul class="space-y-2 text-sm">
					<li><a href="/privacy" class={linkClass}>{$t('footer.links.privacy')}</a></li>
					<li><a href="/terms" class={linkClass}>{$t('footer.links.terms')}</a></li>
					<li>
						<button type="button" onclick={openCookieSettings} class={linkClass}>
							{$t('footer.links.cookieSettings')}
						</button>
					</li>
				</ul>
			</nav>
		</div>

		<!-- Bottom bar -->
		<div class="mt-10 flex flex-col items-center justify-between gap-4 border-t pt-8 md:flex-row">
			<p class="text-sm text-muted-foreground">
				{$t('footer.copyright', { values: { year: new Date().getFullYear() } })}
			</p>
			<p class="text-sm text-muted-foreground">
				{$t('footer.createdBy')}
			</p>
		</div>
	</div>
</footer>
