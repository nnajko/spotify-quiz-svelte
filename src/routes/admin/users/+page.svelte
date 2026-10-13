<script lang="ts">
	import Tip from '$lib/components/app/Tip.svelte';
	import { onMount } from 'svelte';
	import { t, locale } from '$lib/i18n';
	import { formatRelativeTime } from '$lib/utils/relative-time';
	import { getUsers, getUserCredits, adjustCredits, deleteUser, changeUserRole, createUser, updateUser } from '$lib/api/admin';
	import type { User, CreditAdjustmentMode, UserRole, RegisterRequest, UpdateUserRequest } from '$lib/types/api';
	import { auth } from '$lib/stores/auth.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Label } from '$lib/components/ui/label';
	import * as Dialog from '$lib/components/ui/dialog';
	import {
		Table,
		TableBody,
		TableCell,
		TableHead,
		TableHeader,
		TableRow
	} from '$lib/components/ui/table';
	import { toast } from 'svelte-sonner';
	import { translateError } from '$lib/utils/translate-error';
	import { Search, Coins, Loader2, Trash2, Shield, Plus, Pencil } from '@lucide/svelte';

	interface UserWithCredits extends User {
		credits?: number;
		creditsLoading?: boolean;
	}

	let users = $state<UserWithCredits[]>([]);
	let isLoading = $state(true);
	let searchQuery = $state('');
	
	// Credits modal state
	let creditsModalOpen = $state(false);
	let selectedUser = $state<UserWithCredits | null>(null);
	let creditsMode = $state<CreditAdjustmentMode>('Set');
	let creditsAmount = $state(0);
	let isAdjustingCredits = $state(false);
	
	// Delete confirmation state
	let deleteModalOpen = $state(false);
	let userToDelete = $state<UserWithCredits | null>(null);
	let isDeleting = $state(false);
	
	// Role change modal state
	let roleModalOpen = $state(false);
	let userToChangeRole = $state<UserWithCredits | null>(null);
	let selectedRole = $state<UserRole>('User');
	let isChangingRole = $state(false);

	// Create user modal state
	let createModalOpen = $state(false);
	let createEmail = $state('');
	let createFirstName = $state('');
	let createLastName = $state('');
	let createPassword = $state('');
	let isCreatingUser = $state(false);

	// Edit user modal state
	let editModalOpen = $state(false);
	let userToEdit = $state<UserWithCredits | null>(null);
	let editFirstName = $state('');
	let editLastName = $state('');
	let isEditingUser = $state(false);

	const filteredUsers = $derived(() => {
		if (!searchQuery.trim()) return users;
		const query = searchQuery.toLowerCase();
		return users.filter(
			(u) =>
				u.firstName.toLowerCase().includes(query) ||
				u.lastName.toLowerCase().includes(query) ||
				u.email.toLowerCase().includes(query)
		);
	});

	// Calculate preview of new credits
	const creditsPreview = $derived(() => {
		if (!selectedUser) return { current: 0, new: 0 };
		const current = selectedUser.credits ?? 0;
		if (creditsMode === 'Set') {
			return { current, new: creditsAmount };
		} else {
			return { current, new: Math.max(0, current + creditsAmount) };
		}
	});

	async function loadUsers() {
		isLoading = true;
		const result = await getUsers();

		if (result.success) {
			users = result.data.map((u) => ({ ...u, creditsLoading: true }));
			// Load credits for each user in parallel
			await Promise.all(
				users.map(async (user, index) => {
					const creditsResult = await getUserCredits(user.id);
					if (creditsResult.success) {
						users[index] = {
							...users[index],
							credits: creditsResult.data.available,
							creditsLoading: false
						};
					} else {
						users[index] = { ...users[index], credits: 0, creditsLoading: false };
					}
				})
			);
		} else {
			toast.error($t('admin.users.toast.loadError'));
		}

		isLoading = false;
	}

	function openCreditsModal(user: UserWithCredits) {
		selectedUser = user;
		creditsMode = 'Set';
		creditsAmount = user.credits ?? 0;
		creditsModalOpen = true;
	}

	async function handleAdjustCredits() {
		if (!selectedUser) return;
		
		isAdjustingCredits = true;

		const result = await adjustCredits(selectedUser.id, creditsAmount, creditsMode);

		if (result.success) {
			// Update the user's credit count in the list
			const index = users.findIndex((u) => u.id === selectedUser!.id);
			if (index !== -1) {
				users[index] = { ...users[index], credits: result.data.newBalance };
			}
			toast.success($t('admin.users.toast.creditsAdjusted', { values: { name: `${selectedUser.firstName} ${selectedUser.lastName}`, credits: result.data.newBalance } }));
			creditsModalOpen = false;
		} else {
			toast.error($t('admin.users.toast.creditError'));
		}

		isAdjustingCredits = false;
	}

	function openDeleteModal(user: UserWithCredits) {
		userToDelete = user;
		deleteModalOpen = true;
	}

	async function handleDeleteUser() {
		if (!userToDelete) return;
		
		isDeleting = true;

		const result = await deleteUser(userToDelete.id);

		if (result.success) {
			// Remove user from the list
			users = users.filter((u) => u.id !== userToDelete!.id);
			toast.success($t('admin.users.toast.userDeleted', { values: { name: `${userToDelete.firstName} ${userToDelete.lastName}` } }));
			deleteModalOpen = false;
		} else {
			toast.error($t('admin.users.toast.deleteError'));
		}

		isDeleting = false;
	}

	function openRoleModal(user: UserWithCredits) {
		// Don't allow changing own role
		if (user.id === auth.user?.id) {
			toast.error($t('admin.users.toast.cannotChangeOwnRole'));
			return;
		}
		userToChangeRole = user;
		selectedRole = user.role ?? 'User';
		roleModalOpen = true;
	}

	async function handleChangeRole() {
		if (!userToChangeRole) return;
		
		isChangingRole = true;

		const result = await changeUserRole(userToChangeRole.id, selectedRole);

		if (result.success) {
			// Update the user's role in the list
			const index = users.findIndex((u) => u.id === userToChangeRole!.id);
			if (index !== -1) {
				users[index] = { ...users[index], role: result.data.newRole };
			}
			toast.success($t('admin.users.toast.roleChanged', { values: { name: `${userToChangeRole.firstName} ${userToChangeRole.lastName}`, role: $t(`admin.users.roles.${result.data.newRole.toLowerCase()}`) } }));
			roleModalOpen = false;
		} else {
			toast.error($t('admin.users.toast.roleChangeError'));
		}

		isChangingRole = false;
	}

	function openCreateModal() {
		createEmail = '';
		createFirstName = '';
		createLastName = '';
		createPassword = '';
		createModalOpen = true;
	}

	async function handleCreateUser() {
		if (!createEmail.trim() || !createFirstName.trim() || !createLastName.trim() || !createPassword.trim()) return;

		isCreatingUser = true;
		const data: RegisterRequest = {
			email: createEmail.trim(),
			firstName: createFirstName.trim(),
			lastName: createLastName.trim(),
			password: createPassword.trim()
		};
		const result = await createUser(data);
		if (result.success) {
			// Add user to list with default credits
			users = [...users, { ...result.data, credits: 0, creditsLoading: false }];
			toast.success($t('admin.users.toast.userCreated', { values: { name: `${result.data.firstName} ${result.data.lastName}` } }));
			createModalOpen = false;
		} else {
			toast.error($t('admin.users.toast.createError'), { description: translateError(result.error) });
		}
		isCreatingUser = false;
	}

	function openEditModal(user: UserWithCredits) {
		userToEdit = user;
		editFirstName = user.firstName;
		editLastName = user.lastName;
		editModalOpen = true;
	}

	async function handleEditUser() {
		if (!userToEdit) return;

		isEditingUser = true;
		const data: UpdateUserRequest = {
			firstName: editFirstName.trim(),
			lastName: editLastName.trim()
		};
		const result = await updateUser(userToEdit.id, data);
		if (result.success) {
			const index = users.findIndex((u) => u.id === userToEdit!.id);
			if (index !== -1) {
				users[index] = { ...users[index], firstName: result.data.firstName, lastName: result.data.lastName };
			}
			toast.success($t('admin.users.toast.userUpdated', { values: { name: `${result.data.firstName} ${result.data.lastName}` } }));
			editModalOpen = false;
		} else {
			toast.error($t('admin.users.toast.updateError'), { description: translateError(result.error) });
		}
		isEditingUser = false;
	}

	onMount(loadUsers);
</script>

<svelte:head>
	<title>{$t('admin.users.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<div class="mb-8 flex items-center justify-between">
		<div>
			<h1 class="text-3xl font-bold tracking-tight">{$t('admin.users.title')}</h1>
			<p class="text-muted-foreground">{$t('admin.users.description')}</p>
		</div>
		<Button onclick={openCreateModal}>
			<Plus class="mr-2 h-4 w-4" />
			{$t('admin.users.createUser')}
		</Button>
	</div>

	<!-- Search -->
	<div class="mb-6">
		<div class="relative max-w-sm">
			<Search class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
			<Input
				type="text"
				placeholder={$t('admin.users.searchPlaceholder')}
				class="pl-9"
				bind:value={searchQuery}
			/>
		</div>
	</div>

	<!-- Users Table -->
	{#if isLoading}
		<div class="space-y-2">
			{#each Array(5) as _}
				<Skeleton class="h-12 w-full" />
			{/each}
		</div>
	{:else if filteredUsers().length === 0}
		<div class="py-12 text-center">
			<p class="text-muted-foreground">
				{searchQuery ? $t('admin.users.noResults') : $t('admin.users.empty')}
			</p>
		</div>
	{:else}
		<div class="rounded-md border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>{$t('admin.users.table.name')}</TableHead>
						<TableHead>{$t('admin.users.table.email')}</TableHead>
						<TableHead>{$t('admin.users.table.role')}</TableHead>
						<TableHead>{$t('admin.users.table.lastSeen')}</TableHead>
						<TableHead class="text-center">{$t('admin.users.table.credits')}</TableHead>
						<TableHead class="text-right">{$t('admin.users.table.actions')}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{#each filteredUsers() as user (user.id)}
						<TableRow>
							<TableCell class="font-medium">
								{user.firstName} {user.lastName}
							</TableCell>
							<TableCell>{user.email}</TableCell>
							<TableCell>
								{@const role = user.role ?? 'User'}
								{@const isCurrentUser = user.id === auth.user?.id}
								<Tip content={isCurrentUser ? $t('admin.users.cannotChangeOwnRole') : $t('admin.users.clickToChangeRole')}>
									<button
										type="button"
										onclick={() => openRoleModal(user)}
										disabled={isCurrentUser}
										class="cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
									>
										<Badge variant={role === 'Admin' ? 'default' : 'secondary'} class="hover:opacity-80 transition-opacity">
											<Shield class="mr-1 h-3 w-3" />
											{$t(`admin.users.roles.${role.toLowerCase()}`)}
										</Badge>
									</button>
								</Tip>
							</TableCell>
							<TableCell class="text-sm text-muted-foreground">
								{#if user.lastSeenAt}
									<Tip content={new Date(user.lastSeenAt).toLocaleString()}>
										<span>
											{formatRelativeTime(user.lastSeenAt, $locale ?? 'en')}
										</span>
									</Tip>
								{:else}
									<span class="opacity-50">{$t('admin.users.table.neverSeen')}</span>
								{/if}
							</TableCell>
							<TableCell class="text-center">
								{#if user.creditsLoading}
									<Loader2 class="mx-auto h-4 w-4 animate-spin" />
								{:else}
									{user.credits ?? 0}
								{/if}
							</TableCell>
							<TableCell class="text-right">
								<div class="flex items-center justify-end gap-2">
									<Button
										variant="outline"
										size="sm"
										onclick={() => openEditModal(user)}
									>
										<Pencil class="h-4 w-4" />
									</Button>
									<Button
										variant="outline"
										size="sm"
										onclick={() => openCreditsModal(user)}
									>
										<Coins class="mr-2 h-4 w-4" />
										{$t('admin.users.manageCredits')}
									</Button>
									<Button
										variant="destructive"
										size="sm"
										onclick={() => openDeleteModal(user)}
									>
										<Trash2 class="h-4 w-4" />
									</Button>
								</div>
							</TableCell>
						</TableRow>
					{/each}
				</TableBody>
			</Table>
		</div>
	{/if}
</div>

<!-- Credits Adjustment Modal -->
<Dialog.Root bind:open={creditsModalOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{$t('admin.users.creditsModal.title')}</Dialog.Title>
			<Dialog.Description>
				{#if selectedUser}
					{$t('admin.users.creditsModal.description', { values: { name: `${selectedUser.firstName} ${selectedUser.lastName}` } })}
				{/if}
			</Dialog.Description>
		</Dialog.Header>
		
		<div class="space-y-4 py-4">
			<!-- Mode Selection -->
			<div class="space-y-2">
				<Label>{$t('admin.users.creditsModal.mode')}</Label>
				<div class="flex gap-2">
					<Button
						variant={creditsMode === 'Set' ? 'default' : 'outline'}
						size="sm"
						onclick={() => {
							creditsMode = 'Set';
							creditsAmount = selectedUser?.credits ?? 0;
						}}
					>
						{$t('admin.users.creditsModal.setTo')}
					</Button>
					<Button
						variant={creditsMode === 'Adjust' ? 'default' : 'outline'}
						size="sm"
						onclick={() => {
							creditsMode = 'Adjust';
							creditsAmount = 0;
						}}
					>
						{$t('admin.users.creditsModal.adjustBy')}
					</Button>
				</div>
			</div>
			
			<!-- Amount Input -->
			<div class="space-y-2">
				<Label for="credits-amount">
					{creditsMode === 'Set' 
						? $t('admin.users.creditsModal.newValue') 
						: $t('admin.users.creditsModal.adjustment')}
				</Label>
				<Input
					id="credits-amount"
					type="number"
					bind:value={creditsAmount}
					min={creditsMode === 'Set' ? 0 : undefined}
				/>
				{#if creditsMode === 'Adjust'}
					<p class="text-xs text-muted-foreground">
						{$t('admin.users.creditsModal.adjustHint')}
					</p>
				{/if}
			</div>
			
			<!-- Preview -->
			<div class="rounded-md bg-muted p-3">
				<p class="text-sm">
					<span class="text-muted-foreground">{$t('admin.users.creditsModal.current')}:</span>
					<span class="font-medium">{creditsPreview().current}</span>
					<span class="mx-2 text-muted-foreground">→</span>
					<span class="text-muted-foreground">{$t('admin.users.creditsModal.new')}:</span>
					<span class="font-medium">{creditsPreview().new}</span>
				</p>
			</div>
		</div>
		
		<Dialog.Footer>
			<Button variant="outline" onclick={() => creditsModalOpen = false}>
				{$t('common.cancel')}
			</Button>
			<Button onclick={handleAdjustCredits} disabled={isAdjustingCredits}>
				{#if isAdjustingCredits}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('common.save')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Delete Confirmation Modal -->
<Dialog.Root bind:open={deleteModalOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{$t('admin.users.deleteModal.title')}</Dialog.Title>
			<Dialog.Description>
				{#if userToDelete}
					{$t('admin.users.deleteModal.description', { values: { name: `${userToDelete.firstName} ${userToDelete.lastName}`, email: userToDelete.email } })}
				{/if}
			</Dialog.Description>
		</Dialog.Header>
		
		<div class="py-4">
			<p class="text-sm text-destructive">
				{$t('admin.users.deleteModal.warning')}
			</p>
		</div>
		
		<Dialog.Footer>
			<Button variant="outline" onclick={() => deleteModalOpen = false}>
				{$t('common.cancel')}
			</Button>
			<Button variant="destructive" onclick={handleDeleteUser} disabled={isDeleting}>
				{#if isDeleting}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('admin.users.deleteModal.confirm')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Create User Modal -->
<Dialog.Root bind:open={createModalOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{$t('admin.users.createModal.title')}</Dialog.Title>
			<Dialog.Description>{$t('admin.users.createModal.description')}</Dialog.Description>
		</Dialog.Header>

		<div class="space-y-4 py-4">
			<div class="space-y-2">
				<Label for="create-email">{$t('admin.users.createModal.emailLabel')}</Label>
				<Input id="create-email" type="email" placeholder={$t('admin.users.createModal.emailPlaceholder')} bind:value={createEmail} />
			</div>
			<div class="grid grid-cols-2 gap-4">
				<div class="space-y-2">
					<Label for="create-first-name">{$t('admin.users.createModal.firstNameLabel')}</Label>
					<Input id="create-first-name" type="text" placeholder={$t('admin.users.createModal.firstNamePlaceholder')} bind:value={createFirstName} />
				</div>
				<div class="space-y-2">
					<Label for="create-last-name">{$t('admin.users.createModal.lastNameLabel')}</Label>
					<Input id="create-last-name" type="text" placeholder={$t('admin.users.createModal.lastNamePlaceholder')} bind:value={createLastName} />
				</div>
			</div>
			<div class="space-y-2">
				<Label for="create-password">{$t('admin.users.createModal.passwordLabel')}</Label>
				<Input id="create-password" type="password" placeholder={$t('admin.users.createModal.passwordPlaceholder')} bind:value={createPassword} />
			</div>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => createModalOpen = false}>
				{$t('common.cancel')}
			</Button>
			<Button onclick={handleCreateUser} disabled={isCreatingUser || !createEmail.trim() || !createFirstName.trim() || !createLastName.trim() || !createPassword.trim()}>
				{#if isCreatingUser}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('admin.users.createModal.submit')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Edit User Modal -->
<Dialog.Root bind:open={editModalOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{$t('admin.users.editModal.title')}</Dialog.Title>
			<Dialog.Description>
				{#if userToEdit}
					{$t('admin.users.editModal.description', { values: { email: userToEdit.email } })}
				{/if}
			</Dialog.Description>
		</Dialog.Header>

		<div class="space-y-4 py-4">
			<div class="space-y-2">
				<Label for="edit-first-name">{$t('admin.users.editModal.firstNameLabel')}</Label>
				<Input id="edit-first-name" type="text" bind:value={editFirstName} />
			</div>
			<div class="space-y-2">
				<Label for="edit-last-name">{$t('admin.users.editModal.lastNameLabel')}</Label>
				<Input id="edit-last-name" type="text" bind:value={editLastName} />
			</div>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => editModalOpen = false}>
				{$t('common.cancel')}
			</Button>
			<Button onclick={handleEditUser} disabled={isEditingUser || !editFirstName.trim() || !editLastName.trim()}>
				{#if isEditingUser}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('common.save')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Role Change Modal -->
<Dialog.Root bind:open={roleModalOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{$t('admin.users.roleModal.title')}</Dialog.Title>
			<Dialog.Description>
				{#if userToChangeRole}
					{$t('admin.users.roleModal.description', { values: { name: `${userToChangeRole.firstName} ${userToChangeRole.lastName}` } })}
				{/if}
			</Dialog.Description>
		</Dialog.Header>
		
		<div class="space-y-4 py-4">
			<!-- Current Role -->
			{#if userToChangeRole}
				<div class="rounded-md bg-muted p-3">
					<p class="text-sm">
						<span class="text-muted-foreground">{$t('admin.users.roleModal.currentRole')}:</span>
						<span class="ml-2 font-medium">{$t(`admin.users.roles.${(userToChangeRole.role ?? 'User').toLowerCase()}`)}</span>
					</p>
				</div>
			{/if}
			
			<!-- Role Selection -->
			<div class="space-y-2">
				<Label>{$t('admin.users.roleModal.selectRole')}</Label>
				<div class="flex gap-2">
					<Button
						variant={selectedRole === 'User' ? 'default' : 'outline'}
						size="sm"
						onclick={() => selectedRole = 'User'}
						class="flex-1"
					>
						{$t('admin.users.roles.user')}
					</Button>
					<Button
						variant={selectedRole === 'Admin' ? 'default' : 'outline'}
						size="sm"
						onclick={() => selectedRole = 'Admin'}
						class="flex-1"
					>
						<Shield class="mr-2 h-4 w-4" />
						{$t('admin.users.roles.admin')}
					</Button>
				</div>
			</div>
			
			<!-- Warning for Admin promotion -->
			{#if selectedRole === 'Admin' && userToChangeRole?.role !== 'Admin'}
				<div class="rounded-md bg-yellow-500/10 border border-yellow-500/20 p-3">
					<p class="text-sm text-yellow-600 dark:text-yellow-500">
						{$t('admin.users.roleModal.adminWarning')}
					</p>
				</div>
			{/if}
		</div>
		
		<Dialog.Footer>
			<Button variant="outline" onclick={() => roleModalOpen = false}>
				{$t('common.cancel')}
			</Button>
			<Button 
				onclick={handleChangeRole} 
				disabled={isChangingRole || selectedRole === userToChangeRole?.role}
			>
				{#if isChangingRole}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('admin.users.roleModal.confirm')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
