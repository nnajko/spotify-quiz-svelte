<script lang="ts">
	import type { Snippet } from 'svelte';
	import { t } from '$lib/i18n';
	import { serverNowMs } from '$lib/live/server-clock';
	import { Pause } from '@lucide/svelte';

	interface Props {
		/** When the resume 3-2-1 ends (ISO, server clock), or null while simply paused. */
		resumeAt?: string | null;
		/** `tv` for the room screen, `phone` for players, `host` for the host's own screen. */
		size?: 'tv' | 'phone' | 'host';
		/** Extra controls under the text, e.g. the host's "Fortsätt" button. */
		actions?: Snippet;
	}

	let { resumeAt = null, size = 'phone', actions }: Props = $props();

	// The 3-2-1 before the game continues, counted on the server's clock so every screen agrees
	let count = $state<number | null>(null);
	$effect(() => {
		const target = resumeAt ? Date.parse(resumeAt) : NaN;
		if (!Number.isFinite(target)) {
			count = null;
			return;
		}
		const tick = () => {
			const left = Math.ceil((target - serverNowMs()) / 1000);
			count = left > 0 ? left : null;
		};
		tick();
		const timer = setInterval(tick, 100);
		return () => clearInterval(timer);
	});

	const large = $derived(size !== 'phone');
</script>

<div
	class="fixed inset-0 z-40 flex items-center justify-center bg-background/90 p-6 backdrop-blur-sm"
	role="status"
	aria-live="polite"
>
	<div class="flex max-w-2xl flex-col items-center gap-4 text-center">
		{#if count !== null}
			<p class="font-semibold text-muted-foreground {large ? 'text-[clamp(1.25rem,2.5vw,2rem)]' : 'text-lg'}">
				{$t('pause.resumingIn')}
			</p>
			{#key count}
				<p
					class="font-extrabold leading-none tabular-nums text-primary motion-safe:animate-in motion-safe:zoom-in-50 {large
						? 'text-[clamp(6rem,18vw,14rem)]'
						: 'text-8xl'}"
				>
					{count}
				</p>
			{/key}
		{:else}
			<span class="flex items-center justify-center rounded-full bg-primary/10 text-primary {large ? 'size-28' : 'size-20'}">
				<Pause class={large ? 'size-14' : 'size-10'} aria-hidden="true" />
			</span>
			<h2 class="font-extrabold tracking-tight {large ? 'text-[clamp(3rem,8vw,6rem)]' : 'text-4xl'}">{$t('pause.title')}</h2>
			<p class="text-muted-foreground {large ? 'text-[clamp(1.25rem,2.5vw,2rem)]' : 'text-lg'}">{$t('pause.body')}</p>
		{/if}
		{#if actions}
			<div class="mt-4">{@render actions()}</div>
		{/if}
	</div>
</div>
