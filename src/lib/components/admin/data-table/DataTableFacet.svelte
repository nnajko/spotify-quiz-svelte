<script lang="ts">
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import { Separator } from '$lib/components/ui/separator';
	import * as Popover from '$lib/components/ui/popover';
	import * as Command from '$lib/components/ui/command';
	import { Check, CirclePlus } from '@lucide/svelte';

	export interface FacetOption {
		value: string;
		label: string;
		count?: number;
	}

	interface Props {
		title: string;
		options: FacetOption[];
		/** Empty string means no filter */
		value: string;
		onChange: (value: string) => void;
	}

	let { title, options, value, onChange }: Props = $props();

	let open = $state(false);
	const selected = $derived(options.find((o) => o.value === value));

	function choose(next: string) {
		onChange(next === value ? '' : next);
		open = false;
	}
</script>

<Popover.Root bind:open>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="outline" size="sm" class="h-8 border-dashed">
				<CirclePlus class="size-4" aria-hidden="true" />
				{title}
				{#if selected}
					<Separator orientation="vertical" class="mx-1 h-4!" />
					<span class="rounded-sm bg-secondary px-1.5 py-0.5 text-xs font-normal text-secondary-foreground">
						{selected.label}
					</span>
				{/if}
			</Button>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content class="w-56 p-0" align="start">
		<Command.Root>
			<Command.List>
				<Command.Group>
					{#each options as option (option.value)}
						<Command.Item value={option.value} onSelect={() => choose(option.value)}>
							<span
								class="flex size-4 items-center justify-center rounded-sm border {option.value === value
									? 'border-primary bg-primary text-primary-foreground'
									: 'border-muted-foreground/40'}"
								aria-hidden="true"
							>
								{#if option.value === value}<Check class="size-3" />{/if}
							</span>
							<span class="flex-1">{option.label}</span>
							{#if option.count !== undefined}
								<span class=" font-mono text-xs text-muted-foreground">{option.count}</span>
							{/if}
						</Command.Item>
					{/each}
				</Command.Group>
				{#if value}
					<Command.Separator />
					<Command.Group>
						<Command.Item value="__clear" class="justify-center text-center" onSelect={() => choose(value)}>
							{$t('admin.table.clearFilter')}
						</Command.Item>
					</Command.Group>
				{/if}
			</Command.List>
		</Command.Root>
	</Popover.Content>
</Popover.Root>
