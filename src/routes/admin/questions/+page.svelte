<script lang="ts">
	import { onMount } from 'svelte';
	import { t } from '$lib/i18n';
	import {
		getQuestions,
		createQuestion,
		updateQuestion,
		deleteQuestion
	} from '$lib/api/questions';
	import { getSongs } from '$lib/api/songs';
	import type { Question, Song, CreateQuestionRequest, UpdateQuestionRequest } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import * as Dialog from '$lib/components/ui/dialog';
	import * as Command from '$lib/components/ui/command';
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
	import { Search, Plus, Pencil, Trash2, Loader2, HelpCircle } from '@lucide/svelte';

	let questions = $state<Question[]>([]);
	let songs = $state<Song[]>([]);
	let isLoading = $state(true);
	let searchQuery = $state('');

	// Create modal state
	let createModalOpen = $state(false);
	let createSongId = $state('');
	let createSongSearch = $state('');
	let createQuestionText = $state('');
	let createAnswer = $state('');
	let isCreating = $state(false);

	// Edit modal state
	let editModalOpen = $state(false);
	let questionToEdit = $state<Question | null>(null);
	let editQuestionText = $state('');
	let editAnswer = $state('');
	let isEditSaving = $state(false);

	// Delete confirmation state
	let deleteModalOpen = $state(false);
	let questionToDelete = $state<Question | null>(null);
	let isDeleting = $state(false);

	const filteredQuestions = $derived(() => {
		if (!searchQuery.trim()) return questions;
		const query = searchQuery.toLowerCase();
		return questions.filter(
			(q) =>
				q.question.toLowerCase().includes(query) ||
				q.answer.toLowerCase().includes(query) ||
				(q.song?.title.toLowerCase().includes(query) ?? false) ||
				(q.song?.artist.toLowerCase().includes(query) ?? false)
		);
	});

	const filteredSongs = $derived(() => {
		if (!createSongSearch.trim()) return songs;
		const query = createSongSearch.toLowerCase();
		return songs.filter(
			(s) =>
				s.title.toLowerCase().includes(query) ||
				s.artist.toLowerCase().includes(query)
		);
	});

	async function loadData() {
		isLoading = true;
		const [questionsResult, songsResult] = await Promise.all([getQuestions(), getSongs()]);
		if (questionsResult.success) {
			questions = questionsResult.data;
		} else {
			toast.error($t('admin.questions.toast.loadError'));
		}
		if (songsResult.success) {
			songs = songsResult.data;
		}
		isLoading = false;
	}

	function openCreateModal() {
		createSongId = '';
		createSongSearch = '';
		createQuestionText = '';
		createAnswer = '';
		createModalOpen = true;
	}

	async function handleCreate() {
		if (!createSongId || !createQuestionText.trim() || !createAnswer.trim()) return;

		isCreating = true;
		const data: CreateQuestionRequest = {
			songId: createSongId,
			question: createQuestionText.trim(),
			answer: createAnswer.trim()
		};
		const result = await createQuestion(data);
		if (result.success) {
			// Attach song info for display
			const song = songs.find((s) => s.id === createSongId);
			if (song) {
				result.data.song = song;
			}
			questions = [...questions, result.data];
			toast.success($t('admin.questions.toast.created'));
			createModalOpen = false;
		} else {
		toast.error($t('admin.questions.toast.createError'), {
			description: translateError(result.error)
		});
		}
		isCreating = false;
	}

	function openEditModal(question: Question) {
		questionToEdit = question;
		editQuestionText = question.question;
		editAnswer = question.answer;
		editModalOpen = true;
	}

	async function handleEdit() {
		if (!questionToEdit) return;

		isEditSaving = true;
		const data: UpdateQuestionRequest = {
			question: editQuestionText.trim(),
			answer: editAnswer.trim()
		};
		const result = await updateQuestion(questionToEdit.id, data);
		if (result.success) {
			const index = questions.findIndex((q) => q.id === questionToEdit!.id);
			if (index !== -1) {
				// Preserve existing song data
				result.data.song = questions[index].song;
				questions[index] = result.data;
			}
			toast.success($t('admin.questions.toast.updated'));
			editModalOpen = false;
		} else {
		toast.error($t('admin.questions.toast.updateError'), {
			description: translateError(result.error)
		});
		}
		isEditSaving = false;
	}

	function openDeleteModal(question: Question) {
		questionToDelete = question;
		deleteModalOpen = true;
	}

	async function handleDelete() {
		if (!questionToDelete) return;

		isDeleting = true;
		const result = await deleteQuestion(questionToDelete.id);
		if (result.success) {
			questions = questions.filter((q) => q.id !== questionToDelete!.id);
			toast.success($t('admin.questions.toast.deleted'));
			deleteModalOpen = false;
		} else {
		toast.error($t('admin.questions.toast.deleteError'), {
			description: translateError(result.error)
		});
		}
		isDeleting = false;
	}

	function getSongLabel(songId: string): string {
		const song = songs.find((s) => s.id === songId);
		return song ? `${song.title} - ${song.artist}` : songId;
	}

	onMount(loadData);
</script>

<svelte:head>
	<title>{$t('admin.questions.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<div class="mb-8 flex items-center justify-between">
		<div>
			<h1 class="text-3xl font-bold tracking-tight">{$t('admin.questions.title')}</h1>
			<p class="text-muted-foreground">{$t('admin.questions.description')}</p>
		</div>
		<Button onclick={openCreateModal}>
			<Plus class="mr-2 h-4 w-4" />
			{$t('admin.questions.addQuestion')}
		</Button>
	</div>

	<!-- Search -->
	<div class="mb-6">
		<div class="relative max-w-sm">
			<Search class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
			<Input
				type="text"
				placeholder={$t('admin.questions.searchPlaceholder')}
				class="pl-9"
				bind:value={searchQuery}
			/>
		</div>
	</div>

	<!-- Questions Table -->
	{#if isLoading}
		<div class="space-y-2">
			{#each Array(5) as _}
				<Skeleton class="h-12 w-full" />
			{/each}
		</div>
	{:else if filteredQuestions().length === 0}
		<div class="py-12 text-center">
			<div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
				<HelpCircle class="h-8 w-8 text-muted-foreground" />
			</div>
			<p class="text-muted-foreground">
				{searchQuery ? $t('admin.questions.noResults') : $t('admin.questions.empty')}
			</p>
		</div>
	{:else}
		<div class="mb-2 text-sm text-muted-foreground">
			{$t('admin.questions.count', { values: { count: filteredQuestions().length } })}
		</div>
		<div class="rounded-md border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>{$t('admin.questions.table.question')}</TableHead>
						<TableHead>{$t('admin.questions.table.answer')}</TableHead>
						<TableHead>{$t('admin.questions.table.song')}</TableHead>
						<TableHead class="text-right">{$t('admin.questions.table.actions')}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{#each filteredQuestions() as question (question.id)}
						<TableRow>
							<TableCell class="max-w-[300px]">
								<span class="line-clamp-2 font-medium">{question.question}</span>
							</TableCell>
							<TableCell class="max-w-[200px]">
								<span class="line-clamp-1">{question.answer}</span>
							</TableCell>
							<TableCell>
								{#if question.song}
									<div class="flex flex-col">
										<span class="text-sm font-medium">{question.song.title}</span>
										<span class="text-xs text-muted-foreground">{question.song.artist}</span>
									</div>
								{:else}
									<Badge variant="outline">{question.songId.slice(0, 8)}...</Badge>
								{/if}
							</TableCell>
							<TableCell class="text-right">
								<div class="flex items-center justify-end gap-2">
									<Button
										variant="outline"
										size="sm"
										onclick={() => openEditModal(question)}
									>
										<Pencil class="h-4 w-4" />
									</Button>
									<Button
										variant="destructive"
										size="sm"
										onclick={() => openDeleteModal(question)}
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

<!-- Create Question Modal -->
<Dialog.Root bind:open={createModalOpen}>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>{$t('admin.questions.createModal.title')}</Dialog.Title>
			<Dialog.Description>{$t('admin.questions.createModal.description')}</Dialog.Description>
		</Dialog.Header>

		<div class="space-y-4 py-4">
			<!-- Song Selector -->
			<div class="space-y-2">
				<Label id="create-song-label">{$t('admin.questions.createModal.songLabel')}</Label>
				{#if createSongId}
					<div class="rounded-md bg-muted p-2">
						<p class="text-sm font-medium">{getSongLabel(createSongId)}</p>
					</div>
				{/if}
				<!-- Filtering stays ours (title/artist, first 20 hits); Command adds arrow-key navigation. -->
				<Command.Root shouldFilter={false} class="rounded-md border" aria-labelledby="create-song-label">
					<Command.Input
						placeholder={$t('admin.questions.createModal.songSearchPlaceholder')}
						bind:value={createSongSearch}
					/>
					<Command.List class="max-h-40">
						<Command.Empty>{$t('admin.questions.createModal.noSongsFound')}</Command.Empty>
						{#each filteredSongs().slice(0, 20) as song (song.id)}
							<Command.Item
								value={song.id}
								data-checked={createSongId === song.id}
								class={createSongId === song.id ? 'font-medium' : ''}
								onSelect={() => (createSongId = song.id)}
							>
								{song.title} - {song.artist}
							</Command.Item>
						{/each}
					</Command.List>
				</Command.Root>
			</div>

			<div class="space-y-2">
				<Label for="create-question">{$t('admin.questions.createModal.questionLabel')}</Label>
				<Textarea
					id="create-question"
					placeholder={$t('admin.questions.createModal.questionPlaceholder')}
					bind:value={createQuestionText}
				/>
			</div>

			<div class="space-y-2">
				<Label for="create-answer">{$t('admin.questions.createModal.answerLabel')}</Label>
				<Input
					id="create-answer"
					type="text"
					placeholder={$t('admin.questions.createModal.answerPlaceholder')}
					bind:value={createAnswer}
				/>
			</div>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (createModalOpen = false)}>
				{$t('common.cancel')}
			</Button>
			<Button
				onclick={handleCreate}
				disabled={isCreating || !createSongId || !createQuestionText.trim() || !createAnswer.trim()}
			>
				{#if isCreating}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('admin.questions.createModal.submit')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Edit Question Modal -->
<Dialog.Root bind:open={editModalOpen}>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>{$t('admin.questions.editModal.title')}</Dialog.Title>
			<Dialog.Description>
				{#if questionToEdit?.song}
					{$t('admin.questions.editModal.description', {
						values: { song: `${questionToEdit.song.title} - ${questionToEdit.song.artist}` }
					})}
				{/if}
			</Dialog.Description>
		</Dialog.Header>

		<div class="space-y-4 py-4">
			<div class="space-y-2">
				<Label for="edit-question">{$t('admin.questions.editModal.questionLabel')}</Label>
				<Textarea id="edit-question" bind:value={editQuestionText} />
			</div>
			<div class="space-y-2">
				<Label for="edit-answer">{$t('admin.questions.editModal.answerLabel')}</Label>
				<Input id="edit-answer" type="text" bind:value={editAnswer} />
			</div>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (editModalOpen = false)}>
				{$t('common.cancel')}
			</Button>
			<Button onclick={handleEdit} disabled={isEditSaving}>
				{#if isEditSaving}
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
			<Dialog.Title>{$t('admin.questions.deleteModal.title')}</Dialog.Title>
			<Dialog.Description>
				{#if questionToDelete}
					{$t('admin.questions.deleteModal.description', {
						values: { question: questionToDelete.question }
					})}
				{/if}
			</Dialog.Description>
		</Dialog.Header>

		<div class="py-4">
			<p class="text-sm text-destructive">
				{$t('admin.questions.deleteModal.warning')}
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
				{$t('admin.questions.deleteModal.confirm')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
