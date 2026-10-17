<script lang="ts">
	import { onMount } from 'svelte';
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import Logo from '$lib/components/brand/Logo.svelte';
	import { Share, SquarePlus, X } from '@lucide/svelte';
	import {
		GAME_PLAYED_EVENT,
		dismissInstall,
		gamesPlayed,
		isInstallDismissed,
		isIosSafari,
		isStandalone
	} from '$lib/utils/install';
	import { trackEvent } from '$lib/analytics';

	interface BeforeInstallPromptEvent extends Event {
		prompt: () => Promise<void>;
		userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
	}

	let installEvent = $state<BeforeInstallPromptEvent | null>(null);
	let ios = $state(false);
	let played = $state(false);
	let dismissed = $state(true);

	// Phones and tablets only: "hemskärmen" means nothing on a desktop
	const touchDevice = () => window.matchMedia('(pointer: coarse)').matches;

	const visible = $derived(played && !dismissed && (installEvent !== null || ios));

	onMount(() => {
		if (isStandalone() || !touchDevice()) return;
		dismissed = isInstallDismissed();
		ios = isIosSafari();
		played = gamesPlayed() > 0;

		const onInstallable = (event: Event) => {
			// Keep Chrome's own mini-infobar away; we ask at a better moment
			event.preventDefault();
			installEvent = event as BeforeInstallPromptEvent;
		};
		const onPlayed = () => (played = true);
		const onInstalled = () => {
			installEvent = null;
			dismissed = true;
		};

		window.addEventListener('beforeinstallprompt', onInstallable);
		window.addEventListener(GAME_PLAYED_EVENT, onPlayed);
		window.addEventListener('appinstalled', onInstalled);
		return () => {
			window.removeEventListener('beforeinstallprompt', onInstallable);
			window.removeEventListener(GAME_PLAYED_EVENT, onPlayed);
			window.removeEventListener('appinstalled', onInstalled);
		};
	});

	function close() {
		dismissed = true;
		dismissInstall();
	}

	async function install() {
		if (!installEvent) return;
		const event = installEvent;
		installEvent = null;
		await event.prompt();
		const { outcome } = await event.userChoice;
		trackEvent('pwa_install_prompt', { outcome });
		close();
	}
</script>

{#if visible}
	<div
		class="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-md rounded-2xl border bg-card p-4 shadow-2xl motion-safe:animate-in motion-safe:slide-in-from-bottom-4 sm:bottom-6"
		role="dialog"
		aria-labelledby="install-title"
	>
		<button
			type="button"
			class="absolute right-1 top-1 flex size-10 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			onclick={close}
			aria-label={$t('install.dismiss')}
		>
			<X class="size-4" />
		</button>
		<div class="flex items-start gap-3 pr-8">
			<Logo variant="mark" class="size-10 shrink-0" />
			<div class="min-w-0">
				<p id="install-title" class="font-semibold">{$t('install.title')}</p>
				<p class="text-sm text-muted-foreground">{$t('install.body')}</p>
			</div>
		</div>
		{#if installEvent}
			<div class="mt-3 flex justify-end gap-2">
				<Button variant="ghost" size="sm" onclick={close}>{$t('install.later')}</Button>
				<Button size="sm" onclick={install}>{$t('install.add')}</Button>
			</div>
		{:else if ios}
			<ol class="mt-3 space-y-1.5 text-sm">
				<li class="flex items-center gap-2">
					<Share class="size-4 shrink-0 text-primary" aria-hidden="true" />
					{$t('install.iosStep1')}
				</li>
				<li class="flex items-center gap-2">
					<SquarePlus class="size-4 shrink-0 text-primary" aria-hidden="true" />
					{$t('install.iosStep2')}
				</li>
			</ol>
		{/if}
	</div>
{/if}
