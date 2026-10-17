<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { t } from '$lib/i18n';
	import { trackFunnel } from '$lib/analytics';
	import { getRandomPublicQuiz } from '$lib/api/quizzes';
	import { getPartyDecades } from '$lib/api/party';
	import { translateError } from '$lib/utils/translate-error';
	import {
		currentStep,
		playPath,
		quizTarget,
		readLastChoice,
		rememberChoice,
		type PlayChoice
	} from '$lib/utils/play-wizard';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import ChoiceCard from '$lib/components/play/ChoiceCard.svelte';
	import PlayQuizPicker from '$lib/components/play/PlayQuizPicker.svelte';
	import MyQuizzesPick from '$lib/components/play/MyQuizzesPick.svelte';
	import DecadeChips from '$lib/components/party/DecadeChips.svelte';
	import { SEO } from '$lib/components/seo';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import type { PartyDecades, PublicQuizSummary } from '$lib/types/api';
	import {
		ArrowLeft,
		CalendarDays,
		Dices,
		History,
		Lightbulb,
		Loader2,
		Monitor,
		Music,
		PartyPopper,
		Smartphone,
		User,
		Users,
		Zap
	} from '@lucide/svelte';

	let { data } = $props();

	const choice = $derived<PlayChoice>(data.choice);
	const step = $derived(currentStep(choice));
	/** Solo skips the "how" question. */
	const steps = $derived(choice.who === 'group' ? (['who', 'how', 'type', 'source'] as const) : (['who', 'type', 'source'] as const));
	const stepNumber = $derived((steps as readonly string[]).indexOf(step) + 1);
	const isSolo = $derived(choice.who === 'solo');
	const kind = $derived(choice.type === 'trivia' ? 'Trivia' : 'Music');

	/** The previous step's URL (back button). */
	const backHref = $derived.by(() => {
		if (step === 'source') return playPath({ who: choice.who, how: choice.how });
		if (step === 'type') return playPath({ who: choice.who === 'group' ? 'group' : null, how: null });
		return playPath({});
	});

	/** Party: everyone answers on phones (or alone in the browser); it isn't made for paper. */
	const showParty = $derived(choice.type === 'music' && (isSolo || choice.how === 'phones'));

	let lastChoice = $state<PlayChoice | null>(null);
	let decades = $state<PartyDecades | null>(null);
	let partyDecade = $state<number | null>(null);
	let randomLoading = $state(false);
	let randomError = $state<string | null>(null);

	onMount(() => {
		lastChoice = readLastChoice();
	});

	// Each step reached is a funnel step; the final step is remembered for "Fortsätt där du var"
	$effect(() => {
		trackFunnel('play_wizard', {
			step,
			who: choice.who ?? 'none',
			how: choice.how ?? 'none',
			type: choice.type ?? 'none'
		});
		if (step === 'source') rememberChoice(choice);
		randomError = null;
	});

	// The party decades are only needed on the music source step
	$effect(() => {
		if (showParty && !decades) {
			void getPartyDecades().then((result) => {
				if (result.success) decades = result.data;
			});
		}
	});

	function summary(c: PlayChoice): string {
		const parts = [$t(`playWizard.who.${c.who}.title`)];
		if (c.how) parts.push($t(`playWizard.how.${c.how}.title`));
		if (c.type) parts.push($t(`playWizard.type.${c.type}.title`));
		return parts.join(' · ');
	}

	function pick(source: string, extra: Record<string, string> = {}) {
		trackFunnel('play_pick', { source, who: choice.who ?? 'none', how: choice.how ?? 'none', type: choice.type ?? 'none', ...extra });
	}

	async function playRandom() {
		randomLoading = true;
		randomError = null;
		const result = await getRandomPublicQuiz(kind);
		randomLoading = false;
		if (!result.success) {
			randomError = result.error.code === 'Quiz.NotFound' ? $t('playWizard.source.random.none') : translateError(result.error);
			return;
		}
		pick('random');
		void goto(quizTarget(choice, result.data.quizId));
	}

	function startParty() {
		pick('party', { decade: partyDecade ? String(partyDecade) : 'all' });
		const query = new URLSearchParams({ start: '1' });
		if (partyDecade) query.set('decade', String(partyDecade));
		if (isSolo) query.set('solo', '1');
		void goto(`/party?${query}`);
	}

	const quizHref = (quiz: PublicQuizSummary) => quizTarget(choice, quiz.id);
</script>

<SEO title={$t('playWizard.seo.title')} description={$t('playWizard.seo.description')} url="/spela" />

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main id="main-content" class="container max-w-3xl flex-1 py-8 md:py-12">
		<!-- Back + step indicator -->
		<div class="mb-6 flex min-h-9 items-center justify-between gap-4">
			{#if step !== 'who'}
				<Button href={backHref} variant="ghost" size="sm" class="-ml-2 gap-1.5">
					<ArrowLeft class="size-4" aria-hidden="true" />
					{$t('playWizard.back')}
				</Button>
			{:else}
				<span></span>
			{/if}
			{#if choice.who}
				<div class="flex items-center gap-3">
					<span class="text-sm text-muted-foreground">
						{$t('playWizard.stepOf', { values: { current: stepNumber, total: steps.length } })}
					</span>
					<ol class="flex gap-1.5" aria-hidden="true">
						{#each steps as s, i (s)}
							<li class="h-1.5 w-6 rounded-full {i < stepNumber ? 'bg-primary' : 'bg-muted'}"></li>
						{/each}
					</ol>
				</div>
			{/if}
		</div>

		{#if step === 'who'}
			<h1 class="mb-2 text-3xl font-extrabold tracking-tight md:text-4xl">{$t('playWizard.who.title')}</h1>
			<p class="mb-8 text-lg text-muted-foreground">{$t('playWizard.who.subtitle')}</p>

			{#if lastChoice}
				<a
					href={playPath(lastChoice)}
					class="mb-6 flex items-center gap-3 rounded-xl border border-dashed px-4 py-3 text-sm transition-colors hover:border-primary hover:bg-primary/5"
				>
					<History class="size-5 shrink-0 text-primary" aria-hidden="true" />
					<span class="min-w-0">
						<span class="font-medium">{$t('playWizard.continue')}</span>
						<span class="text-muted-foreground"> {summary(lastChoice)}</span>
					</span>
				</a>
			{/if}

			<div class="grid gap-4 md:grid-cols-2">
				<ChoiceCard
					href={playPath({ who: 'solo' })}
					icon={User}
					title={$t('playWizard.who.solo.title')}
					description={$t('playWizard.who.solo.description')}
				/>
				<ChoiceCard
					href={playPath({ who: 'group' })}
					icon={Users}
					title={$t('playWizard.who.group.title')}
					description={$t('playWizard.who.group.description')}
				/>
			</div>
		{:else if step === 'how'}
			<h1 class="mb-2 text-3xl font-extrabold tracking-tight md:text-4xl">{$t('playWizard.how.title')}</h1>
			<p class="mb-8 text-lg text-muted-foreground">{$t('playWizard.how.subtitle')}</p>
			<div class="grid gap-4 md:grid-cols-2">
				<ChoiceCard
					href={playPath({ who: 'group', how: 'phones' })}
					icon={Smartphone}
					title={$t('playWizard.how.phones.title')}
					description={$t('playWizard.how.phones.description')}
					badge={$t('playWizard.how.phones.badge')}
					note={$t('playWizard.how.phones.note')}
					highlight
				/>
				<ChoiceCard
					href={playPath({ who: 'group', how: 'paper' })}
					icon={Monitor}
					title={$t('playWizard.how.paper.title')}
					description={$t('playWizard.how.paper.description')}
				/>
			</div>
		{:else if step === 'type'}
			<h1 class="mb-2 text-3xl font-extrabold tracking-tight md:text-4xl">
				{isSolo ? $t('playWizard.type.titleSolo') : $t('playWizard.type.title')}
			</h1>
			<p class="mb-8 text-lg text-muted-foreground">{summary(choice)}</p>
			<div class="grid gap-4 md:grid-cols-2">
				<ChoiceCard
					href={playPath({ ...choice, type: 'music' })}
					icon={Music}
					title={$t('playWizard.type.music.title')}
					description={$t('playWizard.type.music.description')}
				/>
				<ChoiceCard
					href={playPath({ ...choice, type: 'trivia' })}
					icon={Lightbulb}
					title={$t('playWizard.type.trivia.title')}
					description={$t('playWizard.type.trivia.description')}
				/>
			</div>
			<p class="mt-6 text-center text-sm text-muted-foreground">
				{$t('playWizard.create.step3')}
				<a
					href="/skapa"
					onclick={() => trackFunnel('play_create_cta', { source: 'step3', who: choice.who ?? 'none' })}
					class="inline-flex min-h-10 items-center font-medium text-primary underline-offset-4 hover:underline"
				>
					{$t('playWizard.create.step3Link')} →
				</a>
			</p>
		{:else}
			<h1 class="mb-2 text-3xl font-extrabold tracking-tight md:text-4xl">
				{choice.type === 'trivia' ? $t('playWizard.source.titleTrivia') : $t('playWizard.source.titleMusic')}
			</h1>
			<p class="mb-8 text-lg text-muted-foreground">{summary(choice)}</p>

			<!-- Quick ways in: random, party (music) and, for solo, today's quiz and quick play -->
			<div class="mb-10 grid gap-4 md:grid-cols-2">
				<button
					type="button"
					onclick={playRandom}
					disabled={randomLoading}
					class="group flex items-start gap-4 rounded-2xl border-2 bg-card p-4 text-left transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-70"
				>
					<span class="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary" aria-hidden="true">
						{#if randomLoading}<Loader2 class="size-5 animate-spin" />{:else}<Dices class="size-5" />{/if}
					</span>
					<span class="min-w-0 flex-1">
						<span class="block text-base font-bold">{$t('playWizard.source.random.title')}</span>
						<span class="mt-1 block text-sm text-muted-foreground">{$t('playWizard.source.random.description')}</span>
						{#if randomError}
							<span class="mt-2 block text-sm text-destructive" role="alert">{randomError}</span>
						{/if}
					</span>
				</button>

				{#if showParty}
					<div class="flex flex-col gap-3 rounded-2xl border-2 border-primary/60 bg-card p-4 md:row-span-2">
						<div class="flex items-start gap-4">
							<span class="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary" aria-hidden="true">
								<PartyPopper class="size-5" />
							</span>
							<div class="min-w-0">
								<p class="flex flex-wrap items-center gap-2 text-base font-bold">
									{$t('playWizard.source.party.title')}
									<Badge class="text-xs">{$t('playWizard.source.party.badge')}</Badge>
								</p>
								<p class="mt-1 text-sm text-muted-foreground">
									{isSolo ? $t('playWizard.source.party.descriptionSolo') : $t('playWizard.source.party.description')}
								</p>
							</div>
						</div>
						<DecadeChips
							{decades}
							value={partyDecade}
							onchange={(d) => (partyDecade = d)}
							label={$t('party.library.decadeLabel')}
						/>
						<Button onclick={startParty} class="w-full gap-2">
							<PartyPopper class="size-4" aria-hidden="true" />
							{$t('playWizard.source.party.button')}
						</Button>
						<p class="text-xs text-muted-foreground">{$t('playWizard.source.party.note')}</p>
					</div>
				{/if}

				{#if isSolo && choice.type === 'music'}
					<ChoiceCard
						href="/daily"
						icon={CalendarDays}
						title={$t('playWizard.source.daily.title')}
						description={$t('playWizard.source.daily.description')}
						compact
						onclick={() => pick('daily')}
					/>
					<ChoiceCard
						href="/quick-play"
						icon={Zap}
						title={$t('playWizard.source.quick.title')}
						description={$t('playWizard.source.quick.description')}
						compact
						onclick={() => pick('quick')}
					/>
				{/if}
			</div>

			{#key kind}
				<MyQuizzesPick {kind} hrefFor={(id) => quizTarget(choice, id)} onpick={() => pick('mine')} />
			{/key}

			<section aria-labelledby="picker-title">
				<h2 id="picker-title" class="mb-4 text-xl font-bold tracking-tight">{$t('playWizard.source.listTitle')}</h2>
				<PlayQuizPicker {kind} hrefFor={quizHref} onpick={() => pick('list')} group={choice.who === 'group'} />
			</section>
		{/if}
	</main>

	<Footer />
</div>
