<script lang="ts">
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import * as Select from '$lib/components/ui/select';
	import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from '@lucide/svelte';

	interface Props {
		page: number;
		pageSize: number;
		total: number;
		loading?: boolean;
		onPageChange: (page: number) => void;
		onPageSizeChange?: (size: number) => void;
	}

	let { page, pageSize, total, loading = false, onPageChange, onPageSizeChange }: Props = $props();

	const sizes = [10, 20, 50, 100];
	const totalPages = $derived(Math.max(1, Math.ceil(total / pageSize)));
	const from = $derived(total === 0 ? 0 : (page - 1) * pageSize + 1);
	const to = $derived(Math.min(page * pageSize, total));
</script>

<div class="flex flex-col-reverse items-center justify-between gap-3 text-sm sm:flex-row">
	<p class="text-muted-foreground tabular-nums" aria-live="polite">
		{$t('admin.table.range', { values: { from, to, total } })}
	</p>
	<div class="flex flex-wrap items-center gap-x-5 gap-y-2">
		{#if onPageSizeChange}
			<div class="hidden items-center gap-2 sm:flex">
				<span class="text-muted-foreground">{$t('admin.table.rowsPerPage')}</span>
				<Select.Root
					type="single"
					value={String(pageSize)}
					onValueChange={(value) => onPageSizeChange(Number(value))}
				>
					<Select.Trigger size="sm" class="h-8 w-[4.5rem]" aria-label={$t('admin.table.rowsPerPage')}>
						{pageSize}
					</Select.Trigger>
					<Select.Content>
						{#each sizes as size (size)}
							<Select.Item value={String(size)} label={String(size)}>{size}</Select.Item>
						{/each}
					</Select.Content>
				</Select.Root>
			</div>
		{/if}
		<span class="tabular-nums">{$t('admin.table.pageOf', { values: { page, total: totalPages } })}</span>
		<div class="flex items-center gap-1">
			<Button
				variant="outline"
				size="icon"
				class="hidden size-8 sm:inline-flex"
				disabled={page <= 1 || loading}
				onclick={() => onPageChange(1)}
				aria-label={$t('admin.table.firstPage')}
			>
				<ChevronsLeft class="size-4" aria-hidden="true" />
			</Button>
			<Button
				variant="outline"
				size="icon"
				class="size-8"
				disabled={page <= 1 || loading}
				onclick={() => onPageChange(page - 1)}
				aria-label={$t('admin.table.previousPage')}
			>
				<ChevronLeft class="size-4" aria-hidden="true" />
			</Button>
			<Button
				variant="outline"
				size="icon"
				class="size-8"
				disabled={page >= totalPages || loading}
				onclick={() => onPageChange(page + 1)}
				aria-label={$t('admin.table.nextPage')}
			>
				<ChevronRight class="size-4" aria-hidden="true" />
			</Button>
			<Button
				variant="outline"
				size="icon"
				class="hidden size-8 sm:inline-flex"
				disabled={page >= totalPages || loading}
				onclick={() => onPageChange(totalPages)}
				aria-label={$t('admin.table.lastPage')}
			>
				<ChevronsRight class="size-4" aria-hidden="true" />
			</Button>
		</div>
	</div>
</div>
