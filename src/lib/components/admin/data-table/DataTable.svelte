<script lang="ts" module>
	import type { ColumnDef } from '@tanstack/table-core';

	/** Extra column settings read by DataTable. */
	export interface AdminColumnMeta {
		/** Visible header text; also used in the column-visibility menu */
		label: string;
		/** API sort key; makes the header a sort button */
		sortKey?: string;
		/** Classes for header and cells, e.g. alignment or width */
		class?: string;
		/** Hidden by default (still selectable in the column menu) */
		hidden?: boolean;
	}

	export type AdminColumn<T> = ColumnDef<T, unknown> & { meta: AdminColumnMeta };
</script>

<script lang="ts" generics="T">
	import type { Snippet } from 'svelte';
	import {
		getCoreRowModel,
		type RowSelectionState,
		type VisibilityState
	} from '@tanstack/table-core';
	import { createSvelteTable, FlexRender } from '$lib/components/ui/data-table';
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import * as Empty from '$lib/components/ui/empty';
	import { t } from '$lib/i18n';
	import { cn } from '$lib/utils';
	import DataTablePagination from './DataTablePagination.svelte';
	import DataTableViewOptions from './DataTableViewOptions.svelte';
	import { ArrowDown, ArrowUp, ArrowUpDown, Inbox } from '@lucide/svelte';

	interface Props {
		columns: AdminColumn<T>[];
		data: T[];
		getRowId: (row: T) => string;
		total: number;
		page: number;
		pageSize: number;
		loading?: boolean;
		sort?: string;
		dir?: 'asc' | 'desc';
		onSortChange?: (sort: string, dir: 'asc' | 'desc') => void;
		onPageChange: (page: number) => void;
		onPageSizeChange?: (size: number) => void;
		onRowClick?: (row: T) => void;
		/** Highlights the row whose details are open */
		activeRowId?: string | null;
		/** Shows checkboxes; selected rows are passed to `bulkActions` */
		selectable?: boolean;
		/** Search, filters etc. rendered left in the toolbar */
		toolbar?: Snippet;
		/** Rendered above the table while rows are selected */
		bulkActions?: Snippet<[{ rows: T[]; clear: () => void }]>;
		/** Card layout for phones; the table scrolls horizontally if omitted */
		mobileRow?: Snippet<[T]>;
		emptyTitle?: string;
		emptyDescription?: string;
		/** Key for remembering hidden columns in localStorage */
		storageKey?: string;
	}

	let {
		columns,
		data,
		getRowId,
		total,
		page,
		pageSize,
		loading = false,
		sort = '',
		dir = 'desc',
		onSortChange,
		onPageChange,
		onPageSizeChange,
		onRowClick,
		activeRowId = null,
		selectable = false,
		toolbar,
		bulkActions,
		mobileRow,
		emptyTitle,
		emptyDescription,
		storageKey
	}: Props = $props();

	function loadVisibility(): VisibilityState {
		const initial: VisibilityState = {};
		for (const column of columns) {
			if (column.meta.hidden && column.id) initial[column.id] = false;
		}
		if (!storageKey || typeof localStorage === 'undefined') return initial;
		try {
			return { ...initial, ...JSON.parse(localStorage.getItem(`admin-columns:${storageKey}`) ?? '{}') };
		} catch {
			return initial;
		}
	}

	let columnVisibility = $state<VisibilityState>(loadVisibility());
	let rowSelection = $state<RowSelectionState>({});

	$effect(() => {
		if (!storageKey) return;
		try {
			localStorage.setItem(`admin-columns:${storageKey}`, JSON.stringify(columnVisibility));
		} catch {
			// Storage can be unavailable (private mode); visibility then lasts for the visit
		}
	});

	// Selection only applies to the rows on screen
	$effect(() => {
		void data;
		rowSelection = {};
	});

	const table = createSvelteTable({
		get data() {
			return data;
		},
		get columns() {
			return columns;
		},
		getRowId: (row) => getRowId(row),
		getCoreRowModel: getCoreRowModel(),
		manualPagination: true,
		manualSorting: true,
		enableRowSelection: () => selectable,
		state: {
			get columnVisibility() {
				return columnVisibility;
			},
			get rowSelection() {
				return rowSelection;
			}
		},
		onColumnVisibilityChange: (updater) => {
			columnVisibility = typeof updater === 'function' ? updater(columnVisibility) : updater;
		},
		onRowSelectionChange: (updater) => {
			rowSelection = typeof updater === 'function' ? updater(rowSelection) : updater;
		}
	});

	const selectedRows = $derived(
		Object.keys(rowSelection).length === 0 ? [] : table.getSelectedRowModel().rows.map((r) => r.original)
	);
	const visibleColumnCount = $derived(table.getVisibleLeafColumns().length + (selectable ? 1 : 0));

	function toggleSort(key: string) {
		if (!onSortChange) return;
		if (sort === key) onSortChange(key, dir === 'asc' ? 'desc' : 'asc');
		else onSortChange(key, key === 'title' || key === 'email' || key === 'displayName' ? 'asc' : 'desc');
	}

	function ariaSort(key: string | undefined): 'ascending' | 'descending' | 'none' | undefined {
		if (!key) return undefined;
		if (sort !== key) return 'none';
		return dir === 'asc' ? 'ascending' : 'descending';
	}

	function rowKeydown(event: KeyboardEvent, row: T) {
		if (!onRowClick) return;
		if (event.target !== event.currentTarget) return;
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			onRowClick(row);
		}
	}

	function isInteractive(target: EventTarget | null): boolean {
		return target instanceof Element && !!target.closest('button, a, input, [role="checkbox"], [role="menuitem"]');
	}
</script>

<div class="space-y-3">
	<div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
		<div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
			{@render toolbar?.()}
		</div>
		<DataTableViewOptions {table} />
	</div>

	{#if bulkActions && selectedRows.length > 0}
		<div
			class="flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm"
			role="region"
			aria-label={$t('admin.table.bulkRegion')}
		>
			<span class="font-medium">{$t('admin.table.selected', { values: { count: selectedRows.length } })}</span>
			<div class="ml-auto flex flex-wrap items-center gap-2">
				{@render bulkActions({ rows: selectedRows, clear: () => (rowSelection = {}) })}
			</div>
		</div>
	{/if}

	<!-- Phones: cards -->
	{#if mobileRow}
		<div class="space-y-2 md:hidden">
			{#if loading && data.length === 0}
				{#each Array(5) as _, i (i)}
					<Skeleton class="h-20 w-full rounded-lg" />
				{/each}
			{:else if data.length === 0}
				{@render empty()}
			{:else}
				{#each data as row (getRowId(row))}
					{#if onRowClick}
						<button
							type="button"
							class={cn(
								'block w-full rounded-lg border bg-card p-3 text-left transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
								activeRowId === getRowId(row) && 'border-primary/50 bg-primary/5',
								loading && 'opacity-60'
							)}
							onclick={() => onRowClick(row)}
						>
							{@render mobileRow(row)}
						</button>
					{:else}
						<div class="rounded-lg border bg-card p-3">{@render mobileRow(row)}</div>
					{/if}
				{/each}
			{/if}
		</div>
	{/if}

	<div class={cn('overflow-hidden rounded-lg border bg-card', mobileRow && 'hidden md:block')}>
		<div class="max-h-[calc(100svh-15rem)] min-h-40 overflow-auto">
			<table class="w-full caption-bottom text-sm" aria-busy={loading}>
				<thead class="sticky top-0 z-10 bg-muted/80 backdrop-blur supports-[backdrop-filter]:bg-muted/60">
					{#each table.getHeaderGroups() as headerGroup (headerGroup.id)}
						<tr class="border-b">
							{#if selectable}
								<th class="w-10 px-3">
									<Checkbox
										checked={table.getIsAllPageRowsSelected()}
										indeterminate={table.getIsSomePageRowsSelected() && !table.getIsAllPageRowsSelected()}
										onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
										aria-label={$t('admin.table.selectAll')}
									/>
								</th>
							{/if}
							{#each headerGroup.headers as header (header.id)}
								{@const meta = header.column.columnDef.meta as AdminColumnMeta}
								<th
									class={cn(
										'h-10 px-3 text-left align-middle text-xs font-medium whitespace-nowrap text-muted-foreground',
										meta.class
									)}
									aria-sort={ariaSort(meta.sortKey)}
									scope="col"
								>
									{#if meta.sortKey && onSortChange}
										{@const key = meta.sortKey}
										<button
											type="button"
											class="-mx-1.5 inline-flex items-center gap-1 rounded px-1.5 py-1 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {sort === key ? 'text-foreground' : ''}"
											onclick={() => toggleSort(key)}
										>
											{meta.label}
											{#if sort !== key}
												<ArrowUpDown class="size-3.5 opacity-50" aria-hidden="true" />
											{:else if dir === 'asc'}
												<ArrowUp class="size-3.5" aria-hidden="true" />
											{:else}
												<ArrowDown class="size-3.5" aria-hidden="true" />
											{/if}
										</button>
									{:else}
										{meta.label}
									{/if}
								</th>
							{/each}
						</tr>
					{/each}
				</thead>
				<tbody class={cn('[&_tr:last-child]:border-0', loading && data.length > 0 && 'opacity-60 transition-opacity')}>
					{#if loading && data.length === 0}
						{#each Array(8) as _, i (i)}
							<tr class="border-b">
								{#each Array(visibleColumnCount) as __, j (j)}
									<td class="px-3 py-3"><Skeleton class="h-4 w-full max-w-40" /></td>
								{/each}
							</tr>
						{/each}
					{:else if data.length === 0}
						<tr>
							<td colspan={visibleColumnCount}>{@render empty()}</td>
						</tr>
					{:else}
						{#each table.getRowModel().rows as row (row.id)}
							<tr
								class={cn(
									'border-b transition-colors hover:bg-muted/40',
									onRowClick && 'cursor-pointer focus-visible:bg-muted/60 focus-visible:outline-none',
									(row.getIsSelected() || activeRowId === row.id) && 'bg-primary/5 hover:bg-primary/8'
								)}
								tabindex={onRowClick ? 0 : undefined}
								onclick={(e) => {
									if (onRowClick && !isInteractive(e.target)) onRowClick(row.original);
								}}
								onkeydown={(e) => rowKeydown(e, row.original)}
								data-state={row.getIsSelected() ? 'selected' : undefined}
							>
								{#if selectable}
									<td class="w-10 px-3">
										<Checkbox
											checked={row.getIsSelected()}
											onCheckedChange={(value) => row.toggleSelected(!!value)}
											aria-label={$t('admin.table.selectRow')}
										/>
									</td>
								{/if}
								{#each row.getVisibleCells() as cell (cell.id)}
									{@const meta = cell.column.columnDef.meta as AdminColumnMeta}
									<td class={cn('px-3 py-2.5 align-middle', meta.class)}>
										<FlexRender content={cell.column.columnDef.cell} context={cell.getContext()} />
									</td>
								{/each}
							</tr>
						{/each}
					{/if}
				</tbody>
			</table>
		</div>
	</div>

	<DataTablePagination {page} {pageSize} {total} {loading} {onPageChange} {onPageSizeChange} />
</div>

{#snippet empty()}
	<Empty.Root class="py-10">
		<Empty.Header>
			<Empty.Media variant="icon"><Inbox aria-hidden="true" /></Empty.Media>
			<Empty.Title>{emptyTitle ?? $t('admin.table.emptyTitle')}</Empty.Title>
			<Empty.Description>{emptyDescription ?? $t('admin.table.emptyDescription')}</Empty.Description>
		</Empty.Header>
	</Empty.Root>
{/snippet}
