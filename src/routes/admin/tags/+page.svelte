<script lang="ts">
	import { onMount } from 'svelte';
	import { t } from '$lib/i18n';
	import { getAllTagsAdmin, createTag, updateTag, deleteTag } from '$lib/api/tags';
	import type { Tag } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Label } from '$lib/components/ui/label';
	import * as Dialog from '$lib/components/ui/dialog';
	import { toast } from 'svelte-sonner';
	import { translateError } from '$lib/utils/translate-error';
	import { Plus, Pencil, Trash2, Tag as TagIcon, Loader2 } from '@lucide/svelte';

	let tags = $state<Tag[]>([]);
	let isLoading = $state(true);

	let createOpen = $state(false);
	let createSlug = $state('');
	let createName = $state('');
	let createIsActive = $state(true);
	let isCreating = $state(false);

	let editOpen = $state(false);
	let editing = $state<Tag | null>(null);
	let editSlug = $state('');
	let editName = $state('');
	let editIsActive = $state(true);
	let isEditing = $state(false);

	let deleteOpen = $state(false);
	let deleting = $state<Tag | null>(null);
	let isDeleting = $state(false);

	async function load() {
		isLoading = true;
		const result = await getAllTagsAdmin();
		if (result.success) {
			tags = result.data;
		} else {
			toast.error(translateError(result.error));
		}
		isLoading = false;
	}

	function openCreate() {
		createSlug = '';
		createName = '';
		createIsActive = true;
		createOpen = true;
	}

	async function handleCreate() {
		if (!createSlug.trim() || !createName.trim()) return;
		isCreating = true;
		const result = await createTag({
			slug: createSlug.trim().toLowerCase(),
			name: createName.trim(),
			isActive: createIsActive
		});
		if (result.success) {
			toast.success($t('admin.tags.toast.created'));
			createOpen = false;
			await load();
		} else {
			toast.error($t('admin.tags.toast.createError'), { description: translateError(result.error) });
		}
		isCreating = false;
	}

	function openEdit(tag: Tag) {
		editing = tag;
		editSlug = tag.slug;
		editName = tag.name;
		editIsActive = tag.isActive;
		editOpen = true;
	}

	async function handleEdit() {
		if (!editing || !editSlug.trim() || !editName.trim()) return;
		isEditing = true;
		const result = await updateTag(editing.id, {
			slug: editSlug.trim().toLowerCase(),
			name: editName.trim(),
			isActive: editIsActive
		});
		if (result.success) {
			toast.success($t('admin.tags.toast.updated'));
			editOpen = false;
			await load();
		} else {
			toast.error($t('admin.tags.toast.updateError'), { description: translateError(result.error) });
		}
		isEditing = false;
	}

	function openDelete(tag: Tag) {
		deleting = tag;
		deleteOpen = true;
	}

	async function handleDelete() {
		if (!deleting) return;
		isDeleting = true;
		const result = await deleteTag(deleting.id);
		if (result.success) {
			toast.success($t('admin.tags.toast.deleted'));
			deleteOpen = false;
			await load();
		} else {
			toast.error($t('admin.tags.toast.deleteError'), { description: translateError(result.error) });
		}
		isDeleting = false;
	}

	onMount(load);
</script>

<svelte:head>
	<title>{$t('admin.tags.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<div class="mb-8 flex items-center justify-between">
		<div>
			<h1 class="text-3xl font-bold tracking-tight">{$t('admin.tags.title')}</h1>
			<p class="text-muted-foreground">{$t('admin.tags.description')}</p>
			<a href="/admin/collections" class="mt-1 inline-block text-sm text-primary underline underline-offset-4">
				{$t('collections.admin.title')}
			</a>
		</div>
		<Button onclick={openCreate}>
			<Plus class="mr-2 h-4 w-4" />
			{$t('admin.tags.create')}
		</Button>
	</div>

	{#if isLoading}
		<div class="space-y-2">
			{#each Array(3) as _}
				<Skeleton class="h-14 w-full" />
			{/each}
		</div>
	{:else if tags.length === 0}
		<div class="py-12 text-center">
			<div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
				<TagIcon class="h-8 w-8 text-muted-foreground" />
			</div>
			<p class="text-muted-foreground">{$t('admin.tags.empty')}</p>
		</div>
	{:else}
		<div class="space-y-3">
			{#each tags as tag (tag.id)}
				<div class="flex items-center gap-4 rounded-lg border p-4 {tag.isActive ? '' : 'opacity-60'}">
					<TagIcon class="h-5 w-5 shrink-0 text-muted-foreground" />
					<div class="min-w-0 flex-1">
						<p class="font-medium">{tag.name}</p>
						<p class="text-xs text-muted-foreground"><code>{tag.slug}</code></p>
					</div>
					{#if !tag.isActive}
						<Badge variant="outline" class="text-xs">{$t('admin.tags.inactive')}</Badge>
					{/if}
					<div class="flex shrink-0 items-center gap-1">
						<Button variant="outline" size="sm" onclick={() => openEdit(tag)}>
							<Pencil class="h-4 w-4" />
						</Button>
						<Button variant="destructive" size="sm" onclick={() => openDelete(tag)}>
							<Trash2 class="h-4 w-4" />
						</Button>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>

<Dialog.Root bind:open={createOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{$t('admin.tags.createDialog.title')}</Dialog.Title>
			<Dialog.Description>{$t('admin.tags.createDialog.description')}</Dialog.Description>
		</Dialog.Header>
		<div class="space-y-4 py-2">
			<div class="space-y-2">
				<Label for="tag-create-name">{$t('admin.tags.field.name')}</Label>
				<Input id="tag-create-name" bind:value={createName} maxlength={50} />
			</div>
			<div class="space-y-2">
				<Label for="tag-create-slug">{$t('admin.tags.field.slug')}</Label>
				<Input id="tag-create-slug" bind:value={createSlug} maxlength={50} placeholder="80s-rock" />
				<p class="text-xs text-muted-foreground">{$t('admin.tags.field.slugHint')}</p>
			</div>
			<label class="flex items-center gap-2 text-sm">
				<input type="checkbox" bind:checked={createIsActive} class="h-4 w-4 rounded border-input" />
				<span>{$t('admin.tags.field.isActive')}</span>
			</label>
		</div>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (createOpen = false)}>{$t('common.cancel')}</Button>
			<Button onclick={handleCreate} disabled={isCreating || !createSlug.trim() || !createName.trim()}>
				{#if isCreating}<Loader2 class="mr-2 h-4 w-4 animate-spin" />{/if}
				{$t('admin.tags.create')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={editOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{$t('admin.tags.editDialog.title')}</Dialog.Title>
		</Dialog.Header>
		<div class="space-y-4 py-2">
			<div class="space-y-2">
				<Label for="tag-edit-name">{$t('admin.tags.field.name')}</Label>
				<Input id="tag-edit-name" bind:value={editName} maxlength={50} />
			</div>
			<div class="space-y-2">
				<Label for="tag-edit-slug">{$t('admin.tags.field.slug')}</Label>
				<Input id="tag-edit-slug" bind:value={editSlug} maxlength={50} />
			</div>
			<label class="flex items-center gap-2 text-sm">
				<input type="checkbox" bind:checked={editIsActive} class="h-4 w-4 rounded border-input" />
				<span>{$t('admin.tags.field.isActive')}</span>
			</label>
		</div>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (editOpen = false)}>{$t('common.cancel')}</Button>
			<Button onclick={handleEdit} disabled={isEditing || !editSlug.trim() || !editName.trim()}>
				{#if isEditing}<Loader2 class="mr-2 h-4 w-4 animate-spin" />{/if}
				{$t('common.save')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={deleteOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{$t('admin.tags.deleteDialog.title')}</Dialog.Title>
			<Dialog.Description>{$t('admin.tags.deleteDialog.description', { values: { name: deleting?.name ?? '' } })}</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (deleteOpen = false)}>{$t('common.cancel')}</Button>
			<Button variant="destructive" onclick={handleDelete} disabled={isDeleting}>
				{#if isDeleting}<Loader2 class="mr-2 h-4 w-4 animate-spin" />{/if}
				{$t('common.delete')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
