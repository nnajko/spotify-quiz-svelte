<script lang="ts">
	import { goto } from '$app/navigation';
	import { t } from '$lib/i18n';
	import * as Command from '$lib/components/ui/command';
	import { adminNav } from './nav';
	import { getAdminUsers, getAllQuizzes } from '$lib/api/admin';
	import type { AdminUserListItem } from '$lib/types/admin';
	import type { AdminQuizSummary } from '$lib/types/api';
	import { FileText, Loader2, User } from '@lucide/svelte';

	let { open = $bindable(false) }: { open?: boolean } = $props();

	let query = $state('');
	let users = $state<AdminUserListItem[]>([]);
	let quizzes = $state<AdminQuizSummary[]>([]);
	let searching = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	let requestId = 0;

	const pages = $derived.by(() => {
		const q = query.trim().toLowerCase();
		return adminNav.flatMap((group) =>
			group.items
				.filter((item) => {
					if (!q) return true;
					const haystack = [$t(item.labelKey), $t(group.labelKey), ...(item.keywords ?? [])]
						.join(' ')
						.toLowerCase();
					return haystack.includes(q);
				})
				.map((item) => ({ item, group }))
		);
	});

	function onKeydown(event: KeyboardEvent) {
		if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
			event.preventDefault();
			open = !open;
		}
	}

	$effect(() => {
		const q = query.trim();
		clearTimeout(timer);
		if (q.length < 2) {
			users = [];
			quizzes = [];
			searching = false;
			return;
		}
		searching = true;
		timer = setTimeout(async () => {
			const id = ++requestId;
			const [userResult, quizResult] = await Promise.all([
				getAdminUsers({ search: q, pageSize: 5 }),
				getAllQuizzes({ search: q, pageSize: 5 })
			]);
			if (id !== requestId) return;
			users = userResult.success ? userResult.data.items : [];
			quizzes = quizResult.success ? quizResult.data.items : [];
			searching = false;
		}, 250);
	});

	$effect(() => {
		if (!open) query = '';
	});

	function go(href: string) {
		open = false;
		void goto(href);
	}
</script>

<svelte:window onkeydown={onKeydown} />

<Command.Dialog
	bind:open
	shouldFilter={false}
	title={$t('admin.shell.command.title')}
	description={$t('admin.shell.command.description')}
>
	<Command.Input placeholder={$t('admin.shell.command.placeholder')} bind:value={query} />
	<Command.List>
		{#if searching}
			<Command.Loading>
				<div class="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground">
					<Loader2 class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
					{$t('admin.shell.command.searching')}
				</div>
			</Command.Loading>
		{/if}
		<Command.Empty>{$t('admin.shell.command.empty')}</Command.Empty>

		{#if pages.length > 0}
			<Command.Group heading={$t('admin.shell.command.pages')}>
				{#each pages as { item, group } (item.href)}
					<Command.Item value={`page:${item.href}`} onSelect={() => go(item.href)}>
						<item.icon class="text-muted-foreground" aria-hidden="true" />
						<span class="flex-1 truncate">{$t(item.labelKey)}</span>
						<span class="text-xs text-muted-foreground">{$t(group.labelKey)}</span>
					</Command.Item>
				{/each}
			</Command.Group>
		{/if}

		{#if users.length > 0}
			<Command.Separator />
			<Command.Group heading={$t('admin.shell.command.users')}>
				{#each users as user (user.id)}
					<Command.Item value={`user:${user.id}`} onSelect={() => go(`/admin/users?user=${user.id}`)}>
						<User class="text-muted-foreground" aria-hidden="true" />
						<span class="flex-1 truncate">{user.displayName}</span>
						<span class="max-w-[50%] truncate text-xs text-muted-foreground">{user.email}</span>
					</Command.Item>
				{/each}
			</Command.Group>
		{/if}

		{#if quizzes.length > 0}
			<Command.Separator />
			<Command.Group heading={$t('admin.shell.command.quizzes')}>
				{#each quizzes as quiz (quiz.id)}
					<Command.Item value={`quiz:${quiz.id}`} onSelect={() => go(`/admin/quizzes?quiz=${quiz.id}`)}>
						<FileText class="text-muted-foreground" aria-hidden="true" />
						<span class="flex-1 truncate">{quiz.title}</span>
						<span class="max-w-[50%] truncate text-xs text-muted-foreground">
							{quiz.ownerDisplayName ?? quiz.ownerName}
						</span>
					</Command.Item>
				{/each}
			</Command.Group>
		{/if}
	</Command.List>
</Command.Dialog>
