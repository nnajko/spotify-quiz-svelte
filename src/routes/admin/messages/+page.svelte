<script lang="ts">
	import { onMount } from 'svelte';
	import { t, locale } from '$lib/i18n';
	import { formatDateTime } from '$lib/utils/date-format';
	import {
		getContactMessages,
		markContactMessageRead,
		deleteContactMessage
	} from '$lib/api/admin';
	import type { ContactMessage } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import {
		Table,
		TableBody,
		TableCell,
		TableHead,
		TableHeader,
		TableRow
	} from '$lib/components/ui/table';
	import * as Dialog from '$lib/components/ui/dialog';
	import { toast } from 'svelte-sonner';
	import {
		Loader2,
		Trash2,
		CheckCircle,
		ChevronDown,
		ChevronRight,
		ChevronLeft,
		Mail,
		MailOpen
	} from '@lucide/svelte';

	let messages = $state<ContactMessage[]>([]);
	let isLoading = $state(true);
	let currentPage = $state(1);
	let totalPages = $state(1);
	let totalCount = $state(0);
	let pageSize = 20;

	let expandedMessageId = $state<string | null>(null);
	let markingReadFor = $state<string | null>(null);
	let deletingMessageId = $state<string | null>(null);
	let messageToDelete = $state<ContactMessage | null>(null);

	async function loadMessages(page: number = 1) {
		isLoading = true;
		const result = await getContactMessages(page, pageSize);

		if (result.success) {
			messages = result.data.items;
			currentPage = result.data.page;
			totalPages = result.data.totalPages;
			totalCount = result.data.totalCount;
		} else {
			toast.error($t('admin.messages.toast.loadError'));
		}

		isLoading = false;
	}

	async function handleMarkRead(message: ContactMessage) {
		if (message.isRead) return;

		markingReadFor = message.id;
		const result = await markContactMessageRead(message.id);

		if (result.success) {
			// Update local state
			const index = messages.findIndex((m) => m.id === message.id);
			if (index !== -1) {
				messages[index] = { ...messages[index], isRead: true, readAt: new Date().toISOString() };
			}
			toast.success($t('admin.messages.toast.markedRead'));
		} else {
			toast.error($t('admin.messages.toast.markReadError'));
		}

		markingReadFor = null;
	}

	async function handleDelete() {
		if (!messageToDelete) return;

		deletingMessageId = messageToDelete.id;
		const result = await deleteContactMessage(messageToDelete.id);

		if (result.success) {
			messages = messages.filter((m) => m.id !== messageToDelete!.id);
			totalCount -= 1;
			toast.success($t('admin.messages.toast.deleted'));
			// If page is now empty and not first page, go to previous page
			if (messages.length === 0 && currentPage > 1) {
				loadMessages(currentPage - 1);
			}
		} else {
			toast.error($t('admin.messages.toast.deleteError'));
		}

		deletingMessageId = null;
		messageToDelete = null;
	}

	function toggleExpand(messageId: string) {
		expandedMessageId = expandedMessageId === messageId ? null : messageId;
	}

	function formatDateSafe(dateString: string | null | undefined): string {
		if (!dateString) return '-';
		const date = new Date(dateString);
		if (isNaN(date.getTime())) return '-';
		return formatDateTime(dateString, $locale ?? 'sv');
	}

	function truncateMessage(message: string, maxLength: number = 80): string {
		if (message.length <= maxLength) return message;
		return message.substring(0, maxLength) + '...';
	}

	function getShowingRange(): { start: number; end: number } {
		const start = (currentPage - 1) * pageSize + 1;
		const end = Math.min(currentPage * pageSize, totalCount);
		return { start, end };
	}

	onMount(() => loadMessages());
</script>

<svelte:head>
	<title>{$t('admin.messages.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<div class="mb-8">
		<h1 class="text-3xl font-bold tracking-tight">{$t('admin.messages.title')}</h1>
		<p class="text-muted-foreground">{$t('admin.messages.description')}</p>
	</div>

	<!-- Messages Table -->
	{#if isLoading}
		<div class="space-y-2">
			{#each Array(5) as _}
				<Skeleton class="h-16 w-full" />
			{/each}
		</div>
	{:else if messages.length === 0}
		<div class="py-12 text-center">
			<Mail class="mx-auto h-12 w-12 text-muted-foreground/50" />
			<p class="mt-4 text-muted-foreground">{$t('admin.messages.empty')}</p>
		</div>
	{:else}
		<div class="rounded-md border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead class="w-8"></TableHead>
						<TableHead>{$t('admin.messages.table.email')}</TableHead>
						<TableHead class="hidden md:table-cell">{$t('admin.messages.table.message')}</TableHead>
						<TableHead>{$t('admin.messages.table.status')}</TableHead>
						<TableHead class="hidden sm:table-cell">{$t('admin.messages.table.receivedAt')}</TableHead>
						<TableHead class="text-right">{$t('admin.messages.table.actions')}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{#each messages as message (message.id)}
						<TableRow class={!message.isRead ? 'bg-muted/30' : ''}>
							<TableCell class="p-2">
							<Button
								variant="ghost"
								size="icon"
								class="h-8 w-8"
								onclick={() => toggleExpand(message.id)}
								aria-label={expandedMessageId === message.id ? $t('common.collapseMessage') : $t('common.expandMessage')}
							>
								{#if expandedMessageId === message.id}
									<ChevronDown class="h-4 w-4" />
								{:else}
									<ChevronRight class="h-4 w-4" />
								{/if}
							</Button>
							</TableCell>
							<TableCell class="font-medium">
								<div class="flex items-center gap-2">
									{#if message.isRead}
										<MailOpen class="h-4 w-4 text-muted-foreground" />
									{:else}
										<Mail class="h-4 w-4 text-primary" />
									{/if}
									<span class={!message.isRead ? 'font-semibold' : ''}>{message.email}</span>
								</div>
							</TableCell>
							<TableCell class="hidden max-w-md md:table-cell">
								<span class="text-sm text-muted-foreground">
									{truncateMessage(message.message)}
								</span>
							</TableCell>
							<TableCell>
								<Badge variant={message.isRead ? 'secondary' : 'default'}>
									{message.isRead ? $t('admin.messages.status.read') : $t('admin.messages.status.unread')}
								</Badge>
							</TableCell>
							<TableCell class="hidden text-sm text-muted-foreground sm:table-cell">
								{formatDateSafe(message.created)}
							</TableCell>
							<TableCell class="text-right">
								<div class="flex items-center justify-end gap-2">
									{#if !message.isRead}
										<Button
											variant="outline"
											size="sm"
											onclick={() => handleMarkRead(message)}
											disabled={markingReadFor === message.id}
										>
											{#if markingReadFor === message.id}
												<Loader2 class="h-4 w-4 animate-spin" />
											{:else}
												<CheckCircle class="h-4 w-4" />
											{/if}
											<span class="sr-only sm:not-sr-only sm:ml-2">{$t('admin.messages.markRead')}</span>
										</Button>
									{/if}
									<Button
										variant="outline"
										size="sm"
										class="text-destructive hover:bg-destructive hover:text-destructive-foreground"
										onclick={() => (messageToDelete = message)}
									>
										<Trash2 class="h-4 w-4" />
										<span class="sr-only">{$t('common.delete')}</span>
									</Button>
								</div>
							</TableCell>
						</TableRow>
						{#if expandedMessageId === message.id}
							<TableRow>
								<TableCell colspan={6} class="bg-muted/20 p-4">
									<div class="space-y-3">
										<div class="sm:hidden">
											<span class="text-xs font-medium text-muted-foreground">{$t('admin.messages.table.receivedAt')}:</span>
											<span class="ml-2 text-sm">{formatDateSafe(message.created)}</span>
										</div>
										<div>
											<span class="text-xs font-medium text-muted-foreground">{$t('admin.messages.table.message')}:</span>
											<p class="mt-1 whitespace-pre-wrap text-sm">{message.message}</p>
										</div>
									</div>
								</TableCell>
							</TableRow>
						{/if}
					{/each}
				</TableBody>
			</Table>
		</div>

		<!-- Pagination -->
		{#if totalPages > 1}
			{@const range = getShowingRange()}
			<div class="mt-4 flex items-center justify-between">
				<p class="text-sm text-muted-foreground">
					{$t('admin.messages.pagination.showing', { values: { start: range.start, end: range.end, total: totalCount } })}
				</p>
				<div class="flex items-center gap-2">
					<Button
						variant="outline"
						size="sm"
						onclick={() => loadMessages(currentPage - 1)}
						disabled={currentPage <= 1 || isLoading}
					>
						<ChevronLeft class="mr-1 h-4 w-4" />
						{$t('admin.messages.pagination.previous')}
					</Button>
					<span class="text-sm text-muted-foreground">
						{$t('admin.messages.pagination.page', { values: { current: currentPage, total: totalPages } })}
					</span>
					<Button
						variant="outline"
						size="sm"
						onclick={() => loadMessages(currentPage + 1)}
						disabled={currentPage >= totalPages || isLoading}
					>
						{$t('admin.messages.pagination.next')}
						<ChevronRight class="ml-1 h-4 w-4" />
					</Button>
				</div>
			</div>
		{/if}
	{/if}
</div>

<!-- Delete Confirmation Dialog -->
<Dialog.Root open={messageToDelete !== null} onOpenChange={(open) => !open && (messageToDelete = null)}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{$t('admin.messages.deleteDialog.title')}</Dialog.Title>
			<Dialog.Description>
				{$t('admin.messages.deleteDialog.description', { values: { email: messageToDelete?.email ?? '' } })}
			</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (messageToDelete = null)} disabled={deletingMessageId !== null}>
				{$t('common.cancel')}
			</Button>
			<Button
				variant="destructive"
				onclick={handleDelete}
				disabled={deletingMessageId !== null}
			>
				{#if deletingMessageId}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
					{$t('common.deleting')}
				{:else}
					{$t('common.delete')}
				{/if}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
