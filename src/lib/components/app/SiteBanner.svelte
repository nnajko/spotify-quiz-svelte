<script lang="ts">
	import { onMount } from 'svelte';
	import { getActiveBanner } from '$lib/api/banners';
	import { t } from '$lib/i18n';
	import type { Banner } from '$lib/types/api';
	import { Megaphone, X } from '@lucide/svelte';

	const STORAGE_KEY = 'banner_dismissed';

	let banner = $state<Banner | null>(null);
	let dismissed = $state(false);

	onMount(async () => {
		const result = await getActiveBanner();
		if (!result.success || !result.data) return;

		const dismissedId = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
		if (dismissedId === result.data.id) {
			dismissed = true;
		}
		banner = result.data;
	});

	function dismiss() {
		if (!banner) return;
		try {
			localStorage.setItem(STORAGE_KEY, banner.id);
		} catch {
			// ignore (private mode / storage quota)
		}
		dismissed = true;
	}
</script>

{#if banner && !dismissed}
	<div
		class="relative border-b bg-primary px-12 py-2 text-sm text-primary-foreground"
		role="region"
		aria-label="Site announcement"
	>
		<div class="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
			<Megaphone class="h-4 w-4 shrink-0" aria-hidden="true" />
			<p>{banner.text}</p>
			{#if banner.linkUrl}
				<a
					href={banner.linkUrl}
					class="inline-flex items-center gap-1 font-medium underline underline-offset-2 hover:no-underline"
					rel={banner.linkUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
					target={banner.linkUrl.startsWith('http') ? '_blank' : undefined}
				>
					{banner.linkLabel?.trim() || $t('banner.defaultLinkLabel')}
				</a>
			{/if}
		</div>
		<button
			type="button"
			onclick={dismiss}
			class="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 hover:bg-primary-foreground/10 focus:outline-none focus:ring-2 focus:ring-primary-foreground/30"
			aria-label={$t('banner.dismiss')}
		>
			<X class="h-4 w-4" />
		</button>
	</div>
{/if}
