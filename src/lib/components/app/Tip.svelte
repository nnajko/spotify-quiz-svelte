<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as Tooltip from '$lib/components/ui/tooltip';

	/**
	 * Wraps any element with a styled tooltip (replaces native `title`, which never shows on
	 * touch screens). The wrapped element keeps its own accessible name (aria-label/text);
	 * the tooltip is a visual hint on hover and keyboard focus.
	 */
	interface Props {
		content: string | undefined | null;
		side?: 'top' | 'right' | 'bottom' | 'left';
		/** Extra classes for the wrapper, e.g. to stretch it in a flex layout. */
		class?: string;
		children: Snippet;
	}

	let { content, side = 'top', class: className = '', children }: Props = $props();
</script>

{#if content}
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<!-- The wrapped element is the focusable one, so the wrapper itself must not take focus -->
				{@const { tabindex: _tabindex, ...triggerProps } = props}
				<span {...triggerProps} class="inline-flex {className}">{@render children()}</span>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content {side}>{content}</Tooltip.Content>
	</Tooltip.Root>
{:else}
	{@render children()}
{/if}
