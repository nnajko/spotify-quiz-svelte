<script lang="ts">
	import { t, locale } from '$lib/i18n';
	import { getAdminUsers, grantCredit, createUser } from '$lib/api/admin';
	import type { AdminUserListItem, AdminUserSort, PagedResult } from '$lib/types/admin';
	import type { RegisterRequest, UserRole } from '$lib/types/api';
	import { translateError } from '$lib/utils/translate-error';
	import { formatRelativeTime } from '$lib/utils/relative-time';
	import { formatDate } from '$lib/utils/date-format';
	import PageHeader from '$lib/components/admin/PageHeader.svelte';
	import StatusDot from '$lib/components/admin/StatusDot.svelte';
	import UserSheet from '$lib/components/admin/UserSheet.svelte';
	import { createUrlQuery } from '$lib/components/admin/url-query';
	import { DataTable, DataTableFacet, DataTableSearch, type AdminColumn } from '$lib/components/admin/data-table';
	import { renderSnippet } from '$lib/components/ui/data-table';
	import * as Avatar from '$lib/components/ui/avatar';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import ResponsiveDialog from '$lib/components/app/ResponsiveDialog.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { toast } from 'svelte-sonner';
	import { Coins, Copy, Ellipsis, Loader2, Plus, UserRound, X } from '@lucide/svelte';

	const SORTS: AdminUserSort[] = ['createdOnUtc', 'lastSeenOnUtc', 'email', 'displayName', 'quizCount'];

	const query = createUrlQuery({
		page: '1',
		pageSize: '20',
		search: '',
		role: '',
		verified: '',
		sort: 'createdOnUtc',
		dir: 'desc',
		user: ''
	});

	const params = $derived({
		page: query.getNumber('page'),
		pageSize: Math.min(100, query.getNumber('pageSize')),
		search: query.get('search'),
		role: (query.get('role') === 'Admin' || query.get('role') === 'User' ? query.get('role') : '') as UserRole | '',
		verified: query.get('verified') === 'true' ? true : query.get('verified') === 'false' ? false : null,
		sort: (SORTS.includes(query.get('sort') as AdminUserSort) ? query.get('sort') : 'createdOnUtc') as AdminUserSort,
		dir: (query.get('dir') === 'asc' ? 'asc' : 'desc') as 'asc' | 'desc'
	});
	const openUserId = $derived(query.get('user') || null);

	let result = $state<PagedResult<AdminUserListItem> | null>(null);
	let loading = $state(true);
	let requestId = 0;

	async function load() {
		const id = ++requestId;
		loading = true;
		const response = await getAdminUsers(params);
		if (id !== requestId) return;
		if (response.success) result = response.data;
		else toast.error($t('admin.users.toast.loadError'), { description: translateError(response.error) });
		loading = false;
	}

	// Reload whenever the list parameters in the URL change (not when only the sheet opens)
	const listKey = $derived(JSON.stringify(params));
	$effect(() => {
		void listKey;
		void load();
	});

	const lang = $derived($locale ?? 'sv');
	const filtersActive = $derived(!!params.search || !!params.role || params.verified !== null);

	function openUser(user: AdminUserListItem) {
		query.set({ user: user.id, page: params.page });
	}

	async function grantOne(users: AdminUserListItem[]) {
		let ok = 0;
		for (const user of users) {
			const response = await grantCredit(user.id);
			if (response.success) ok++;
		}
		if (ok > 0) toast.success($t('admin.users.toast.granted', { values: { count: ok } }));
		if (ok < users.length) toast.error($t('admin.users.toast.creditError'));
		void load();
	}

	async function copyEmails(users: AdminUserListItem[]) {
		try {
			await navigator.clipboard.writeText(users.map((u) => u.email).join(', '));
			toast.success($t('admin.users.emailsCopied', { values: { count: users.length } }));
		} catch {
			toast.error($t('admin.users.copyFailed'));
		}
	}

	// Create user
	let createOpen = $state(false);
	let creating = $state(false);
	let form = $state<RegisterRequest>({ email: '', firstName: '', lastName: '', password: '' });
	const formValid = $derived(
		!!form.email.trim() && !!form.firstName.trim() && !!form.lastName.trim() && form.password.trim().length >= 8
	);

	async function submitCreate(event: SubmitEvent) {
		event.preventDefault();
		if (!formValid) return;
		creating = true;
		const response = await createUser({
			email: form.email.trim(),
			firstName: form.firstName.trim(),
			lastName: form.lastName.trim(),
			password: form.password
		});
		creating = false;
		if (response.success) {
			toast.success(
				$t('admin.users.toast.userCreated', { values: { name: `${response.data.firstName} ${response.data.lastName}` } })
			);
			createOpen = false;
			form = { email: '', firstName: '', lastName: '', password: '' };
			query.set({ user: response.data.id, search: '', page: 1 });
		} else {
			toast.error($t('admin.users.toast.createError'), { description: translateError(response.error) });
		}
	}

	function initials(name: string): string {
		return name
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((p) => p[0]?.toUpperCase())
			.join('');
	}

	const columns: AdminColumn<AdminUserListItem>[] = $derived([
		{
			id: 'user',
			meta: { label: $t('admin.users.table.name'), sortKey: 'displayName' },
			enableHiding: false,
			cell: ({ row }) => renderSnippet(userCell, row.original)
		},
		{
			id: 'role',
			meta: { label: $t('admin.users.table.role') },
			cell: ({ row }) => renderSnippet(roleCell, row.original)
		},
		{
			id: 'status',
			meta: { label: $t('admin.users.table.status') },
			cell: ({ row }) => renderSnippet(statusCell, row.original)
		},
		{
			id: 'quizCount',
			meta: { label: $t('admin.users.table.quizzes'), sortKey: 'quizCount', class: 'text-right' },
			cell: ({ row }) => row.original.quizCount
		},
		{
			id: 'credits',
			meta: { label: $t('admin.users.table.credits'), class: 'text-right' },
			cell: ({ row }) => row.original.creditBalance
		},
		{
			id: 'created',
			meta: { label: $t('admin.users.table.created'), sortKey: 'createdOnUtc' },
			cell: ({ row }) => renderSnippet(dateCell, row.original.createdOnUtc)
		},
		{
			id: 'lastSeen',
			meta: { label: $t('admin.users.table.lastSeen'), sortKey: 'lastSeenOnUtc' },
			cell: ({ row }) => renderSnippet(relativeCell, row.original.lastSeenOnUtc)
		},
		{
			id: 'email',
			meta: { label: $t('admin.users.table.email'), sortKey: 'email', hidden: true },
			cell: ({ row }) => row.original.email
		},
		{
			id: 'actions',
			meta: { label: '', class: 'w-10 text-right' },
			enableHiding: false,
			cell: ({ row }) => renderSnippet(actionsCell, row.original)
		}
	]);
</script>

<PageHeader title={$t('admin.users.title')} description={$t('admin.users.description')}>
	{#snippet actions()}
		<Button onclick={() => (createOpen = true)}>
			<Plus class="size-4" aria-hidden="true" />{$t('admin.users.createUser')}
		</Button>
	{/snippet}
</PageHeader>

<DataTable
	{columns}
	data={result?.items ?? []}
	getRowId={(u) => u.id}
	total={result?.totalCount ?? 0}
	page={params.page}
	pageSize={params.pageSize}
	{loading}
	sort={params.sort}
	dir={params.dir}
	onSortChange={(sort, dir) => query.set({ sort, dir })}
	onPageChange={(p) => query.set({ page: p })}
	onPageSizeChange={(size) => query.set({ pageSize: size })}
	onRowClick={openUser}
	activeRowId={openUserId}
	selectable
	storageKey="users"
	emptyTitle={filtersActive ? $t('admin.users.noResults') : $t('admin.users.empty')}
	emptyDescription={filtersActive ? $t('admin.table.tryOtherFilters') : undefined}
>
	{#snippet toolbar()}
		<DataTableSearch
			value={params.search}
			placeholder={$t('admin.users.searchPlaceholder')}
			onSearch={(search) => query.set({ search }, { replace: true })}
		/>
		<DataTableFacet
			title={$t('admin.users.table.role')}
			value={params.role}
			options={[
				{ value: 'User', label: $t('admin.users.roles.user') },
				{ value: 'Admin', label: $t('admin.users.roles.admin') }
			]}
			onChange={(role) => query.set({ role })}
		/>
		<DataTableFacet
			title={$t('admin.users.table.status')}
			value={params.verified === null ? '' : String(params.verified)}
			options={[
				{ value: 'true', label: $t('admin.users.verified') },
				{ value: 'false', label: $t('admin.users.unverified') }
			]}
			onChange={(verified) => query.set({ verified })}
		/>
		{#if filtersActive}
			<Button variant="ghost" size="sm" class="h-8" onclick={() => query.set({ search: '', role: '', verified: '' })}>
				{$t('admin.table.reset')}<X class="size-4" aria-hidden="true" />
			</Button>
		{/if}
	{/snippet}

	{#snippet bulkActions({ rows, clear })}
		<Button size="sm" variant="outline" onclick={() => copyEmails(rows)}>
			<Copy class="size-4" aria-hidden="true" />{$t('admin.users.bulk.copyEmails')}
		</Button>
		<Button size="sm" onclick={async () => { await grantOne(rows); clear(); }}>
			<Coins class="size-4" aria-hidden="true" />{$t('admin.users.bulk.grantCredit')}
		</Button>
	{/snippet}

	{#snippet mobileRow(user: AdminUserListItem)}
		<div class="flex items-center gap-3">
			<Avatar.Root class="size-9">
				<Avatar.Fallback class="text-xs">{initials(user.displayName)}</Avatar.Fallback>
			</Avatar.Root>
			<div class="min-w-0 flex-1">
				<p class="truncate text-sm font-medium">{user.displayName}</p>
				<p class="truncate text-xs text-muted-foreground">{user.email}</p>
			</div>
			<div class="flex flex-col items-end gap-1 text-xs text-muted-foreground">
				{@render statusCell(user)}
				<span class="tabular-nums">{$t('admin.users.mobileSummary', { values: { quizzes: user.quizCount, credits: user.creditBalance } })}</span>
			</div>
		</div>
	{/snippet}
</DataTable>

<UserSheet userId={openUserId} onClose={() => query.set({ user: '', page: params.page }, { replace: true })} onChanged={load} />

<ResponsiveDialog
	bind:open={createOpen}
	title={$t('admin.users.createModal.title')}
	description={$t('admin.users.createModal.description')}
>
	<form class="space-y-4" onsubmit={submitCreate}>
		<div class="space-y-2">
			<Label for="create-email">{$t('admin.users.createModal.emailLabel')}</Label>
			<Input id="create-email" type="email" autocomplete="off" placeholder={$t('admin.users.createModal.emailPlaceholder')} bind:value={form.email} />
		</div>
		<div class="grid grid-cols-2 gap-3">
			<div class="space-y-2">
				<Label for="create-first">{$t('admin.users.createModal.firstNameLabel')}</Label>
				<Input id="create-first" bind:value={form.firstName} />
			</div>
			<div class="space-y-2">
				<Label for="create-last">{$t('admin.users.createModal.lastNameLabel')}</Label>
				<Input id="create-last" bind:value={form.lastName} />
			</div>
		</div>
		<div class="space-y-2">
			<Label for="create-password">{$t('admin.users.createModal.passwordLabel')}</Label>
			<Input id="create-password" type="password" autocomplete="new-password" placeholder={$t('admin.users.createModal.passwordPlaceholder')} bind:value={form.password} />
		</div>
		<div class="flex justify-end gap-2 pt-2">
			<Button type="button" variant="outline" onclick={() => (createOpen = false)}>{$t('common.cancel')}</Button>
			<Button type="submit" disabled={creating || !formValid}>
				{#if creating}<Loader2 class="size-4 animate-spin" aria-hidden="true" />{/if}
				{$t('admin.users.createModal.submit')}
			</Button>
		</div>
	</form>
</ResponsiveDialog>

{#snippet userCell(user: AdminUserListItem)}
	<div class="flex min-w-0 items-center gap-3">
		<Avatar.Root class="size-8">
			<Avatar.Fallback class="text-xs">{initials(user.displayName)}</Avatar.Fallback>
		</Avatar.Root>
		<div class="min-w-0">
			<p class="truncate font-medium">{user.displayName}</p>
			<p class="truncate text-xs text-muted-foreground">{user.email}</p>
		</div>
	</div>
{/snippet}

{#snippet roleCell(user: AdminUserListItem)}
	{#if user.role === 'Admin'}
		<StatusDot tone="info">{$t('admin.users.roles.admin')}</StatusDot>
	{:else}
		<span class="text-muted-foreground">{$t('admin.users.roles.user')}</span>
	{/if}
{/snippet}

{#snippet statusCell(user: AdminUserListItem)}
	{#if user.emailVerified}
		<StatusDot tone="success">{$t('admin.users.verified')}</StatusDot>
	{:else}
		<StatusDot tone="warning">{$t('admin.users.unverified')}</StatusDot>
	{/if}
{/snippet}

{#snippet dateCell(value: string | null)}
	<span class="whitespace-nowrap text-muted-foreground">{value ? formatDate(value, lang) : '–'}</span>
{/snippet}

{#snippet relativeCell(value: string | null)}
	<span class="whitespace-nowrap text-muted-foreground">
		{value ? formatRelativeTime(value, lang) : $t('admin.users.table.neverSeen')}
	</span>
{/snippet}

{#snippet actionsCell(user: AdminUserListItem)}
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant="ghost" size="icon" class="size-8" aria-label={$t('admin.table.rowActions', { values: { name: user.displayName } })}>
					<Ellipsis class="size-4" aria-hidden="true" />
				</Button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="end">
			<DropdownMenu.Item onclick={() => openUser(user)}>
				<UserRound class="mr-2 size-4" aria-hidden="true" />{$t('admin.users.openDetails')}
			</DropdownMenu.Item>
			<DropdownMenu.Item onclick={() => grantOne([user])}>
				<Coins class="mr-2 size-4" aria-hidden="true" />{$t('admin.users.bulk.grantCredit')}
			</DropdownMenu.Item>
			<DropdownMenu.Item onclick={() => copyEmails([user])}>
				<Copy class="mr-2 size-4" aria-hidden="true" />{$t('admin.users.copyEmail')}
			</DropdownMenu.Item>
		</DropdownMenu.Content>
	</DropdownMenu.Root>
{/snippet}
