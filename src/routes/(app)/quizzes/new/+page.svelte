<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { t } from '$lib/i18n';
	import { trackQuizCreate } from '$lib/analytics';
	import { generateQuiz } from '$lib/api/quizzes';
	import { credits } from '$lib/stores/credits.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import * as Alert from '$lib/components/ui/alert';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Badge } from '$lib/components/ui/badge';
	import { toast } from 'svelte-sonner';
	import { translateError } from '$lib/utils/translate-error';
	import {
		Sparkles,
		ListMusic,
		Loader2,
		Coins,
		AlertTriangle,
		Clock
	} from '@lucide/svelte';

	let playlistUrl = $state('');
	let isGenerating = $state(false);
	let step = $state<'select' | 'generate'>('select');
	let generationProgress = $state('');

	const PLAYLIST_PATTERN = /(?:https?:\/\/(?:open|play)\.spotify\.com\/(?:intl-[a-z]+\/)?playlist\/|spotify:playlist:)?([a-zA-Z0-9]{22})/i;
	const isValidUrl = $derived(PLAYLIST_PATTERN.test(playlistUrl.trim()));
	const canGenerate = $derived(isValidUrl && credits.canGenerate);
	const isRateLimited = $derived(!credits.canGenerate && credits.hasCredits);

	onMount(() => {
		credits.fetch();
	});

	async function startGeneration() {
		if (!isValidUrl) {
			toast.error($t('quizCreate.generate.invalidUrl'));
			return;
		}

		await credits.fetch();
		if (!credits.canGenerate) {
			if (!credits.hasCredits) {
				toast.error($t('quizCreate.credits.noCredits'), {
					description: $t('quizCreate.credits.noCreditsDescription')
				});
			} else {
				toast.error($t('quizCreate.credits.rateLimit'), {
					description: $t('quizCreate.credits.rateLimitDescription', { values: { minutes: credits.minutesUntilNextGeneration } })
				});
			}
			return;
		}

		step = 'generate';
		isGenerating = true;
		generationProgress = $t('quizCreate.progress.generating');

		try {
			const generateResult = await generateQuiz({ playlistUrl: playlistUrl.trim() });

			if (generateResult.success) {
				trackQuizCreate(0);
				toast.success($t('quizCreate.toast.started'), {
					description: $t('quizCreate.toast.startedDescription')
				});
				credits.fetch();
				goto('/quizzes');
				return;
			} else {
				credits.fetch();
				toast.error($t('quizCreate.toast.generateError'), {
					description: translateError(generateResult.error)
				});
				step = 'select';
			}
		} catch {
			toast.error($t('quizCreate.toast.error'));
			step = 'select';
		}

		isGenerating = false;
	}
</script>

<svelte:head>
	<title>{$t('quizCreate.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<div class="mb-8">
		<h1 class="text-3xl font-bold tracking-tight">{$t('quizCreate.title')}</h1>
		<p class="text-muted-foreground">{$t('quizCreate.description')}</p>
	</div>

	{#if step === 'select'}
		<Card.Root class="max-w-2xl">
			<Card.Header>
				<Card.Title>{$t('quizCreate.playlistInput.title')}</Card.Title>
				<Card.Description>{$t('quizCreate.playlistInput.description')}</Card.Description>
			</Card.Header>
			<Card.Content class="space-y-4">
				<div class="flex h-20 w-20 items-center justify-center rounded-full bg-green-500/20">
					<ListMusic class="h-10 w-10 text-green-500" />
				</div>

				<div class="space-y-2">
					<Label for="playlist-url">{$t('quizCreate.playlistInput.label')}</Label>
					<Input
						id="playlist-url"
						type="url"
						placeholder={$t('quizCreate.playlistInput.placeholder')}
						bind:value={playlistUrl}
						autofocus
					/>
					<p class="text-xs text-muted-foreground">
						{$t('quizCreate.playlistInput.hint')}
					</p>
				</div>

				<div class="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-4 py-3">
					<div class="flex items-center gap-2">
						<Coins class="h-4 w-4 shrink-0 text-amber-500" />
						<span class="text-sm">{$t('quizCreate.credits.required')}</span>
					</div>
					<Badge variant={credits.hasCredits ? 'default' : 'destructive'}>
						{$t('quizCreate.credits.available', { values: { count: credits.available } })}
					</Badge>
				</div>

				{#if !credits.hasCredits}
					<Alert.Root variant="destructive">
						<AlertTriangle class="h-4 w-4" />
						<Alert.Title>{$t('quizCreate.credits.noCredits')}</Alert.Title>
						<Alert.Description>{$t('quizCreate.credits.noCreditsDescription')}</Alert.Description>
					</Alert.Root>
				{:else if isRateLimited}
					<Alert.Root>
						<Clock class="h-4 w-4" />
						<Alert.Title>{$t('quizCreate.credits.rateLimit')}</Alert.Title>
						<Alert.Description>
							{$t('quizCreate.credits.rateLimitDescription', { values: { minutes: credits.minutesUntilNextGeneration } })}
						</Alert.Description>
					</Alert.Root>
				{/if}
			</Card.Content>
			<Card.Footer class="justify-end">
				<Button onclick={startGeneration} disabled={!canGenerate}>
					<Sparkles class="mr-2 h-4 w-4" />
					{$t('quizCreate.generate.buttonSimple')}
				</Button>
			</Card.Footer>
		</Card.Root>
	{:else}
		<Card.Root class="mx-auto max-w-lg">
			<Card.Content class="flex flex-col items-center py-12">
				<div class="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary/20">
					{#if isGenerating}
						<Loader2 class="h-10 w-10 animate-spin text-primary" />
					{:else}
						<Sparkles class="h-10 w-10 text-primary" />
					{/if}
				</div>
				<h2 class="mb-2 text-xl font-semibold">
					{isGenerating ? $t('quizCreate.generate.loadingTitle') : $t('quizCreate.generate.doneTitle')}
				</h2>
				<p class="max-w-sm text-center text-muted-foreground">{generationProgress}</p>
				{#if !isGenerating}
					<Button class="mt-6" href="/quizzes">{$t('quizCreate.generate.goToQuizzes')}</Button>
				{/if}
			</Card.Content>
		</Card.Root>
	{/if}
</div>
