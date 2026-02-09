<script lang="ts">
	import { onMount } from 'svelte';
	import { t } from '$lib/i18n';
	import { getSections, createSection, updateSection, deleteSection } from '$lib/api/sections';
	import type { Section, CreateSectionRequest, UpdateSectionRequest } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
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
	import { Search, Plus, Pencil, Trash2, Loader2, Layers } from '@lucide/svelte';

	let sections = $state<Section[]>([]);
	let isLoading = $state(true);
	let searchQuery = $state('');

	// Create modal state
	let createModalOpen = $state(false);
	let createTitle = $state('');
	let createDescription = $state('');
	let isCreating = $state(false);

	// Edit modal state
	let editModalOpen = $state(false);
	let sectionToEdit = $state<Section | null>(null);
	let editTitle = $state('');
	let editDescription = $state('');
	let isEditing = $state(false);

	// Delete confirmation state
	let deleteModalOpen = $state(false);
	let sectionToDelete = $state<Section | null>(null);
	let isDeleting = $state(false);

	const filteredSections = $derived(() => {
		if (!searchQuery.trim()) return sections;
		const query = searchQuery.toLowerCase();
		return sections.filter(
			(s) =>
				s.title.toLowerCase().includes(query) ||
				s.description.toLowerCase().includes(query)
		);
	});

	async function loadSections() {
		isLoading = true;
		const result = await getSections();
		if (result.success) {
			sections = result.data;
		} else {
			toast.error($t('admin.sections.toast.loadError'));
		}
		isLoading = false;
	}

	function openCreateModal() {
		createTitle = '';
		createDescription = '';
		createModalOpen = true;
	}

	async function handleCreate() {
		if (!createTitle.trim()) return;

		isCreating = true;
		const data: CreateSectionRequest = {
			title: createTitle.trim(),
			description: createDescription.trim()
		};
		const result = await createSection(data);
		if (result.success) {
			sections = [...sections, result.data];
			toast.success(
				$t('admin.sections.toast.created', { values: { title: result.data.title } })
			);
			createModalOpen = false;
		} else {
		toast.error($t('admin.sections.toast.createError'), {
			description: translateError(result.error)
		});
		}
		isCreating = false;
	}

	function openEditModal(section: Section) {
		sectionToEdit = section;
		editTitle = section.title;
		editDescription = section.description;
		editModalOpen = true;
	}

	async function handleEdit() {
		if (!sectionToEdit) return;

		isEditing = true;
		const data: UpdateSectionRequest = {
			title: editTitle.trim(),
			description: editDescription.trim()
		};
		const result = await updateSection(sectionToEdit.id, data);
		if (result.success) {
			const index = sections.findIndex((s) => s.id === sectionToEdit!.id);
			if (index !== -1) {
				sections[index] = result.data;
			}
			toast.success(
				$t('admin.sections.toast.updated', { values: { title: result.data.title } })
			);
			editModalOpen = false;
		} else {
		toast.error($t('admin.sections.toast.updateError'), {
			description: translateError(result.error)
		});
		}
		isEditing = false;
	}

	function openDeleteModal(section: Section) {
		sectionToDelete = section;
		deleteModalOpen = true;
	}

	async function handleDelete() {
		if (!sectionToDelete) return;

		isDeleting = true;
		const result = await deleteSection(sectionToDelete.id);
		if (result.success) {
			sections = sections.filter((s) => s.id !== sectionToDelete!.id);
			toast.success(
				$t('admin.sections.toast.deleted', { values: { title: sectionToDelete.title } })
			);
			deleteModalOpen = false;
		} else {
		toast.error($t('admin.sections.toast.deleteError'), {
			description: translateError(result.error)
		});
		}
		isDeleting = false;
	}

	onMount(loadSections);
</script>

<svelte:head>
	<title>{$t('admin.sections.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<div class="mb-8 flex items-center justify-between">
		<div>
			<h1 class="text-3xl font-bold tracking-tight">{$t('admin.sections.title')}</h1>
			<p class="text-muted-foreground">{$t('admin.sections.description')}</p>
		</div>
		<Button onclick={openCreateModal}>
			<Plus class="mr-2 h-4 w-4" />
			{$t('admin.sections.addSection')}
		</Button>
	</div>

	<!-- Search -->
	<div class="mb-6">
		<div class="relative max-w-sm">
			<Search class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
			<Input
				type="text"
				placeholder={$t('admin.sections.searchPlaceholder')}
				class="pl-9"
				bind:value={searchQuery}
			/>
		</div>
	</div>

	<!-- Sections Table -->
	{#if isLoading}
		<div class="space-y-2">
			{#each Array(5) as _}
				<Skeleton class="h-12 w-full" />
			{/each}
		</div>
	{:else if filteredSections().length === 0}
		<div class="py-12 text-center">
			<div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
				<Layers class="h-8 w-8 text-muted-foreground" />
			</div>
			<p class="text-muted-foreground">
				{searchQuery ? $t('admin.sections.noResults') : $t('admin.sections.empty')}
			</p>
		</div>
	{:else}
		<div class="mb-2 text-sm text-muted-foreground">
			{$t('admin.sections.count', { values: { count: filteredSections().length } })}
		</div>
		<div class="rounded-md border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>{$t('admin.sections.table.title')}</TableHead>
						<TableHead>{$t('admin.sections.table.description')}</TableHead>
						<TableHead class="text-center">{$t('admin.sections.table.questions')}</TableHead>
						<TableHead class="text-right">{$t('admin.sections.table.actions')}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{#each filteredSections() as section (section.id)}
						<TableRow>
							<TableCell class="font-medium">{section.title}</TableCell>
							<TableCell class="max-w-[300px]">
								<span class="line-clamp-2 text-sm text-muted-foreground">
									{section.description}
								</span>
							</TableCell>
							<TableCell class="text-center">
								<Badge variant="secondary">{section.questions.length}</Badge>
							</TableCell>
							<TableCell class="text-right">
								<div class="flex items-center justify-end gap-2">
									<Button
										variant="outline"
										size="sm"
										onclick={() => openEditModal(section)}
									>
										<Pencil class="h-4 w-4" />
									</Button>
									<Button
										variant="destructive"
										size="sm"
										onclick={() => openDeleteModal(section)}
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

<!-- Create Section Modal -->
<Dialog.Root bind:open={createModalOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{$t('admin.sections.createModal.title')}</Dialog.Title>
			<Dialog.Description>{$t('admin.sections.createModal.description')}</Dialog.Description>
		</Dialog.Header>

		<div class="space-y-4 py-4">
			<div class="space-y-2">
				<Label for="create-title">{$t('admin.sections.createModal.titleLabel')}</Label>
				<Input
					id="create-title"
					type="text"
					placeholder={$t('admin.sections.createModal.titlePlaceholder')}
					bind:value={createTitle}
				/>
			</div>
			<div class="space-y-2">
				<Label for="create-description">{$t('admin.sections.createModal.descriptionLabel')}</Label>
				<Textarea
					id="create-description"
					placeholder={$t('admin.sections.createModal.descriptionPlaceholder')}
					bind:value={createDescription}
				/>
			</div>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (createModalOpen = false)}>
				{$t('common.cancel')}
			</Button>
			<Button onclick={handleCreate} disabled={isCreating || !createTitle.trim()}>
				{#if isCreating}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('admin.sections.createModal.submit')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Edit Section Modal -->
<Dialog.Root bind:open={editModalOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{$t('admin.sections.editModal.title')}</Dialog.Title>
			<Dialog.Description>{$t('admin.sections.editModal.description')}</Dialog.Description>
		</Dialog.Header>

		<div class="space-y-4 py-4">
			<div class="space-y-2">
				<Label for="edit-title">{$t('admin.sections.editModal.titleLabel')}</Label>
				<Input id="edit-title" type="text" bind:value={editTitle} />
			</div>
			<div class="space-y-2">
				<Label for="edit-description">{$t('admin.sections.editModal.descriptionLabel')}</Label>
				<Textarea id="edit-description" bind:value={editDescription} />
			</div>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (editModalOpen = false)}>
				{$t('common.cancel')}
			</Button>
			<Button onclick={handleEdit} disabled={isEditing}>
				{#if isEditing}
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
			<Dialog.Title>{$t('admin.sections.deleteModal.title')}</Dialog.Title>
			<Dialog.Description>
				{#if sectionToDelete}
					{$t('admin.sections.deleteModal.description', {
						values: { title: sectionToDelete.title, questions: sectionToDelete.questions.length }
					})}
				{/if}
			</Dialog.Description>
		</Dialog.Header>

		<div class="py-4">
			<p class="text-sm text-destructive">
				{$t('admin.sections.deleteModal.warning')}
			</p>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (deleteModalOpen = false)}>
				{$t('common.cancel')}
			</Button>
			<Button variant="destructive" onclick={handleDelete} disabled={isDeleting}>
				{#if isDeleting}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('admin.sections.deleteModal.confirm')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
