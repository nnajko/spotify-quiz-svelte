<script lang="ts">
	import { t, locale } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import { askConfirm } from '$lib/stores/confirm.svelte';
	import { getAdminUser, adjustCredits, changeUserRole, deleteUser, updateUser } from '$lib/api/admin';
	import type { AdminUserDetail } from '$lib/types/admin';
	import type { CreditAdjustmentMode, UserRole } from '$lib/types/api';
	import { translateError } from '$lib/utils/translate-error';
	import { formatDateTime } from '$lib/utils/date-format';
	import { formatRelativeTime } from '$lib/utils/relative-time';
	import * as Sheet from '$lib/components/ui/sheet';
	import * as Avatar from '$lib/components/ui/avatar';
	import * as ToggleGroup from '$lib/components/ui/toggle-group';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Separator } from '$lib/components/ui/separator';
	import { ScrollArea } from '$lib/components/ui/scroll-area';
	import StatusDot from './StatusDot.svelte';
	import QuizStatusBadge from './QuizStatusBadge.svelte';
	import { toast } from 'svelte-sonner';
	import { Copy, Loader2, Shield, Trash2 } from '@lucide/svelte';

	interface Props {
		userId: string | null;
		onClose: () => void;
		/** Called after a change so the list can refresh */
		onChanged: () => void;
	}

	let { userId, onClose, onChanged }: Props = $props();

	let user = $state<AdminUserDetail | null>(null);
	let loading = $state(false);
	let failed = $state(false);

	let creditMode = $state<CreditAdjustmentMode>('Adjust');
	let creditAmount = $state(1);
	let savingCredits = $state(false);

	let role = $state<UserRole>('User');
	let savingRole = $state(false);

	let firstName = $state('');
	let lastName = $state('');
	let savingName = $state(false);

	const lang = $derived($locale ?? 'sv');
	const isSelf = $derived(!!user && user.id === auth.user?.id);
	const creditPreview = $derived(
		user ? (creditMode === 'Set' ? Math.max(0, creditAmount) : Math.max(0, user.creditBalance + creditAmount)) : 0
	);

	async function load(id: string) {
		loading = true;
		failed = false;
		const result = await getAdminUser(id);
		if (id !== userId) return;
		if (result.success) {
			user = result.data;
			role = result.data.role;
			// The API only has the combined display name; split it as a starting point
			const [first, ...rest] = result.data.displayName.split(' ');
			firstName = first ?? '';
			lastName = rest.join(' ');
		} else {
			failed = true;
		}
		loading = false;
	}

	$effect(() => {
		if (userId) {
			user = null;
			creditMode = 'Adjust';
			creditAmount = 1;
			void load(userId);
		}
	});

	async function saveCredits() {
		if (!user) return;
		savingCredits = true;
		const result = await adjustCredits(user.id, creditAmount, creditMode);
		savingCredits = false;
		if (result.success) {
			toast.success(
				$t('admin.users.toast.creditsAdjusted', {
					values: { name: user.displayName, credits: result.data.newBalance }
				})
			);
			await load(user.id);
			onChanged();
		} else {
			toast.error($t('admin.users.toast.creditError'), { description: translateError(result.error) });
		}
	}

	async function saveRole() {
		if (!user || role === user.role) return;
		if (role === 'Admin') {
			const ok = await askConfirm({
				title: $t('admin.users.roleModal.title'),
				description: $t('admin.users.roleModal.adminWarning'),
				confirmLabel: $t('admin.users.roleModal.confirm')
			});
			if (!ok) return;
		}
		savingRole = true;
		const result = await changeUserRole(user.id, role);
		savingRole = false;
		if (result.success) {
			toast.success(
				$t('admin.users.toast.roleChanged', {
					values: { name: user.displayName, role: $t(`admin.users.roles.${result.data.newRole.toLowerCase()}`) }
				})
			);
			user = { ...user, role: result.data.newRole };
			onChanged();
		} else {
			toast.error($t('admin.users.toast.roleChangeError'), { description: translateError(result.error) });
		}
	}

	async function saveName(event: SubmitEvent) {
		event.preventDefault();
		if (!user || !firstName.trim() || !lastName.trim()) return;
		savingName = true;
		const result = await updateUser(user.id, { firstName: firstName.trim(), lastName: lastName.trim() });
		savingName = false;
		if (result.success) {
			toast.success($t('admin.users.toast.userUpdated', { values: { name: `${firstName} ${lastName}` } }));
			await load(user.id);
			onChanged();
		} else {
			toast.error($t('admin.users.toast.updateError'), { description: translateError(result.error) });
		}
	}

	async function remove() {
		if (!user) return;
		const ok = await askConfirm({
			title: $t('admin.users.deleteModal.title'),
			description: `${$t('admin.users.deleteModal.description', {
				values: { name: user.displayName, email: user.email }
			})} ${$t('admin.users.deleteModal.warning')}`,
			confirmLabel: $t('admin.users.deleteModal.confirm'),
			destructive: true
		});
		if (!ok) return;
		const result = await deleteUser(user.id);
		if (result.success) {
			toast.success($t('admin.users.toast.userDeleted', { values: { name: user.displayName } }));
			onChanged();
			onClose();
		} else {
			toast.error($t('admin.users.toast.deleteError'), { description: translateError(result.error) });
		}
	}

	async function copyEmail() {
		if (!user) return;
		try {
			await navigator.clipboard.writeText(user.email);
			toast.success($t('admin.users.emailCopied'));
		} catch {
			toast.error($t('admin.users.copyFailed'));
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
</script>

<Sheet.Root open={!!userId} onOpenChange={(open) => !open && onClose()}>
	<Sheet.Content class="w-full gap-0 p-0 sm:max-w-lg">
		{#if !user}
			<Sheet.Header class="border-b p-6">
				<Sheet.Title>{$t('admin.users.sheet.loading')}</Sheet.Title>
				<Sheet.Description class="sr-only">{$t('admin.users.sheet.loading')}</Sheet.Description>
			</Sheet.Header>
			<div class="space-y-4 p-6">
				{#if failed}
					<p class="text-sm text-muted-foreground">{$t('admin.users.toast.loadError')}</p>
					<Button variant="outline" onclick={() => userId && load(userId)}>{$t('common.tryAgain')}</Button>
				{:else if loading}
					<Skeleton class="h-16 w-full" />
					<Skeleton class="h-32 w-full" />
					<Skeleton class="h-40 w-full" />
				{/if}
			</div>
		{:else}
			<Sheet.Header class="border-b p-6">
				<div class="flex items-start gap-4 pr-6">
					<Avatar.Root class="size-12">
						<Avatar.Fallback class="bg-primary/15 font-medium text-primary">{initials(user.displayName)}</Avatar.Fallback>
					</Avatar.Root>
					<div class="min-w-0 space-y-1">
						<Sheet.Title class="truncate text-lg">{user.displayName}</Sheet.Title>
						<Sheet.Description class="flex items-center gap-1.5">
							<span class="truncate">{user.email}</span>
							<button
								type="button"
								class="rounded p-0.5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
								onclick={copyEmail}
								aria-label={$t('admin.users.copyEmail')}
							>
								<Copy class="size-3.5" aria-hidden="true" />
							</button>
						</Sheet.Description>
						<div class="flex flex-wrap gap-1.5 pt-1">
							{#if user.role === 'Admin'}
								<StatusDot tone="info">{$t('admin.users.roles.admin')}</StatusDot>
							{/if}
							{#if user.emailVerified}
								<StatusDot tone="success">{$t('admin.users.verified')}</StatusDot>
							{:else}
								<StatusDot tone="warning">{$t('admin.users.unverified')}</StatusDot>
							{/if}
							<StatusDot>{$t(`admin.users.provider.${user.authProvider}`)}</StatusDot>
							{#if user.username}
								<a href={`/u/${user.username}`} target="_blank" rel="noopener" class="text-xs text-primary hover:underline">
									@{user.username}
								</a>
							{/if}
						</div>
					</div>
				</div>
			</Sheet.Header>

			<ScrollArea class="min-h-0 flex-1">
				<div class="space-y-6 p-6">
					<dl class="grid grid-cols-2 gap-3 text-sm">
						<div class="rounded-lg border p-3">
							<dt class="text-xs text-muted-foreground">{$t('admin.users.table.credits')}</dt>
							<dd class="text-xl font-semibold tabular-nums">{user.creditBalance}</dd>
						</div>
						<div class="rounded-lg border p-3">
							<dt class="text-xs text-muted-foreground">{$t('admin.users.table.quizzes')}</dt>
							<dd class="text-xl font-semibold tabular-nums">{user.quizCount}</dd>
						</div>
						<div class="rounded-lg border p-3">
							<dt class="text-xs text-muted-foreground">{$t('admin.users.table.created')}</dt>
							<dd class="font-medium">{user.createdOnUtc ? formatDateTime(user.createdOnUtc, lang) : '–'}</dd>
						</div>
						<div class="rounded-lg border p-3">
							<dt class="text-xs text-muted-foreground">{$t('admin.users.table.lastSeen')}</dt>
							<dd class="font-medium">
								{user.lastSeenOnUtc ? formatRelativeTime(user.lastSeenOnUtc, lang) : $t('admin.users.table.neverSeen')}
							</dd>
						</div>
					</dl>

					<!-- Credits -->
					<section class="space-y-3" aria-labelledby="user-credits">
						<h3 id="user-credits" class="text-sm font-semibold">{$t('admin.users.sheet.credits')}</h3>
						<div class="flex flex-wrap items-end gap-2">
							<ToggleGroup.Root
								type="single"
								variant="outline"
								size="sm"
								value={creditMode}
								onValueChange={(v) => {
									if (!v || !user) return;
									creditMode = v as CreditAdjustmentMode;
									creditAmount = v === 'Set' ? user.creditBalance : 1;
								}}
								aria-label={$t('admin.users.creditsModal.mode')}
							>
								<ToggleGroup.Item value="Adjust" class="px-3 data-[state=on]:bg-accent">{$t('admin.users.creditsModal.adjustBy')}</ToggleGroup.Item>
								<ToggleGroup.Item value="Set" class="px-3 data-[state=on]:bg-accent">{$t('admin.users.creditsModal.setTo')}</ToggleGroup.Item>
							</ToggleGroup.Root>
							<Input
								type="number"
								class="h-8 w-24"
								bind:value={creditAmount}
								min={creditMode === 'Set' ? 0 : undefined}
								aria-label={creditMode === 'Set' ? $t('admin.users.creditsModal.newValue') : $t('admin.users.creditsModal.adjustment')}
							/>
							<Button size="sm" onclick={saveCredits} disabled={savingCredits}>
								{#if savingCredits}<Loader2 class="size-4 animate-spin" aria-hidden="true" />{/if}
								{$t('common.save')}
							</Button>
						</div>
						<p class="text-xs text-muted-foreground tabular-nums">
							{$t('admin.users.creditsModal.current')}: {user.creditBalance} → {$t('admin.users.creditsModal.new')}: <span class="font-medium text-foreground">{creditPreview}</span>
						</p>
					</section>

					<Separator />

					<!-- Role -->
					<section class="space-y-3" aria-labelledby="user-role">
						<h3 id="user-role" class="text-sm font-semibold">{$t('admin.users.table.role')}</h3>
						{#if isSelf}
							<p class="text-sm text-muted-foreground">{$t('admin.users.cannotChangeOwnRole')}</p>
						{:else}
							<div class="flex flex-wrap items-center gap-2">
								<ToggleGroup.Root
									type="single"
									variant="outline"
									size="sm"
									value={role}
									onValueChange={(v) => v && (role = v as UserRole)}
									aria-label={$t('admin.users.roleModal.selectRole')}
								>
									<ToggleGroup.Item value="User" class="px-3 data-[state=on]:bg-accent">{$t('admin.users.roles.user')}</ToggleGroup.Item>
									<ToggleGroup.Item value="Admin" class="px-3 data-[state=on]:bg-accent">
										<Shield class="size-3.5" aria-hidden="true" />{$t('admin.users.roles.admin')}
									</ToggleGroup.Item>
								</ToggleGroup.Root>
								<Button size="sm" variant="outline" onclick={saveRole} disabled={savingRole || role === user.role}>
									{#if savingRole}<Loader2 class="size-4 animate-spin" aria-hidden="true" />{/if}
									{$t('admin.users.roleModal.confirm')}
								</Button>
							</div>
						{/if}
					</section>

					<Separator />

					<!-- Name -->
					<section class="space-y-3" aria-labelledby="user-name">
						<h3 id="user-name" class="text-sm font-semibold">{$t('admin.users.sheet.name')}</h3>
						<form class="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onsubmit={saveName}>
							<div class="space-y-1">
								<Label for="user-first-name" class="text-xs">{$t('admin.users.editModal.firstNameLabel')}</Label>
								<Input id="user-first-name" class="h-8" bind:value={firstName} />
							</div>
							<div class="space-y-1">
								<Label for="user-last-name" class="text-xs">{$t('admin.users.editModal.lastNameLabel')}</Label>
								<Input id="user-last-name" class="h-8" bind:value={lastName} />
							</div>
							<Button type="submit" size="sm" variant="outline" disabled={savingName || !firstName.trim() || !lastName.trim()}>
								{#if savingName}<Loader2 class="size-4 animate-spin" aria-hidden="true" />{/if}
								{$t('common.save')}
							</Button>
						</form>
					</section>

					<Separator />

					<!-- Quizzes -->
					<section class="space-y-2" aria-labelledby="user-quizzes">
						<h3 id="user-quizzes" class="text-sm font-semibold">
							{$t('admin.users.sheet.quizzes', { values: { count: user.quizzes.length } })}
						</h3>
						{#if user.quizzes.length === 0}
							<p class="text-sm text-muted-foreground">{$t('admin.users.sheet.noQuizzes')}</p>
						{:else}
							<ul class="divide-y rounded-lg border">
								{#each user.quizzes as quiz (quiz.id)}
									<li>
										<a
											href={`/admin/quizzes?quiz=${quiz.id}`}
											class="flex items-center gap-3 px-3 py-2 text-sm hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
										>
											<span class="min-w-0 flex-1 truncate font-medium">{quiz.title}</span>
											<QuizStatusBadge status={quiz.publicationStatus} />
										</a>
									</li>
								{/each}
							</ul>
						{/if}
					</section>

					<!-- Credit history -->
					<section class="space-y-2" aria-labelledby="user-history">
						<h3 id="user-history" class="text-sm font-semibold">{$t('admin.users.sheet.history')}</h3>
						{#if user.creditTransactions.length === 0}
							<p class="text-sm text-muted-foreground">{$t('admin.users.sheet.noHistory')}</p>
						{:else}
							<ul class="divide-y rounded-lg border text-sm">
								{#each user.creditTransactions as tx (tx.id)}
									<li class="flex items-center gap-3 px-3 py-2">
										<span
											class="w-10 shrink-0 text-right font-semibold tabular-nums {tx.amount >= 0 ? 'text-primary' : 'text-destructive'}"
										>
											{tx.amount > 0 ? '+' : ''}{tx.amount}
										</span>
										<span class="min-w-0 flex-1">
											<span class="block truncate">{tx.description || tx.type}</span>
											<span class="block text-xs text-muted-foreground">{formatDateTime(tx.timestamp, lang)}</span>
										</span>
										<span class="text-xs text-muted-foreground tabular-nums">= {tx.balanceAfter}</span>
									</li>
								{/each}
							</ul>
						{/if}
					</section>
				</div>
			</ScrollArea>

			{#if !isSelf}
				<Sheet.Footer class="border-t p-4">
					<Button variant="destructive" class="w-full sm:w-auto" onclick={remove}>
						<Trash2 class="size-4" aria-hidden="true" />{$t('admin.users.deleteModal.confirm')}
					</Button>
				</Sheet.Footer>
			{/if}
		{/if}
	</Sheet.Content>
</Sheet.Root>
