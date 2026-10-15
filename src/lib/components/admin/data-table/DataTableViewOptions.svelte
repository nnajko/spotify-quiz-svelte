<script lang="ts" generics="T">
	import type { Table } from '@tanstack/table-core';
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import type { AdminColumnMeta } from './DataTable.svelte';
	import { Settings2 } from '@lucide/svelte';

	let { table }: { table: Table<T> } = $props();

	const hideable = $derived(table.getAllLeafColumns().filter((column) => column.getCanHide()));
</script>

{#if hideable.length > 0}
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant="outline" size="sm" class="hidden h-8 shrink-0 lg:inline-flex">
					<Settings2 class="size-4" aria-hidden="true" />
					{$t('admin.table.columns')}
				</Button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="end" class="w-48">
			<DropdownMenu.Label>{$t('admin.table.showColumns')}</DropdownMenu.Label>
			<DropdownMenu.Separator />
			{#each hideable as column (column.id)}
				<DropdownMenu.CheckboxItem
					checked={column.getIsVisible()}
					onCheckedChange={(value) => column.toggleVisibility(!!value)}
				>
					{(column.columnDef.meta as AdminColumnMeta).label}
				</DropdownMenu.CheckboxItem>
			{/each}
		</DropdownMenu.Content>
	</DropdownMenu.Root>
{/if}
