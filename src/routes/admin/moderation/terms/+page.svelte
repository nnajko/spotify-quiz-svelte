<script lang="ts">
	import { askConfirm } from '$lib/stores/confirm.svelte';
	import { onMount } from 'svelte';
	import { t } from '$lib/i18n';
	import {
		checkModerationText,
		createModerationTerm,
		deleteModerationTerm,
		getModerationOverview,
		getModerationTerms
	} from '$lib/api/moderation';
	import type { ModerationTerm, ModerationTermKind, ModerationWordListHit } from '$lib/types/moderation';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { toast } from 'svelte-sonner';
	import { ArrowLeft, Loader2, Plus, RefreshCw, Search, Trash2 } from '@lucide/svelte';

	const kinds: ModerationTermKind[] = ['Deny', 'Allow'];

	let terms = $state<ModerationTerm[]>([]);
	let builtInCount = $state(0);
	let isLoading = $state(true);
	let loadFailed = $state(false);

	let newTerm = $state('');
	let newKind = $state<ModerationTermKind>('Deny');
	let newNote = $state('');
	let isAdding = $state(false);
	let deletingId = $state<string | null>(null);

	let testText = $state('');
	let isTesting = $state(false);
	let testHits = $state<ModerationWordListHit[] | null>(null);

	const termsByKind = $derived({
		Deny: terms.filter((term) => term.kind === 'Deny'),
		Allow: terms.filter((term) => term.kind === 'Allow')
	});

	async function load() {
		isLoading = true;
		loadFailed = false;
		const [termsResult, overviewResult] = await Promise.all([getModerationTerms(), getModerationOverview(1)]);
		if (termsResult.success) {
			terms = termsResult.data;
		} else {
			loadFailed = true;
		}
		if (overviewResult.success) {
			builtInCount = overviewResult.data.builtInDenyTermCount;
		}
		isLoading = false;
	}

	async function addTerm(event: SubmitEvent) {
		event.preventDefault();
		if (!newTerm.trim()) return;

		isAdding = true;
		const result = await createModerationTerm(newTerm.trim(), newKind, newNote.trim() || undefined);
		isAdding = false;

		if (result.success) {
			terms = [...terms, result.data].sort((a, b) => a.term.localeCompare(b.term));
			newTerm = '';
			newNote = '';
			toast.success($t('admin.moderation.terms.toast.added'));
		} else if (result.error.code === 'Moderation.TermAlreadyExists') {
			toast.error($t('admin.moderation.terms.toast.exists'));
		} else {
			toast.error($t('admin.moderation.terms.toast.error'));
		}
	}

	async function removeTerm(term: ModerationTerm) {
		const confirmed = await askConfirm({
			title: $t('admin.moderation.terms.deleteConfirm', { values: { term: term.term } }),
			confirmLabel: $t('common.delete'),
			destructive: true
		});
		if (!confirmed) return;

		deletingId = term.id;
		const result = await deleteModerationTerm(term.id);
		deletingId = null;

		if (result.success) {
			terms = terms.filter((t) => t.id !== term.id);
			toast.success($t('admin.moderation.terms.toast.deleted'));
		} else {
			toast.error($t('admin.moderation.terms.toast.error'));
		}
	}

	async function runTest(event: SubmitEvent) {
		event.preventDefault();
		if (!testText.trim()) return;

		isTesting = true;
		const result = await checkModerationText(testText);
		isTesting = false;
		testHits = result.success ? result.data : null;
		if (!result.success) toast.error($t('admin.moderation.loadError'));
	}

	function highlight(hit: ModerationWordListHit): { before: string; match: string; after: string } {
		const index = hit.snippet.indexOf(hit.matched);
		if (index < 0) return { before: hit.snippet, match: '', after: '' };
		return {
			before: hit.snippet.slice(0, index),
			match: hit.matched,
			after: hit.snippet.slice(index + hit.matched.length)
		};
	}

	function categoryLabel(category: string): string {
		const key = `admin.moderation.category.${category}`;
		const label = $t(key);
		return label === key ? category : label;
	}

	onMount(load);
</script>

<svelte:head>
	<title>{$t('admin.moderation.terms.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<Button variant="ghost" size="sm" href="/admin/moderation" class="mb-4 -ml-2">
		<ArrowLeft class="mr-2 h-4 w-4" aria-hidden="true" />
		{$t('admin.moderation.terms.back')}
	</Button>

	<div class="mb-8 max-w-3xl">
		<h1 class="text-3xl font-bold tracking-tight">{$t('admin.moderation.terms.title')}</h1>
		<p class="mt-1 text-muted-foreground">
			{$t('admin.moderation.terms.description', { values: { count: builtInCount } })}
		</p>
	</div>

	<div class="grid gap-6 lg:grid-cols-2">
		<!-- Add term -->
		<Card.Root>
			<Card.Header>
				<Card.Title class="text-lg">{$t('admin.moderation.terms.addTitle')}</Card.Title>
			</Card.Header>
			<Card.Content>
				<form class="space-y-4" onsubmit={addTerm}>
					<div class="space-y-2">
						<Label for="term">{$t('admin.moderation.terms.termLabel')}</Label>
						<Input
							id="term"
							bind:value={newTerm}
							maxlength={100}
							placeholder={$t('admin.moderation.terms.termPlaceholder')}
							aria-describedby="term-help"
							required
						/>
						<p id="term-help" class="text-xs text-muted-foreground">{$t('admin.moderation.terms.termHelp')}</p>
					</div>
					<fieldset class="space-y-2">
						<legend class="text-sm font-medium">{$t('admin.moderation.terms.kindLabel')}</legend>
						<div class="flex gap-2">
							{#each kinds as kind (kind)}
								<Button
									type="button"
									variant={newKind === kind ? 'default' : 'outline'}
									size="sm"
									aria-pressed={newKind === kind}
									onclick={() => (newKind = kind)}
								>
									{$t(`admin.moderation.terms.${kind}`)}
								</Button>
							{/each}
						</div>
					</fieldset>
					<div class="space-y-2">
						<Label for="note">{$t('admin.moderation.terms.noteLabel')}</Label>
						<Input id="note" bind:value={newNote} maxlength={200} placeholder={$t('admin.moderation.terms.notePlaceholder')} />
					</div>
					<Button type="submit" disabled={isAdding || !newTerm.trim()}>
						{#if isAdding}
							<Loader2 class="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
							{$t('admin.moderation.terms.adding')}
						{:else}
							<Plus class="mr-2 h-4 w-4" aria-hidden="true" />
							{$t('admin.moderation.terms.add')}
						{/if}
					</Button>
				</form>
			</Card.Content>
		</Card.Root>

		<!-- Test text -->
		<Card.Root>
			<Card.Header>
				<Card.Title class="text-lg">{$t('admin.moderation.terms.test.title')}</Card.Title>
				<Card.Description>{$t('admin.moderation.terms.test.description')}</Card.Description>
			</Card.Header>
			<Card.Content>
				<form class="space-y-4" onsubmit={runTest}>
					<Label for="test-text" class="sr-only">{$t('admin.moderation.terms.test.title')}</Label>
					<Textarea
						id="test-text"
						bind:value={testText}
						rows={4}
						maxlength={5000}
						placeholder={$t('admin.moderation.terms.test.placeholder')}
					/>
					<Button type="submit" variant="outline" disabled={isTesting || !testText.trim()}>
						{#if isTesting}
							<Loader2 class="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
							{$t('admin.moderation.terms.test.running')}
						{:else}
							<Search class="mr-2 h-4 w-4" aria-hidden="true" />
							{$t('admin.moderation.terms.test.run')}
						{/if}
					</Button>
				</form>

				<div aria-live="polite" class="mt-4">
					{#if testHits !== null}
						{#if testHits.length === 0}
							<p class="text-sm text-muted-foreground">{$t('admin.moderation.terms.test.noHits')}</p>
						{:else}
							<p class="mb-2 text-sm font-medium">
								{$t('admin.moderation.terms.test.hits', { values: { count: testHits.length } })}
							</p>
							<ul class="space-y-1 text-sm">
								{#each testHits as hit, i (i)}
									{@const parts = highlight(hit)}
									<li class="break-words">
										<Badge variant="outline" class="mr-1 text-xs">{categoryLabel(hit.category)}</Badge>
										<code class="mr-1 text-xs text-muted-foreground">{hit.term}</code>
										<span>{parts.before}<mark class="rounded bg-destructive/20 px-0.5 text-foreground">{parts.match}</mark>{parts.after}</span>
									</li>
								{/each}
							</ul>
						{/if}
					{/if}
				</div>
			</Card.Content>
		</Card.Root>
	</div>

	<!-- Term lists -->
	<div class="mt-6 grid gap-6 lg:grid-cols-2">
		{#each kinds as kind (kind)}
			<Card.Root>
				<Card.Header>
					<Card.Title class="flex items-center gap-2 text-lg">
						{$t(`admin.moderation.terms.${kind}`)}
						<Badge variant="secondary">{termsByKind[kind].length}</Badge>
					</Card.Title>
				</Card.Header>
				<Card.Content>
					{#if isLoading}
						<div class="space-y-2">
							<Skeleton class="h-8 w-full" />
							<Skeleton class="h-8 w-full" />
						</div>
					{:else if loadFailed}
						<div class="flex flex-col items-start gap-3">
							<p class="text-sm text-muted-foreground">{$t('admin.moderation.loadError')}</p>
							<Button variant="outline" size="sm" onclick={load}>
								<RefreshCw class="mr-2 h-4 w-4" aria-hidden="true" />
								{$t('common.tryAgain')}
							</Button>
						</div>
					{:else if termsByKind[kind].length === 0}
						<p class="text-sm text-muted-foreground">{$t('admin.moderation.terms.empty')}</p>
					{:else}
						<ul class="divide-y">
							{#each termsByKind[kind] as term (term.id)}
								<li class="flex items-center justify-between gap-3 py-2">
									<div class="min-w-0">
										<p class="font-medium break-words">{term.term}</p>
										{#if term.note}
											<p class="text-xs text-muted-foreground break-words">{term.note}</p>
										{/if}
									</div>
									<Button
										variant="ghost"
										size="sm"
										class="text-destructive hover:text-destructive"
										onclick={() => removeTerm(term)}
										disabled={deletingId === term.id}
										aria-label={`${$t('admin.moderation.terms.delete')}: ${term.term}`}
									>
										{#if deletingId === term.id}
											<Loader2 class="h-4 w-4 animate-spin" aria-hidden="true" />
										{:else}
											<Trash2 class="h-4 w-4" aria-hidden="true" />
										{/if}
									</Button>
								</li>
							{/each}
						</ul>
					{/if}
				</Card.Content>
			</Card.Root>
		{/each}
	</div>
</div>
