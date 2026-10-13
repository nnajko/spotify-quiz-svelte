<script lang="ts">
	import type { Snippet } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import * as Dialog from '$lib/components/ui/dialog';
	import * as Drawer from '$lib/components/ui/drawer';
	import { cn } from '$lib/utils';

	/**
	 * A centred dialog on wider screens and a bottom drawer on phones, which is easier to
	 * reach with one thumb. Same title/description/body/footer either way.
	 */
	interface Props {
		open: boolean;
		onOpenChange?: (open: boolean) => void;
		title: string;
		/** Optional icon or extra content before the title text. */
		titleIcon?: Snippet;
		description?: string;
		/** Classes for the desktop dialog content, e.g. a max width. */
		class?: string;
		footerClass?: string;
		children: Snippet;
		footer?: Snippet;
	}

	let {
		open = $bindable(),
		onOpenChange,
		title,
		titleIcon,
		description,
		class: className,
		footerClass,
		children,
		footer
	}: Props = $props();

	const isDesktop = new MediaQuery('min-width: 640px');

	function handleOpenChange(next: boolean) {
		open = next;
		onOpenChange?.(next);
	}
</script>

{#if isDesktop.current}
	<Dialog.Root {open} onOpenChange={handleOpenChange}>
		<Dialog.Content class={className}>
			<Dialog.Header>
				<Dialog.Title class={titleIcon ? 'flex items-center gap-2' : undefined}>
					{@render titleIcon?.()}
					{title}
				</Dialog.Title>
				{#if description}
					<Dialog.Description>{description}</Dialog.Description>
				{/if}
			</Dialog.Header>
			{@render children()}
			{#if footer}
				<Dialog.Footer class={footerClass}>{@render footer()}</Dialog.Footer>
			{/if}
		</Dialog.Content>
	</Dialog.Root>
{:else}
	<Drawer.Root {open} onOpenChange={handleOpenChange}>
		<Drawer.Content>
			<Drawer.Header class="text-left">
				<Drawer.Title class={titleIcon ? 'flex items-center gap-2' : undefined}>
					{@render titleIcon?.()}
					{title}
				</Drawer.Title>
				{#if description}
					<Drawer.Description>{description}</Drawer.Description>
				{/if}
			</Drawer.Header>
			<div class="overflow-y-auto px-4 pb-4">
				{@render children()}
			</div>
			{#if footer}
				<Drawer.Footer class={cn('border-t pt-3', footerClass)}>{@render footer()}</Drawer.Footer>
			{/if}
		</Drawer.Content>
	</Drawer.Root>
{/if}
