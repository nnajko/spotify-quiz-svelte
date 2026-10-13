<script lang="ts">
	import { Checkbox } from '$lib/components/ui/checkbox';
	import { onMount } from 'svelte';
	import { t, locale } from '$lib/i18n';
	import {
		getAdminCollections,
		updateCollection,
		collectionTitle,
		type AdminCollection
	} from '$lib/api/collections';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Textarea } from '$lib/components/ui/textarea';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Label } from '$lib/components/ui/label';
	import * as Dialog from '$lib/components/ui/dialog';
	import { toast } from 'svelte-sonner';
	import { translateError } from '$lib/utils/translate-error';
	import { ExternalLink, Layers, Loader2, Pencil } from '@lucide/svelte';

	const MAX_TITLE = 100;
	const MAX_INTRO = 2000;

	let collections = $state<AdminCollection[]>([]);
	let isLoading = $state(true);
	let loadFailed = $state(false);

	let editOpen = $state(false);
	let editing = $state<AdminCollection | null>(null);
	let isCollection = $state(false);
	let titleSv = $state('');
	let titleEn = $state('');
	let introSv = $state('');
	let introEn = $state('');
	let sortOrder = $state(0);
	let isSaving = $state(false);

	const featured = $derived(collections.filter((c) => c.isCollection));
	const canSave = $derived(
		!isCollection ||
			(titleSv.trim() !== '' && titleEn.trim() !== '' && introSv.trim() !== '' && introEn.trim() !== '')
	);

	function wordCount(text: string): number {
		return text.trim() ? text.trim().split(/\s+/).length : 0;
	}

	async function load() {
		isLoading = true;
		loadFailed = false;
		const result = await getAdminCollections();
		if (result.success) {
			collections = result.data;
		} else {
			loadFailed = true;
			toast.error(translateError(result.error));
		}
		isLoading = false;
	}

	function openEdit(collection: AdminCollection) {
		editing = collection;
		isCollection = collection.isCollection;
		titleSv = collection.titleSv ?? collection.name;
		titleEn = collection.titleEn ?? collection.name;
		introSv = collection.introSv ?? '';
		introEn = collection.introEn ?? '';
		sortOrder = collection.sortOrder;
		editOpen = true;
	}

	async function handleSave(event: SubmitEvent) {
		event.preventDefault();
		if (!editing || !canSave) return;
		isSaving = true;
		const result = await updateCollection(editing.tagId, {
			isCollection,
			titleSv: titleSv.trim() || null,
			titleEn: titleEn.trim() || null,
			introSv: introSv.trim() || null,
			introEn: introEn.trim() || null,
			sortOrder: Number.isFinite(sortOrder) ? Math.max(0, Math.trunc(sortOrder)) : 0
		});
		isSaving = false;
		if (result.success) {
			collections = collections.map((c) => (c.tagId === result.data.tagId ? result.data : c));
			editOpen = false;
			toast.success($t('collections.admin.saved'));
		} else {
			toast.error(translateError(result.error));
		}
	}

	onMount(load);
</script>

<svelte:head>
	<title>{$t('collections.admin.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<div class="mb-8">
		<h1 class="flex items-center gap-2 text-3xl font-bold tracking-tight">
			<Layers class="h-7 w-7" />
			{$t('collections.admin.title')}
		</h1>
		<p class="mt-1 max-w-2xl text-muted-foreground">{$t('collections.admin.description')}</p>
		<p class="mt-2 text-sm">
			<a href="/admin/tags" class="text-primary underline underline-offset-4">{$t('collections.admin.manageTags')}</a>
		</p>
	</div>

	{#if isLoading}
		<div class="space-y-2">
			{#each Array(4) as _, i (i)}
				<Skeleton class="h-14 w-full" />
			{/each}
		</div>
	{:else if loadFailed}
		<div class="rounded-lg border p-6 text-center">
			<p class="text-muted-foreground">{$t('collections.admin.loadError')}</p>
			<Button variant="outline" class="mt-3" onclick={load}>{$t('collections.admin.retry')}</Button>
		</div>
	{:else if collections.length === 0}
		<p class="rounded-lg border p-6 text-center text-muted-foreground">{$t('collections.admin.noTags')}</p>
	{:else}
		<p class="mb-3 text-sm text-muted-foreground">
			{$t('collections.admin.featuredCount', { values: { count: featured.length } })}
		</p>
		<ul class="divide-y rounded-lg border">
			{#each collections as collection (collection.tagId)}
				<li class="flex flex-wrap items-center gap-3 p-4">
					<div class="min-w-0 flex-1">
						<div class="flex flex-wrap items-center gap-2">
							<span class="font-medium">
								{collection.isCollection ? collectionTitle({ titleSv: collection.titleSv ?? collection.name, titleEn: collection.titleEn ?? collection.name }, $locale) : collection.name}
							</span>
							<code class="text-xs text-muted-foreground">/explore/{collection.slug}</code>
							{#if collection.isCollection}
								<Badge>{$t('collections.admin.featured')}</Badge>
								<span class="text-xs text-muted-foreground">#{collection.sortOrder}</span>
							{/if}
							{#if !collection.isActive}
								<Badge variant="outline">{$t('collections.admin.inactive')}</Badge>
							{/if}
						</div>
						<p class="mt-1 text-xs text-muted-foreground">
							{$t('explore.quizzesAvailable', { values: { count: collection.quizCount } })}
						</p>
					</div>
					{#if collection.isCollection && collection.isActive}
						<Button variant="ghost" size="sm" href="/explore/{collection.slug}" target="_blank" rel="noopener">
							<ExternalLink class="mr-1 h-4 w-4" />
							{$t('collections.admin.view')}
						</Button>
					{/if}
					<Button variant="outline" size="sm" onclick={() => openEdit(collection)}>
						<Pencil class="mr-1 h-4 w-4" />
						{$t('collections.admin.edit')}
					</Button>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<Dialog.Root bind:open={editOpen}>
	<Dialog.Content class="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
		<Dialog.Header>
			<Dialog.Title>{$t('collections.admin.editTitle', { values: { name: editing?.name ?? '' } })}</Dialog.Title>
			<Dialog.Description>{$t('collections.admin.editDescription')}</Dialog.Description>
		</Dialog.Header>

		<form class="space-y-5" onsubmit={handleSave}>
			<label class="flex items-start gap-3 rounded-md border p-3">
				<Checkbox class="mt-1" bind:checked={isCollection} />
				<span>
					<span class="block font-medium">{$t('collections.admin.isCollection')}</span>
					<span class="block text-sm text-muted-foreground">{$t('collections.admin.isCollectionHint')}</span>
				</span>
			</label>

			<div class="grid gap-4 sm:grid-cols-2">
				<div class="space-y-2">
					<Label for="title-sv">{$t('collections.admin.titleSv')}</Label>
					<Input id="title-sv" bind:value={titleSv} maxlength={MAX_TITLE} required={isCollection} />
				</div>
				<div class="space-y-2">
					<Label for="title-en">{$t('collections.admin.titleEn')}</Label>
					<Input id="title-en" bind:value={titleEn} maxlength={MAX_TITLE} required={isCollection} />
				</div>
			</div>

			{#each [{ id: 'intro-sv', label: $t('collections.admin.introSv') }, { id: 'intro-en', label: $t('collections.admin.introEn') }] as field (field.id)}
				{@const words = wordCount(field.id === 'intro-sv' ? introSv : introEn)}
				<div class="space-y-2">
					<Label for={field.id}>{field.label}</Label>
					{#if field.id === 'intro-sv'}
						<Textarea id={field.id} rows={6} bind:value={introSv} maxlength={MAX_INTRO} required={isCollection} />
					{:else}
						<Textarea id={field.id} rows={6} bind:value={introEn} maxlength={MAX_INTRO} required={isCollection} />
					{/if}
					<p class="text-xs {words > 0 && (words < 100 || words > 200) ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground'}">
						{$t('collections.admin.wordCount', { values: { count: words } })}
					</p>
				</div>
			{/each}

			<div class="max-w-40 space-y-2">
				<Label for="sort-order">{$t('collections.admin.sortOrder')}</Label>
				<Input id="sort-order" type="number" min="0" max="10000" bind:value={sortOrder} />
			</div>

			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (editOpen = false)}>{$t('common.cancel')}</Button>
				<Button type="submit" disabled={isSaving || !canSave}>
					{#if isSaving}<Loader2 class="mr-2 h-4 w-4 animate-spin" />{/if}
					{$t('common.save')}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
