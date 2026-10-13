<script lang="ts">
	import { onMount } from 'svelte';
	import { t } from '$lib/i18n';
	import { translateError } from '$lib/utils/translate-error';
	import {
		adminGetDailyChallenges,
		adminSetDailyChallenge,
		adminClearDailyChallenge,
		type AdminDailyDay
	} from '$lib/api/daily';
	import { getSongs } from '$lib/api/songs';
	import type { Song } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import * as Dialog from '$lib/components/ui/dialog';
	import { toast } from 'svelte-sonner';
	import { CalendarDays, Lock, Loader2, RotateCcw, Pencil, X } from '@lucide/svelte';

	const SONG_COUNT = 5;

	let days = $state<AdminDailyDay[]>([]);
	let isLoading = $state(true);
	let loadFailed = $state(false);
	let todayIso = $state('');

	// Song picker dialog
	let pickerOpen = $state(false);
	let pickerDay = $state<AdminDailyDay | null>(null);
	let allSongs = $state<Song[] | null>(null);
	let search = $state('');
	let selected = $state<Song[]>([]);
	let isSaving = $state(false);

	const playableSongs = $derived((allSongs ?? []).filter((s) => !!s.previewUrl));
	const searchResults = $derived.by(() => {
		const q = search.trim().toLowerCase();
		const pool = q
			? playableSongs.filter((s) => s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q))
			: playableSongs;
		return pool.filter((s) => !selected.some((x) => x.id === s.id)).slice(0, 30);
	});

	async function load() {
		isLoading = true;
		loadFailed = false;
		const result = await adminGetDailyChallenges();
		if (result.success) {
			days = result.data;
		} else {
			loadFailed = true;
			toast.error($t('daily.admin.loadError'), { description: translateError(result.error) });
		}
		isLoading = false;
	}

	async function openPicker(day: AdminDailyDay) {
		pickerDay = day;
		search = '';
		selected = [];
		pickerOpen = true;

		if (allSongs === null) {
			const result = await getSongs();
			allSongs = result.success ? result.data : [];
		}

		// Pre-select the day's current songs, in order.
		const byId = new Map((allSongs ?? []).map((s) => [s.id, s]));
		selected = day.songs.map((s) => byId.get(s.songId)).filter((s): s is Song => !!s && !!s.previewUrl);
	}

	function toggle(song: Song) {
		if (selected.some((s) => s.id === song.id)) {
			selected = selected.filter((s) => s.id !== song.id);
		} else if (selected.length < SONG_COUNT) {
			selected = [...selected, song];
		}
	}

	async function save() {
		if (!pickerDay || selected.length !== SONG_COUNT) return;
		isSaving = true;
		const result = await adminSetDailyChallenge(pickerDay.date, selected.map((s) => s.id));
		isSaving = false;
		if (result.success) {
			toast.success($t('daily.admin.saved'));
			pickerOpen = false;
			await load();
		} else {
			toast.error(translateError(result.error));
		}
	}

	async function clearDay(day: AdminDailyDay) {
		const result = await adminClearDailyChallenge(day.date);
		if (result.success) {
			toast.success($t('daily.admin.cleared'));
			await load();
		} else {
			toast.error(translateError(result.error));
		}
	}

	function formatDate(iso: string): string {
		const [y, m, d] = iso.split('-').map(Number);
		return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
	}

	onMount(() => {
		// The server decides "today" in Stockholm time; this only highlights the row.
		todayIso = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm' }).format(new Date());
		load();
	});
</script>

<svelte:head>
	<title>{$t('daily.admin.title')} - Admin - Quizlas</title>
</svelte:head>

<div class="container py-8">
	<div class="mb-6">
		<h1 class="flex items-center gap-2 text-3xl font-bold tracking-tight">
			<CalendarDays class="h-7 w-7 text-primary" aria-hidden="true" />
			{$t('daily.admin.title')}
		</h1>
		<p class="mt-1 max-w-2xl text-muted-foreground">{$t('daily.admin.description')}</p>
	</div>

	{#if isLoading && days.length === 0}
		<div class="space-y-3">
			{#each Array(5) as _}
				<Skeleton class="h-20 w-full" />
			{/each}
		</div>
	{:else if loadFailed}
		<div class="flex flex-col items-start gap-3" role="alert">
			<p class="text-sm text-muted-foreground">{$t('daily.admin.loadError')}</p>
			<Button variant="outline" onclick={load}>{$t('common.tryAgain')}</Button>
		</div>
	{:else}
		<ul class="space-y-3">
			{#each days as day (day.date)}
				<li class="rounded-lg border p-4 {day.date === todayIso ? 'border-primary/60 bg-primary/5' : ''}">
					<div class="flex flex-wrap items-center gap-2">
						<span class="font-semibold">{formatDate(day.date)}</span>
						<span class="text-sm text-muted-foreground">{$t('daily.number', { values: { number: day.number } })}</span>
						{#if day.date === todayIso}
							<Badge>{$t('daily.admin.today')}</Badge>
						{/if}
						{#if day.exists}
							<Badge variant="outline">{day.isOverridden ? $t('daily.admin.overridden') : $t('daily.admin.auto')}</Badge>
							<span class="text-sm text-muted-foreground">
								{$t('daily.admin.players', { values: { count: day.playerCount } })}
							</span>
						{/if}

						<div class="ml-auto flex items-center gap-2">
							{#if day.canEdit}
								<Button size="sm" variant="outline" onclick={() => openPicker(day)}>
									<Pencil class="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
									{$t('daily.admin.edit')}
								</Button>
								{#if day.exists}
									<Button size="sm" variant="ghost" onclick={() => clearDay(day)}>
										<RotateCcw class="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
										{$t('daily.admin.clear')}
									</Button>
								{/if}
							{:else if day.exists && day.playerCount > 0}
								<span class="flex items-center gap-1 text-xs text-muted-foreground">
									<Lock class="h-3.5 w-3.5" aria-hidden="true" />
									{$t('daily.admin.locked')}
								</span>
							{/if}
						</div>
					</div>

					{#if day.songs.length > 0}
						<ol class="mt-3 grid gap-1 text-sm sm:grid-cols-2 lg:grid-cols-5">
							{#each day.songs as song (song.position)}
								<li class="truncate">
									<span class="text-muted-foreground">{song.position}.</span>
									<span class="font-medium">{song.title}</span>
									<span class="text-muted-foreground">– {song.artist}</span>
								</li>
							{/each}
						</ol>
					{:else}
						<p class="mt-2 text-sm text-muted-foreground">{$t('daily.admin.notCreated')}</p>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>

<Dialog.Root bind:open={pickerOpen}>
	<Dialog.Content class="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
		<Dialog.Header>
			<Dialog.Title>
				{pickerDay ? $t('daily.admin.dialogTitle', { values: { date: formatDate(pickerDay.date) } }) : ''}
			</Dialog.Title>
			<Dialog.Description>{$t('daily.admin.onlyWithPreview')}</Dialog.Description>
		</Dialog.Header>

		<div class="space-y-4">
			<div>
				<p class="mb-2 text-sm font-medium" aria-live="polite">
					{$t('daily.admin.selected', { values: { count: selected.length } })}
				</p>
				<ol class="space-y-1">
					{#each selected as song, i (song.id)}
						<li class="flex items-center gap-2 rounded-md bg-primary/10 px-2 py-1.5 text-sm">
							<span class="w-5 tabular-nums text-muted-foreground">{i + 1}.</span>
							<span class="min-w-0 flex-1 truncate">
								<span class="font-medium">{song.title}</span>
								<span class="text-muted-foreground">– {song.artist}</span>
							</span>
							<Button size="icon" variant="ghost" class="h-7 w-7" onclick={() => toggle(song)} aria-label="{$t('daily.admin.cancel')}: {song.title}">
								<X class="h-4 w-4" aria-hidden="true" />
							</Button>
						</li>
					{/each}
				</ol>
			</div>

			<Input bind:value={search} placeholder={$t('daily.admin.searchPlaceholder')} aria-label={$t('daily.admin.searchPlaceholder')} />

			{#if allSongs === null}
				<div class="flex justify-center py-6"><Loader2 class="h-6 w-6 animate-spin text-muted-foreground motion-reduce:animate-none" aria-hidden="true" /></div>
			{:else}
				<ul class="max-h-72 space-y-1 overflow-y-auto">
					{#each searchResults as song (song.id)}
						<li>
							<button
								type="button"
								class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
								onclick={() => toggle(song)}
								disabled={selected.length >= SONG_COUNT}
							>
								<span class="min-w-0 flex-1 truncate">
									<span class="font-medium">{song.title}</span>
									<span class="text-muted-foreground">– {song.artist}</span>
								</span>
								<span class="shrink-0 text-xs text-muted-foreground">{song.year || ''}</span>
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (pickerOpen = false)}>{$t('daily.admin.cancel')}</Button>
			<Button onclick={save} disabled={selected.length !== SONG_COUNT || isSaving}>
				{#if isSaving}<Loader2 class="mr-2 h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />{/if}
				{$t('daily.admin.save')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
