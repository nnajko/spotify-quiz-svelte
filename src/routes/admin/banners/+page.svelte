<script lang="ts">
	import { Checkbox } from '$lib/components/ui/checkbox';
	import Tip from '$lib/components/app/Tip.svelte';
	import { onMount } from 'svelte';
	import { t } from '$lib/i18n';
	import {
		getAllBanners,
		createBanner,
		updateBanner,
		deleteBanner,
		activateBanner
	} from '$lib/api/banners';
	import type { Banner } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Label } from '$lib/components/ui/label';
	import * as Dialog from '$lib/components/ui/dialog';
	import { toast } from 'svelte-sonner';
	import { translateError } from '$lib/utils/translate-error';
	import { Plus, Pencil, Trash2, CheckCircle2, Circle, Megaphone, Loader2 } from '@lucide/svelte';

	let banners = $state<Banner[]>([]);
	let isLoading = $state(true);

	// Create modal
	let createOpen = $state(false);
	let createText = $state('');
	let createLinkUrl = $state('');
	let createLinkLabel = $state('');
	let createActivate = $state(false);
	let isCreating = $state(false);

	// Edit modal
	let editOpen = $state(false);
	let editing = $state<Banner | null>(null);
	let editText = $state('');
	let editLinkUrl = $state('');
	let editLinkLabel = $state('');
	let isEditing = $state(false);

	// Delete confirmation
	let deleteOpen = $state(false);
	let deleting = $state<Banner | null>(null);
	let isDeleting = $state(false);

	async function load() {
		isLoading = true;
		const result = await getAllBanners();
		if (result.success) {
			banners = result.data;
		} else {
			toast.error(translateError(result.error));
		}
		isLoading = false;
	}

	function openCreate() {
		createText = '';
		createLinkUrl = '';
		createLinkLabel = '';
		createActivate = false;
		createOpen = true;
	}

	async function handleCreate() {
		if (!createText.trim()) return;
		isCreating = true;
		const result = await createBanner({
			text: createText.trim(),
			activate: createActivate,
			linkUrl: createLinkUrl.trim() || null,
			linkLabel: createLinkLabel.trim() || null
		});
		if (result.success) {
			toast.success($t('admin.banners.toast.created'));
			createOpen = false;
			await load();
		} else {
			toast.error($t('admin.banners.toast.createError'), { description: translateError(result.error) });
		}
		isCreating = false;
	}

	function openEdit(banner: Banner) {
		editing = banner;
		editText = banner.text;
		editLinkUrl = banner.linkUrl ?? '';
		editLinkLabel = banner.linkLabel ?? '';
		editOpen = true;
	}

	async function handleEdit() {
		if (!editing || !editText.trim()) return;
		isEditing = true;
		const result = await updateBanner(editing.id, {
			text: editText.trim(),
			linkUrl: editLinkUrl.trim() || null,
			linkLabel: editLinkLabel.trim() || null
		});
		if (result.success) {
			toast.success($t('admin.banners.toast.updated'));
			editOpen = false;
			await load();
		} else {
			toast.error($t('admin.banners.toast.updateError'), { description: translateError(result.error) });
		}
		isEditing = false;
	}

	function openDelete(banner: Banner) {
		deleting = banner;
		deleteOpen = true;
	}

	async function handleDelete() {
		if (!deleting) return;
		isDeleting = true;
		const result = await deleteBanner(deleting.id);
		if (result.success) {
			toast.success($t('admin.banners.toast.deleted'));
			deleteOpen = false;
			await load();
		} else {
			toast.error($t('admin.banners.toast.deleteError'), { description: translateError(result.error) });
		}
		isDeleting = false;
	}

	onMount(load);

	async function toggleActive(banner: Banner) {
		const targetId = banner.isActive ? null : banner.id;
		const result = await activateBanner(targetId);
		if (result.success) {
			toast.success(
				targetId ? $t('admin.banners.toast.activated') : $t('admin.banners.toast.deactivated')
			);
			await load();
		} else {
			toast.error(translateError(result.error));
		}
	}
</script>

<svelte:head>
	<title>{$t('admin.banners.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<div class="mb-8 flex items-center justify-between">
		<div>
			<h1 class="text-3xl font-bold tracking-tight">{$t('admin.banners.title')}</h1>
			<p class="text-muted-foreground">{$t('admin.banners.description')}</p>
		</div>
		<Button onclick={openCreate}>
			<Plus class="mr-2 h-4 w-4" />
			{$t('admin.banners.create')}
		</Button>
	</div>

	{#if isLoading}
		<div class="space-y-2">
			{#each Array(3) as _}
				<Skeleton class="h-16 w-full" />
			{/each}
		</div>
	{:else if banners.length === 0}
		<div class="py-12 text-center">
			<div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
				<Megaphone class="h-8 w-8 text-muted-foreground" />
			</div>
			<p class="text-muted-foreground">{$t('admin.banners.empty')}</p>
		</div>
	{:else}
		<div class="space-y-3">
			{#each banners as banner (banner.id)}
				<div
					class="flex items-start gap-4 rounded-lg border p-4 {banner.isActive
						? 'border-primary bg-primary/5'
						: 'bg-card'}"
				>
					<Tip content={banner.isActive ? $t('admin.banners.deactivate') : $t('admin.banners.activate')}>
						<button
							type="button"
							onclick={() => toggleActive(banner)}
							class="mt-0.5 shrink-0"
						>
							{#if banner.isActive}
								<CheckCircle2 class="h-5 w-5 text-primary" />
							{:else}
								<Circle class="h-5 w-5 text-muted-foreground" />
							{/if}
						</button>
					</Tip>
					<div class="min-w-0 flex-1">
						<p class="text-sm">{banner.text}</p>
						{#if banner.linkUrl}
							<p class="mt-1 truncate text-xs text-muted-foreground">
								→ <span class="font-medium">{banner.linkLabel || banner.linkUrl}</span>
								<span class="font-mono">({banner.linkUrl})</span>
							</p>
						{/if}
						<div class="mt-1 flex items-center gap-2">
							{#if banner.isActive}
								<Badge variant="default" class="text-xs">{$t('admin.banners.active')}</Badge>
							{/if}
							<span class="text-xs text-muted-foreground">
								{new Date(banner.created).toLocaleString()}
							</span>
						</div>
					</div>
					<div class="flex shrink-0 items-center gap-1">
						<Button variant="outline" size="sm" onclick={() => openEdit(banner)}>
							<Pencil class="h-4 w-4" />
						</Button>
						<Button variant="destructive" size="sm" onclick={() => openDelete(banner)}>
							<Trash2 class="h-4 w-4" />
						</Button>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>

<!-- Create dialog -->
<Dialog.Root bind:open={createOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{$t('admin.banners.createDialog.title')}</Dialog.Title>
			<Dialog.Description>{$t('admin.banners.createDialog.description')}</Dialog.Description>
		</Dialog.Header>
		<div class="space-y-4 py-2">
			<div class="space-y-2">
				<Label for="banner-create-text">{$t('admin.banners.field.text')}</Label>
				<Input id="banner-create-text" bind:value={createText} maxlength={500} />
			</div>
			<div class="space-y-2">
				<Label for="banner-create-link-url">{$t('admin.banners.field.linkUrl')}</Label>
				<Input
					id="banner-create-link-url"
					type="url"
					placeholder={$t('admin.banners.field.linkUrlPlaceholder')}
					bind:value={createLinkUrl}
					maxlength={500}
				/>
			</div>
			<div class="space-y-2">
				<Label for="banner-create-link-label">{$t('admin.banners.field.linkLabel')}</Label>
				<Input
					id="banner-create-link-label"
					placeholder={$t('admin.banners.field.linkLabelPlaceholder')}
					bind:value={createLinkLabel}
					maxlength={100}
					disabled={!createLinkUrl.trim()}
				/>
			</div>
			<label class="flex items-center gap-2 text-sm">
				<Checkbox bind:checked={createActivate} />
				<span>{$t('admin.banners.field.activate')}</span>
			</label>
		</div>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (createOpen = false)}>{$t('common.cancel')}</Button>
			<Button onclick={handleCreate} disabled={isCreating || !createText.trim()}>
				{#if isCreating}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('admin.banners.create')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Edit dialog -->
<Dialog.Root bind:open={editOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{$t('admin.banners.editDialog.title')}</Dialog.Title>
		</Dialog.Header>
		<div class="space-y-4 py-2">
			<div class="space-y-2">
				<Label for="banner-edit-text">{$t('admin.banners.field.text')}</Label>
				<Input id="banner-edit-text" bind:value={editText} maxlength={500} />
			</div>
			<div class="space-y-2">
				<Label for="banner-edit-link-url">{$t('admin.banners.field.linkUrl')}</Label>
				<Input
					id="banner-edit-link-url"
					type="url"
					placeholder={$t('admin.banners.field.linkUrlPlaceholder')}
					bind:value={editLinkUrl}
					maxlength={500}
				/>
			</div>
			<div class="space-y-2">
				<Label for="banner-edit-link-label">{$t('admin.banners.field.linkLabel')}</Label>
				<Input
					id="banner-edit-link-label"
					placeholder={$t('admin.banners.field.linkLabelPlaceholder')}
					bind:value={editLinkLabel}
					maxlength={100}
					disabled={!editLinkUrl.trim()}
				/>
			</div>
		</div>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (editOpen = false)}>{$t('common.cancel')}</Button>
			<Button onclick={handleEdit} disabled={isEditing || !editText.trim()}>
				{#if isEditing}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('common.save')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Delete confirmation -->
<Dialog.Root bind:open={deleteOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{$t('admin.banners.deleteDialog.title')}</Dialog.Title>
			<Dialog.Description>{$t('admin.banners.deleteDialog.description')}</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (deleteOpen = false)}>{$t('common.cancel')}</Button>
			<Button variant="destructive" onclick={handleDelete} disabled={isDeleting}>
				{#if isDeleting}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('common.delete')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

