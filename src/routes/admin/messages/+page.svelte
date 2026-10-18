<script lang="ts">
	import { t, locale } from '$lib/i18n';
	import { formatDateTime } from '$lib/utils/date-format';
	import { formatRelativeTime } from '$lib/utils/relative-time';
	import { getContactMessages, markContactMessageRead, deleteContactMessage } from '$lib/api/admin';
	import type { ContactMessage, ContactMessagesResponse } from '$lib/types/api';
	import { askConfirm } from '$lib/stores/confirm.svelte';
	import { adminBadges } from '$lib/stores/admin-badges.svelte';
	import PageHeader from '$lib/components/admin/PageHeader.svelte';
	import { createUrlQuery } from '$lib/components/admin/url-query';
	import { DataTable, DataTableSearch, type AdminColumn } from '$lib/components/admin/data-table';
	import { renderSnippet } from '$lib/components/ui/data-table';
	import * as Tabs from '$lib/components/ui/tabs';
	import * as Sheet from '$lib/components/ui/sheet';
	import { Button } from '$lib/components/ui/button';
	import { toast } from 'svelte-sonner';
	import { Badge } from '$lib/components/ui/badge';
	import { CheckCheck, Copy, Mail, MessageSquareHeart, Reply, Trash2 } from '@lucide/svelte';

	type MessageStatus = 'all' | 'unread' | 'read';
	type MessageKind = 'all' | 'contact' | 'feedback';

	/** Feedback ratings: 1 (🙁) to 4 (😍). */
	const RATING_EMOJI: Record<number, string> = { 1: '🙁', 2: '😐', 3: '🙂', 4: '😍' };

	const query = createUrlQuery({ page: '1', pageSize: '20', status: 'all', kind: 'all', search: '', message: '' });

	const params = $derived({
		page: query.getNumber('page'),
		pageSize: Math.min(100, query.getNumber('pageSize')),
		status: (['all', 'unread', 'read'].includes(query.get('status')) ? query.get('status') : 'all') as MessageStatus,
		kind: (['all', 'contact', 'feedback'].includes(query.get('kind')) ? query.get('kind') : 'all') as MessageKind,
		search: query.get('search')
	});

	let data = $state<ContactMessagesResponse | null>(null);
	let loading = $state(true);
	let requestId = 0;

	async function load() {
		const id = ++requestId;
		loading = true;
		const result = await getContactMessages(params.page, params.pageSize, {
			status: params.status,
			kind: params.kind,
			search: params.search
		});
		if (id !== requestId) return;
		if (result.success) data = result.data;
		else toast.error($t('admin.messages.toast.loadError'));
		loading = false;
	}

	const listKey = $derived(JSON.stringify(params));
	$effect(() => {
		void listKey;
		void load();
	});

	const lang = $derived($locale ?? 'sv');
	const openMessage = $derived(data?.items.find((m) => m.id === query.get('message')) ?? null);

	// Opening an unread message marks it as read
	$effect(() => {
		const message = openMessage;
		if (message && !message.isRead) void markRead([message], true);
	});

	async function markRead(messages: ContactMessage[], silent = false) {
		const unread = messages.filter((m) => !m.isRead);
		for (const message of unread) {
			const result = await markContactMessageRead(message.id);
			if (result.success && data) {
				data.items = data.items.map((m) =>
					m.id === message.id ? { ...m, isRead: true, readAt: new Date().toISOString() } : m
				);
			} else if (!result.success) {
				toast.error($t('admin.messages.toast.markReadError'));
			}
		}
		if (unread.length > 0) {
			void adminBadges.refresh();
			if (!silent) toast.success($t('admin.messages.toast.markedRead'));
		}
	}

	async function remove(messages: ContactMessage[]) {
		const ok = await askConfirm({
			title:
				messages.length === 1
					? $t('admin.messages.deleteDialog.title')
					: $t('admin.messages.deleteDialog.titleMany', { values: { count: messages.length } }),
			description:
				messages.length === 1
					? $t('admin.messages.deleteDialog.description', { values: { email: senderLabel(messages[0]) } })
					: undefined,
			confirmLabel: $t('common.delete'),
			destructive: true
		});
		if (!ok) return;
		let failed = 0;
		for (const message of messages) {
			const result = await deleteContactMessage(message.id);
			if (!result.success) failed++;
		}
		if (failed === 0) toast.success($t('admin.messages.toast.deleted'));
		else toast.error($t('admin.messages.toast.deleteError'));
		if (messages.some((m) => m.id === query.get('message'))) {
			query.set({ message: '', page: params.page }, { replace: true });
		}
		void adminBadges.refresh();
		await load();
	}

	/** Anonymous feedback has no email address. */
	function senderLabel(message: ContactMessage): string {
		return message.email || $t('admin.messages.feedback.anonymous');
	}

	async function copyEmail(email: string) {
		try {
			await navigator.clipboard.writeText(email);
			toast.success($t('admin.users.emailCopied'));
		} catch {
			toast.error($t('admin.users.copyFailed'));
		}
	}

	const columns: AdminColumn<ContactMessage>[] = $derived([
		{
			id: 'from',
			meta: { label: $t('admin.messages.table.email') },
			enableHiding: false,
			cell: ({ row }) => renderSnippet(fromCell, row.original)
		},
		{
			id: 'message',
			meta: { label: $t('admin.messages.table.message') },
			cell: ({ row }) => renderSnippet(messageCell, row.original)
		},
		{
			id: 'received',
			meta: { label: $t('admin.messages.table.receivedAt'), class: 'text-right' },
			cell: ({ row }) => renderSnippet(dateCell, row.original)
		}
	]);
</script>

<PageHeader title={$t('admin.messages.title')} description={$t('admin.messages.description')} />

<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
<Tabs.Root value={params.status} onValueChange={(status) => query.set({ status })}>
	<Tabs.List>
		<Tabs.Trigger value="all">{$t('admin.messages.tabs.all')}</Tabs.Trigger>
		<Tabs.Trigger value="unread" class="gap-1.5">
			{$t('admin.messages.tabs.unread')}
			{#if adminBadges.counts.unreadMessages > 0}
				<span class="rounded-full bg-primary/15 px-1.5 text-xs font-semibold text-primary tabular-nums">{adminBadges.counts.unreadMessages}</span>
			{/if}
		</Tabs.Trigger>
		<Tabs.Trigger value="read">{$t('admin.messages.tabs.read')}</Tabs.Trigger>
	</Tabs.List>
</Tabs.Root>
<Tabs.Root value={params.kind} onValueChange={(kind) => query.set({ kind })}>
	<Tabs.List aria-label={$t('admin.messages.kinds.label')}>
		<Tabs.Trigger value="all">{$t('admin.messages.kinds.all')}</Tabs.Trigger>
		<Tabs.Trigger value="contact">{$t('admin.messages.kinds.contact')}</Tabs.Trigger>
		<Tabs.Trigger value="feedback" class="gap-1.5">
			<MessageSquareHeart class="size-3.5" aria-hidden="true" />{$t('admin.messages.kinds.feedback')}
		</Tabs.Trigger>
	</Tabs.List>
</Tabs.Root>
</div>

<DataTable
	{columns}
	data={data?.items ?? []}
	getRowId={(m) => m.id}
	total={data?.totalCount ?? 0}
	page={params.page}
	pageSize={params.pageSize}
	{loading}
	onPageChange={(p) => query.set({ page: p })}
	onPageSizeChange={(size) => query.set({ pageSize: size })}
	onRowClick={(m) => query.set({ message: m.id, page: params.page })}
	activeRowId={query.get('message') || null}
	selectable
	emptyTitle={$t('admin.messages.empty')}
	storageKey="messages"
>
	{#snippet toolbar()}
		<DataTableSearch
			value={params.search}
			placeholder={$t('admin.messages.searchPlaceholder')}
			onSearch={(search) => query.set({ search }, { replace: true })}
		/>
	{/snippet}

	{#snippet bulkActions({ rows, clear })}
		<Button size="sm" variant="outline" onclick={async () => { await markRead(rows); clear(); }}>
			<CheckCheck class="size-4" aria-hidden="true" />{$t('admin.messages.markRead')}
		</Button>
		<Button size="sm" variant="destructive" onclick={async () => { await remove(rows); clear(); }}>
			<Trash2 class="size-4" aria-hidden="true" />{$t('common.delete')}
		</Button>
	{/snippet}

	{#snippet mobileRow(message: ContactMessage)}
		<div class="space-y-1">
			<div class="flex items-center gap-2">
				{#if !message.isRead}<span class="size-2 rounded-full bg-primary" aria-label={$t('admin.messages.status.unread')}></span>{/if}
				<span class="truncate text-sm {message.isRead ? '' : 'font-semibold'}">{senderLabel(message)}</span>
				{@render kindBadge(message)}
				<span class="ml-auto shrink-0 text-xs text-muted-foreground">{formatRelativeTime(message.created, lang)}</span>
			</div>
			<p class="line-clamp-2 text-sm text-muted-foreground">{message.message}</p>
			{#if message.pagePath}<p class="truncate font-mono text-xs text-muted-foreground">{message.pagePath}</p>{/if}
		</div>
	{/snippet}
</DataTable>

<Sheet.Root
	open={!!openMessage}
	onOpenChange={(open) => !open && query.set({ message: '', page: params.page }, { replace: true })}
>
	<Sheet.Content class="w-full sm:max-w-lg">
		{#if openMessage}
			{@const message = openMessage}
			<Sheet.Header>
				<Sheet.Title class="flex items-center gap-2 pr-6">
					{#if message.kind === 'Feedback'}
						<MessageSquareHeart class="size-4 text-primary" aria-hidden="true" />
					{:else}
						<Mail class="size-4 text-muted-foreground" aria-hidden="true" />
					{/if}
					<span class="truncate">{senderLabel(message)}</span>
				</Sheet.Title>
				<Sheet.Description>{formatDateTime(message.created, lang)}</Sheet.Description>
			</Sheet.Header>
			<div class="flex-1 space-y-4 overflow-y-auto px-4">
				{#if message.kind === 'Feedback'}
					<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg border bg-muted/40 p-3 text-sm">
						<dt class="text-muted-foreground">{$t('admin.messages.feedback.rating')}</dt>
						<dd>
							{#if message.rating}
								<span aria-hidden="true">{RATING_EMOJI[message.rating]}</span>
								{$t('admin.messages.feedback.ratingValue', { values: { rating: message.rating } })}
							{:else}–{/if}
						</dd>
						<dt class="text-muted-foreground">{$t('admin.messages.feedback.page')}</dt>
						<dd class="truncate font-mono text-xs leading-5">{message.pagePath ?? '–'}</dd>
						<dt class="text-muted-foreground">{$t('admin.messages.feedback.device')}</dt>
						<dd>{message.deviceKind ? $t(`admin.messages.feedback.devices.${message.deviceKind}`) : '–'}</dd>
					</dl>
				{/if}
				{#if message.message}
					<p class="text-sm leading-relaxed whitespace-pre-wrap">{message.message}</p>
				{:else}
					<p class="text-sm text-muted-foreground">{$t('admin.messages.feedback.noText')}</p>
				{/if}
			</div>
			<Sheet.Footer class="flex-row flex-wrap justify-end gap-2 border-t">
				<Button variant="ghost" class="mr-auto text-destructive hover:text-destructive" onclick={() => remove([message])}>
					<Trash2 class="size-4" aria-hidden="true" />{$t('common.delete')}
				</Button>
				{#if message.email}
					<Button variant="outline" onclick={() => copyEmail(message.email)}>
						<Copy class="size-4" aria-hidden="true" />{$t('admin.users.copyEmail')}
					</Button>
					<Button href={`mailto:${message.email}?subject=${encodeURIComponent($t('admin.messages.replySubject'))}`}>
						<Reply class="size-4" aria-hidden="true" />{$t('admin.messages.reply')}
					</Button>
				{/if}
			</Sheet.Footer>
		{/if}
	</Sheet.Content>
</Sheet.Root>

{#snippet fromCell(message: ContactMessage)}
	<div class="flex items-center gap-2">
		<span
			class="size-2 shrink-0 rounded-full {message.isRead ? 'bg-transparent' : 'bg-primary'}"
			aria-label={message.isRead ? $t('admin.messages.status.read') : $t('admin.messages.status.unread')}
		></span>
		<span class="truncate {message.isRead ? '' : 'font-semibold'}">{senderLabel(message)}</span>
		{@render kindBadge(message)}
	</div>
{/snippet}

{#snippet kindBadge(message: ContactMessage)}
	{#if message.kind === 'Feedback'}
		<Badge variant="secondary" class="shrink-0 gap-1">
			{#if message.rating}<span aria-hidden="true">{RATING_EMOJI[message.rating]}</span>{/if}
			{$t('admin.messages.kinds.feedback')}
		</Badge>
	{/if}
{/snippet}

{#snippet messageCell(message: ContactMessage)}
	{#if message.message}
		<p class="line-clamp-1 max-w-xl {message.isRead ? 'text-muted-foreground' : ''}">{message.message}</p>
	{:else}
		<p class="text-sm italic text-muted-foreground">{$t('admin.messages.feedback.noText')}</p>
	{/if}
{/snippet}

{#snippet dateCell(message: ContactMessage)}
	<span class="whitespace-nowrap text-muted-foreground">{formatRelativeTime(message.created, lang)}</span>
{/snippet}
