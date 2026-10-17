<script lang="ts">
	import { t } from '$lib/i18n';
	import * as Popover from '$lib/components/ui/popover';
	import { Button } from '$lib/components/ui/button';
	import { Volume, Volume1, Volume2, VolumeX } from '@lucide/svelte';

	/**
	 * Volume for the songs on the host screen, or on the paired TV when one is connected.
	 * `value` is 0..1; `onchange` fires while dragging.
	 */
	interface Props {
		value: number;
		onchange: (value: number) => void;
		/** Whether the volume applies to a paired TV (changes the label). */
		tv?: boolean;
		class?: string;
	}

	let { value, onchange, tv = false, class: className = '' }: Props = $props();

	const percent = $derived(Math.round(value * 100));
	const label = $derived(tv ? $t('volume.tvLabel') : $t('volume.label'));
	const Icon = $derived(value === 0 ? VolumeX : value < 0.34 ? Volume : value < 0.67 ? Volume1 : Volume2);
</script>

<Popover.Root>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="ghost" size="sm" class={className} aria-label={`${label}: ${percent} %`}>
				<Icon class="size-4" aria-hidden="true" />
				<span class="hidden tabular-nums md:inline">{percent} %</span>
			</Button>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content class="w-64" align="end">
		<label class="flex flex-col gap-3">
			<span class="flex items-center justify-between text-sm font-medium">
				{label}
				<span class="tabular-nums text-muted-foreground">{percent} %</span>
			</span>
			<input
				type="range"
				min="0"
				max="100"
				step="5"
				value={percent}
				class="h-10 w-full accent-primary"
				oninput={(event) => onchange(Number((event.currentTarget as HTMLInputElement).value) / 100)}
			/>
		</label>
	</Popover.Content>
</Popover.Root>
