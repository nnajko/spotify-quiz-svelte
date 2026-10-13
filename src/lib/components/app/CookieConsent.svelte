<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import {
		getConsentStatus,
		setConsentStatus,
		initGA,
		revokeAnalytics,
		OPEN_COOKIE_SETTINGS_EVENT
	} from '$lib/analytics';

	let visible = $state(false);

	onMount(() => {
		const status = getConsentStatus();
		if (status === null) {
			// No decision yet — show the banner
			visible = true;
		} else if (status === 'accepted') {
			// Previously accepted — initialize GA immediately
			initGA();
		}
		// If declined, do nothing

		// "Cookie settings" in the footer reopens the banner so consent can be changed or withdrawn.
		const reopen = () => (visible = true);
		window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, reopen);
		return () => window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, reopen);
	});

	function accept() {
		setConsentStatus('accepted');
		visible = false;
		initGA();
	}

	function decline() {
		const wasAccepted = getConsentStatus() === 'accepted';
		setConsentStatus('declined');
		visible = false;
		if (wasAccepted) revokeAnalytics();
	}
</script>

<!-- The phone remote control is a full-screen tool; the banner would cover its buttons. Analytics stays off
     there until consent is given on any other page. -->
{#if visible && !page.url.pathname.startsWith('/remote')}
	<div
		class="fixed bottom-0 left-0 right-0 z-50 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80"
		role="dialog"
		aria-label={$t('cookies.banner.title')}
	>
		<div class="container flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
			<div class="flex-1 space-y-1">
				<p class="text-sm font-medium">{$t('cookies.banner.title')}</p>
				<p class="text-xs text-muted-foreground">
					{$t('cookies.banner.description')}
					<a href="/privacy#cookies" class="underline hover:text-primary">
						{$t('cookies.banner.learnMore')}
					</a>
				</p>
			</div>
			<div class="flex shrink-0 gap-2">
				<Button variant="outline" size="sm" onclick={decline}>
					{$t('cookies.banner.decline')}
				</Button>
				<Button size="sm" onclick={accept}>
					{$t('cookies.banner.accept')}
				</Button>
			</div>
		</div>
	</div>
{/if}
