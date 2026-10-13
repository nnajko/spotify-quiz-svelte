<script lang="ts">
	// Numbered pagination on top of the shadcn Pagination parts. With `href` every page is a real
	// link (crawlable, works without JS); otherwise the pages are buttons calling `onPageChange`.
	import * as Pagination from '$lib/components/ui/pagination';
	import { buttonVariants } from '$lib/components/ui/button';
	import { cn } from '$lib/utils';
	import { t } from '$lib/i18n';
	import { MediaQuery } from 'svelte/reactivity';
	import { ChevronLeft, ChevronRight } from '@lucide/svelte';

	let {
		page,
		totalPages,
		href,
		onPageChange,
		disabled = false,
		label,
		class: className
	}: {
		page: number;
		totalPages: number;
		href?: (page: number) => string;
		onPageChange?: (page: number) => void;
		disabled?: boolean;
		label?: string;
		class?: string;
	} = $props();

	const isWide = new MediaQuery('min-width: 640px');
</script>

{#if totalPages > 1}
	<Pagination.Root
		count={totalPages}
		perPage={1}
		{page}
		siblingCount={isWide.current ? 1 : 0}
		onPageChange={(next) => {
			if (next !== page) onPageChange?.(next);
		}}
		aria-label={label ?? $t('common.pagination.label')}
		class={className}
	>
		{#snippet children({ pages })}
			<Pagination.Content class="flex-wrap justify-center">
				<Pagination.Item>
					{#if href}
						{#if page > 1}
							<a
								href={href(page - 1)}
								rel="prev"
								class={cn(buttonVariants({ variant: 'ghost' }), 'pl-1.5')}
								aria-label={$t('common.pagination.previousPage')}
							>
								<ChevronLeft class="size-4" aria-hidden="true" />
								<span class="hidden sm:inline">{$t('common.pagination.previous')}</span>
							</a>
						{/if}
					{:else}
						<Pagination.PrevButton
							class="pl-1.5"
							aria-label={$t('common.pagination.previousPage')}
							disabled={disabled || page <= 1}
						>
							{#snippet child({ props })}
								<button {...props}>
									<ChevronLeft class="size-4" aria-hidden="true" />
									<span class="hidden sm:inline">{$t('common.pagination.previous')}</span>
								</button>
							{/snippet}
						</Pagination.PrevButton>
					{/if}
				</Pagination.Item>
				{#each pages as item (item.key)}
					<Pagination.Item>
						{#if item.type === 'ellipsis'}
							<span aria-hidden="true" class="flex size-8 items-center justify-center text-muted-foreground">…</span>
						{:else if href}
							<a
								href={href(item.value)}
								aria-current={item.value === page ? 'page' : undefined}
								aria-label={$t('common.pagination.page', { values: { page: item.value } })}
								class={buttonVariants({ size: 'icon', variant: item.value === page ? 'outline' : 'ghost' })}
							>
								{item.value}
							</a>
						{:else}
							<Pagination.Link
								page={item}
								isActive={item.value === page}
								{disabled}
								aria-label={$t('common.pagination.page', { values: { page: item.value } })}
							/>
						{/if}
					</Pagination.Item>
				{/each}
				<Pagination.Item>
					{#if href}
						{#if page < totalPages}
							<a
								href={href(page + 1)}
								rel="next"
								class={cn(buttonVariants({ variant: 'ghost' }), 'pr-1.5')}
								aria-label={$t('common.pagination.nextPage')}
							>
								<span class="hidden sm:inline">{$t('common.pagination.next')}</span>
								<ChevronRight class="size-4" aria-hidden="true" />
							</a>
						{/if}
					{:else}
						<Pagination.NextButton
							class="pr-1.5"
							aria-label={$t('common.pagination.nextPage')}
							disabled={disabled || page >= totalPages}
						>
							{#snippet child({ props })}
								<button {...props}>
									<span class="hidden sm:inline">{$t('common.pagination.next')}</span>
									<ChevronRight class="size-4" aria-hidden="true" />
								</button>
							{/snippet}
						</Pagination.NextButton>
					{/if}
				</Pagination.Item>
			</Pagination.Content>
		{/snippet}
	</Pagination.Root>
{/if}
