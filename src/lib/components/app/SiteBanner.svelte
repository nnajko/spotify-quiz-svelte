<script lang="ts">
	import { onMount } from 'svelte';
	import { t } from '$lib/i18n';
	import type { Banner } from '$lib/types/api';
	import { Megaphone, X } from '@lucide/svelte';

	// Server-rendered from the root layout. A dismissed banner is hidden before first paint by the
	// inline script in app.html (same storage key), then removed here after hydration, so the
	// server and client render the same markup and nothing shifts.
	let { banner }: { banner: Banner | null } = $props();

	const STORAGE_KEY = 'banner_dismissed';

	let dismissed = $state(false);

	/** The admin-entered link, only if it's https/http or a path on this site (never javascript: etc.). */
	const safeLink = $derived.by(() => {
		const link = banner?.linkUrl?.trim();
		if (!link) return null;
		if (link.startsWith('/') && !link.startsWith('//') && !link.startsWith('/\\')) return link;
		try {
			const url = new URL(link);
			return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
		} catch {
			return null;
		}
	});

	onMount(() => {
		try {
			dismissed = !!banner && localStorage.getItem(STORAGE_KEY) === banner.id;
		} catch {
			// storage unavailable (private mode): keep showing it
		}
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
		data-banner-id={banner.id}
		role="region"
		aria-label="Site announcement"
	>
		<div class="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
			<Megaphone class="h-4 w-4 shrink-0" aria-hidden="true" />
			<p>{banner.text}</p>
			{#if safeLink}
				<a
					href={safeLink}
					class="inline-flex items-center gap-1 font-medium underline underline-offset-2 hover:no-underline"
					rel={safeLink.startsWith('http') ? 'noopener noreferrer' : undefined}
					target={safeLink.startsWith('http') ? '_blank' : undefined}
				>
					{banner.linkLabel?.trim() || $t('banner.defaultLinkLabel')}
				</a>
			{/if}
		</div>
		<button
			type="button"
			onclick={dismiss}
			class="absolute right-1 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-md hover:bg-primary-foreground/10 focus:outline-none focus:ring-2 focus:ring-primary-foreground/30"
			aria-label={$t('banner.dismiss')}
		>
			<X class="h-4 w-4" />
		</button>
	</div>
{/if}
