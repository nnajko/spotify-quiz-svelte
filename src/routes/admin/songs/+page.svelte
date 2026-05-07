<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { t } from '$lib/i18n';
	import { getSongs, addSong, updateSong, deleteSong } from '$lib/api/songs';
	import { startBackfillSongPreviews, getBackfillSongPreviewsStatus } from '$lib/api/admin';
	import type { Song, UpdateSongRequest, BackfillStatus } from '$lib/types/api';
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
	import { Search, Plus, Pencil, Trash2, Loader2, Music, Download, AlertCircle, Check } from '@lucide/svelte';

	let songs = $state<Song[]>([]);
	let isLoading = $state(true);
	let searchQuery = $state('');
	let showOnlyMissingPreview = $state(false);

	// Add song modal state
	let addModalOpen = $state(false);
	let spotifyId = $state('');
	let isAdding = $state(false);

	// Edit song modal state
	let editModalOpen = $state(false);
	let songToEdit = $state<Song | null>(null);
	let editTitle = $state('');
	let editArtist = $state('');
	let editAlbum = $state('');
	let editYear = $state(0);
	let editPreviewUrl = $state('');
	let isEditing = $state(false);

	// Delete confirmation state
	let deleteModalOpen = $state(false);
	let songToDelete = $state<Song | null>(null);
	let isDeleting = $state(false);

	// Backfill state — single source of truth comes from the server's status endpoint.
	let backfillStatus = $state<BackfillStatus | null>(null);
	let pollTimer: ReturnType<typeof setTimeout> | null = null;
	const isBackfilling = $derived(backfillStatus?.state === 'Running');

	function stopPolling() {
		if (pollTimer) {
			clearTimeout(pollTimer);
			pollTimer = null;
		}
	}

	function schedulePoll() {
		stopPolling();
		pollTimer = setTimeout(pollBackfill, 3000);
	}

	async function pollBackfill() {
		const result = await getBackfillSongPreviewsStatus();
		if (!result.success) {
			// Don't toast on transient poll failures; just retry.
			schedulePoll();
			return;
		}

		const previousState = backfillStatus?.state;
		backfillStatus = result.data;

		if (result.data.state === 'Running') {
			schedulePoll();
		} else if (previousState === 'Running' && result.data.state === 'Completed') {
			toast.success($t('admin.songs.backfillDone', {
				values: { updated: result.data.updated, noMatch: result.data.noMatch }
			}));
			await loadSongs();
		} else if (previousState === 'Running' && result.data.state === 'Failed') {
			toast.error($t('admin.songs.backfillError'), {
				description: result.data.errorMessage ?? undefined
			});
		}
	}

	async function handleBackfillPreviews() {
		const result = await startBackfillSongPreviews();
		if (!result.success) {
			toast.error($t('admin.songs.backfillError'), { description: translateError(result.error) });
			return;
		}
		backfillStatus = result.data;
		toast.info($t('admin.songs.backfillStarted'));
		schedulePoll();
	}

	onDestroy(stopPolling);

	const missingPreviewCount = $derived(songs.filter((s) => !s.previewUrl).length);

	const filteredSongs = $derived(() => {
		let result = songs;
		if (showOnlyMissingPreview) {
			result = result.filter((s) => !s.previewUrl);
		}
		if (!searchQuery.trim()) return result;
		const query = searchQuery.toLowerCase();
		return result.filter(
			(s) =>
				s.title.toLowerCase().includes(query) ||
				s.artist.toLowerCase().includes(query) ||
				s.album.toLowerCase().includes(query) ||
				s.identifier.toLowerCase().includes(query)
		);
	});

	async function loadSongs() {
		isLoading = true;
		const result = await getSongs();
		if (result.success) {
			songs = result.data;
		} else {
			toast.error($t('admin.songs.toast.loadError'));
		}
		isLoading = false;
	}

	function openAddModal() {
		spotifyId = '';
		addModalOpen = true;
	}

	async function handleAddSong() {
		if (!spotifyId.trim()) return;

		isAdding = true;
		const result = await addSong(spotifyId.trim());
		if (result.success) {
			songs = [...songs, result.data];
			toast.success(
				$t('admin.songs.toast.added', { values: { title: result.data.title } })
			);
			addModalOpen = false;
		} else {
			toast.error($t('admin.songs.toast.addError'), { description: translateError(result.error) });
		}
		isAdding = false;
	}

	function openEditModal(song: Song) {
		songToEdit = song;
		editTitle = song.title;
		editArtist = song.artist;
		editAlbum = song.album;
		editYear = song.year;
		editPreviewUrl = song.previewUrl ?? '';
		editModalOpen = true;
	}

	async function handleEditSong() {
		if (!songToEdit) return;

		isEditing = true;
		const data: UpdateSongRequest = {
			title: editTitle,
			artist: editArtist,
			album: editAlbum,
			year: editYear,
			previewUrl: editPreviewUrl.trim() || null
		};
		const result = await updateSong(songToEdit.id, data);
		if (result.success) {
			const index = songs.findIndex((s) => s.id === songToEdit!.id);
			if (index !== -1) {
				songs[index] = result.data;
			}
			toast.success(
				$t('admin.songs.toast.updated', { values: { title: result.data.title } })
			);
			editModalOpen = false;
		} else {
			toast.error($t('admin.songs.toast.updateError'), { description: translateError(result.error) });
		}
		isEditing = false;
	}

	function openDeleteModal(song: Song) {
		songToDelete = song;
		deleteModalOpen = true;
	}

	async function handleDeleteSong() {
		if (!songToDelete) return;

		isDeleting = true;
		const result = await deleteSong(songToDelete.id);
		if (result.success) {
			songs = songs.filter((s) => s.id !== songToDelete!.id);
			toast.success(
				$t('admin.songs.toast.deleted', { values: { title: songToDelete.title } })
			);
			deleteModalOpen = false;
		} else {
			toast.error($t('admin.songs.toast.deleteError'), { description: translateError(result.error) });
		}
		isDeleting = false;
	}

	onMount(async () => {
		await loadSongs();
		// Re-attach to a backfill that's still running from a previous page visit.
		await pollBackfill();
	});
</script>

<svelte:head>
	<title>{$t('admin.songs.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<div class="mb-8 flex items-center justify-between">
		<div>
			<h1 class="text-3xl font-bold tracking-tight">{$t('admin.songs.title')}</h1>
			<p class="text-muted-foreground">{$t('admin.songs.description')}</p>
		</div>
		<div class="flex gap-2">
			<Button variant="outline" onclick={handleBackfillPreviews} disabled={isBackfilling}>
				{#if isBackfilling && backfillStatus}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
					{$t('admin.songs.backfillProgress', {
						values: {
							processed: backfillStatus.processed,
							total: backfillStatus.total
						}
					})}
				{:else}
					<Download class="mr-2 h-4 w-4" />
					{$t('admin.songs.backfillButton')}
				{/if}
			</Button>
			<Button onclick={openAddModal}>
				<Plus class="mr-2 h-4 w-4" />
				{$t('admin.songs.addSong')}
			</Button>
		</div>
	</div>

	<!-- Search + filter -->
	<div class="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
		<div class="relative w-full max-w-sm">
			<Search class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
			<Input
				type="text"
				placeholder={$t('admin.songs.searchPlaceholder')}
				class="pl-9"
				bind:value={searchQuery}
			/>
		</div>
		<Button
			variant={showOnlyMissingPreview ? 'default' : 'outline'}
			size="sm"
			onclick={() => (showOnlyMissingPreview = !showOnlyMissingPreview)}
			class="gap-2"
		>
			<AlertCircle class="h-4 w-4" />
			{$t('admin.songs.missingPreviewFilter', { values: { count: missingPreviewCount } })}
		</Button>
	</div>

	<!-- Songs Table -->
	{#if isLoading}
		<div class="space-y-2">
			{#each Array(5) as _}
				<Skeleton class="h-12 w-full" />
			{/each}
		</div>
	{:else if filteredSongs().length === 0}
		<div class="py-12 text-center">
			<div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
				<Music class="h-8 w-8 text-muted-foreground" />
			</div>
			<p class="text-muted-foreground">
				{searchQuery ? $t('admin.songs.noResults') : $t('admin.songs.empty')}
			</p>
		</div>
	{:else}
		<div class="mb-2 text-sm text-muted-foreground">
			{$t('admin.songs.count', { values: { count: filteredSongs().length } })}
		</div>
		<div class="rounded-md border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>{$t('admin.songs.table.title')}</TableHead>
						<TableHead>{$t('admin.songs.table.artist')}</TableHead>
						<TableHead>{$t('admin.songs.table.album')}</TableHead>
						<TableHead class="text-center">{$t('admin.songs.table.year')}</TableHead>
						<TableHead class="text-center">{$t('admin.songs.table.preview')}</TableHead>
						<TableHead>{$t('admin.songs.table.spotifyId')}</TableHead>
						<TableHead class="text-right">{$t('admin.songs.table.actions')}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{#each filteredSongs() as song (song.id)}
						<TableRow>
							<TableCell class="font-medium">{song.title}</TableCell>
							<TableCell>{song.artist}</TableCell>
							<TableCell class="max-w-[200px] truncate">{song.album}</TableCell>
							<TableCell class="text-center">
								<Badge variant="secondary">{song.year}</Badge>
							</TableCell>
							<TableCell class="text-center">
								{#if song.previewUrl}
									<Check class="mx-auto h-4 w-4 text-green-600" aria-label={$t('admin.songs.table.previewYes')} />
								{:else}
									<AlertCircle class="mx-auto h-4 w-4 text-amber-500" aria-label={$t('admin.songs.table.previewNo')} />
								{/if}
							</TableCell>
							<TableCell>
								<code class="text-xs text-muted-foreground">{song.identifier}</code>
							</TableCell>
							<TableCell class="text-right">
								<div class="flex items-center justify-end gap-2">
									<Button variant="outline" size="sm" onclick={() => openEditModal(song)}>
										<Pencil class="h-4 w-4" />
									</Button>
									<Button
										variant="destructive"
										size="sm"
										onclick={() => openDeleteModal(song)}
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

<!-- Add Song Modal -->
<Dialog.Root bind:open={addModalOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{$t('admin.songs.addModal.title')}</Dialog.Title>
			<Dialog.Description>{$t('admin.songs.addModal.description')}</Dialog.Description>
		</Dialog.Header>

		<div class="space-y-4 py-4">
			<div class="space-y-2">
				<Label for="spotify-id">{$t('admin.songs.addModal.spotifyIdLabel')}</Label>
				<Input
					id="spotify-id"
					type="text"
					placeholder={$t('admin.songs.addModal.spotifyIdPlaceholder')}
					bind:value={spotifyId}
				/>
				<p class="text-xs text-muted-foreground">
					{$t('admin.songs.addModal.spotifyIdHint')}
				</p>
			</div>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (addModalOpen = false)}>
				{$t('common.cancel')}
			</Button>
			<Button onclick={handleAddSong} disabled={isAdding || !spotifyId.trim()}>
				{#if isAdding}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('admin.songs.addModal.submit')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Edit Song Modal -->
<Dialog.Root bind:open={editModalOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{$t('admin.songs.editModal.title')}</Dialog.Title>
			<Dialog.Description>
				{#if songToEdit}
					{$t('admin.songs.editModal.description', {
						values: { spotifyId: songToEdit.identifier }
					})}
				{/if}
			</Dialog.Description>
		</Dialog.Header>

		<div class="space-y-4 py-4">
			<div class="space-y-2">
				<Label for="edit-title">{$t('admin.songs.editModal.titleLabel')}</Label>
				<Input id="edit-title" type="text" bind:value={editTitle} />
			</div>
			<div class="space-y-2">
				<Label for="edit-artist">{$t('admin.songs.editModal.artistLabel')}</Label>
				<Input id="edit-artist" type="text" bind:value={editArtist} />
			</div>
			<div class="space-y-2">
				<Label for="edit-album">{$t('admin.songs.editModal.albumLabel')}</Label>
				<Input id="edit-album" type="text" bind:value={editAlbum} />
			</div>
			<div class="space-y-2">
				<Label for="edit-year">{$t('admin.songs.editModal.yearLabel')}</Label>
				<Input id="edit-year" type="number" bind:value={editYear} />
			</div>
			<div class="space-y-2">
				<Label for="edit-preview-url">{$t('admin.songs.editModal.previewUrlLabel')}</Label>
				<Input
					id="edit-preview-url"
					type="url"
					placeholder={$t('admin.songs.editModal.previewUrlPlaceholder')}
					bind:value={editPreviewUrl}
				/>
				<p class="text-xs text-muted-foreground">
					{$t('admin.songs.editModal.previewUrlHelp')}
				</p>
			</div>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (editModalOpen = false)}>
				{$t('common.cancel')}
			</Button>
			<Button onclick={handleEditSong} disabled={isEditing}>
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
			<Dialog.Title>{$t('admin.songs.deleteModal.title')}</Dialog.Title>
			<Dialog.Description>
				{#if songToDelete}
					{$t('admin.songs.deleteModal.description', {
						values: { title: songToDelete.title, artist: songToDelete.artist }
					})}
				{/if}
			</Dialog.Description>
		</Dialog.Header>

		<div class="py-4">
			<p class="text-sm text-destructive">
				{$t('admin.songs.deleteModal.warning')}
			</p>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (deleteModalOpen = false)}>
				{$t('common.cancel')}
			</Button>
			<Button variant="destructive" onclick={handleDeleteSong} disabled={isDeleting}>
				{#if isDeleting}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('admin.songs.deleteModal.confirm')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
