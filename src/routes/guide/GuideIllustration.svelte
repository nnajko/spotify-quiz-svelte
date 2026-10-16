<script lang="ts" module>
	export type GuideIllustrationKind =
		| 'create'
		| 'trivia'
		| 'generation'
		| 'solo'
		| 'daily'
		| 'host'
		| 'ready'
		| 'tvChoice'
		| 'phone'
		| 'standings'
		| 'remote'
		| 'leaderboard';
</script>

<script lang="ts">
	// Static, non-interactive mock-ups of real screens, drawn with the theme tokens so they
	// follow light/dark mode and never go stale like screenshots. Purely illustrative: the
	// figure gets an accessible label and the mock itself is hidden from assistive tech.
	import { t } from '$lib/i18n';
	import { MC_OPTIONS } from '$lib/components/mc/options';
	import {
		Play,
		Pause,
		SkipBack,
		SkipForward,
		Eye,
		Plus,
		Check,
		Loader2,
		Trophy,
		Users,
		Link,
		Maximize,
		EyeOff,
		Music,
		Lightbulb,
		ArrowUp,
		ArrowDown,
		Lock
	} from '@lucide/svelte';


	let { kind }: { kind: GuideIllustrationKind } = $props();

	const scoreboard = [
		{ name: 'Anna', team: 'Röda', points: 45 },
		{ name: 'Bertil', team: 'Blå', points: 38 },
		{ name: 'Cecilia', team: 'Röda', points: 31 },
		{ name: 'David', team: 'Blå', points: 24 }
	];

	const choices = ['Dancing On My Own', 'Jag kommer', 'Dancing Queen', 'Levels'];

	const standings = [
		{ name: 'Anna', change: 1, gained: 19, points: 142 },
		{ name: 'Erik', change: -1, gained: 0, points: 128 },
		{ name: 'Sara', change: 2, gained: 15, points: 121 }
	];
</script>

{#snippet phoneFrame(children: import('svelte').Snippet)}
	<div class="mx-auto w-56 rounded-[2rem] border-4 border-foreground/80 bg-background p-3 shadow-xl">
		<div class="mx-auto mb-3 h-1.5 w-16 rounded-full bg-foreground/20"></div>
		{@render children()}
	</div>
{/snippet}

{#snippet tvFrame(children: import('svelte').Snippet)}
	<div class="mx-auto max-w-2xl rounded-lg border-4 border-foreground/80 bg-background p-4 shadow-xl sm:p-6">
		{@render children()}
	</div>
{/snippet}

<figure class="not-prose my-6" aria-label={$t(`guide.illustrations.${kind}`)}>
	<div class="overflow-hidden rounded-xl border bg-muted/40 p-4 sm:p-6" aria-hidden="true" inert>
		{#if kind === 'create'}
			<div class="mx-auto max-w-md space-y-3 rounded-lg border bg-card p-4 shadow-sm">
				<div class="grid grid-cols-2 gap-1 rounded-md border p-1 text-center text-xs">
					<span class="rounded bg-primary/10 py-1 font-medium text-primary">{$t('guide.mock.musicQuiz')}</span>
					<span class="py-1 text-muted-foreground">{$t('guide.mock.trivia')}</span>
				</div>
				<p class="text-sm font-semibold">{$t('guide.mock.playlistLabel')}</p>
				<div class="flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm text-muted-foreground">
					<Link class="h-4 w-4 shrink-0" />
					<span class="truncate">https://open.spotify.com/playlist/4uLU6hMCjMI75M1A2tKUQC</span>
				</div>
				<div class="rounded-md bg-primary px-3 py-2 text-center text-sm font-medium text-primary-foreground">
					{$t('guide.mock.createQuiz')}
				</div>
				<p class="flex items-center justify-between rounded-md border px-3 py-2 text-xs text-muted-foreground">
					<span class="font-medium text-foreground">{$t('guide.mock.customize')}</span>
					<span>{$t('guide.mock.customizeSummary')}</span>
				</p>
				<p class="flex items-center gap-1.5 text-xs text-muted-foreground"><Plus class="h-3.5 w-3.5" />{$t('guide.mock.addPlaylist')}</p>
			</div>
		{:else if kind === 'trivia'}
			<div class="mx-auto max-w-md space-y-3 rounded-lg border bg-card p-4 shadow-sm">
				<div class="grid grid-cols-2 gap-1 rounded-md border p-1 text-center text-xs">
					<span class="py-1 text-muted-foreground">{$t('guide.mock.musicQuiz')}</span>
					<span class="rounded bg-primary/10 py-1 font-medium text-primary">{$t('guide.mock.trivia')}</span>
				</div>
				<p class="text-sm font-semibold">{$t('guide.mock.topicLabel')}</p>
				<div class="rounded-md border bg-background px-3 py-2 text-sm">80-talet</div>
				<div class="flex flex-wrap gap-1.5 text-xs">
					{#each ['Sverige', 'Harry Potter', 'Sport', 'Film'] as topic (topic)}
						<span class="rounded-full border px-2 py-0.5 text-muted-foreground">{topic}</span>
					{/each}
				</div>
				<div class="flex items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">
					<Lightbulb class="h-4 w-4" />{$t('guide.mock.createTrivia')}
				</div>
			</div>
		{:else if kind === 'generation'}
			<div class="mx-auto max-w-md space-y-3">
				<div class="rounded-lg border bg-card p-4 shadow-sm">
					<p class="mb-3 text-sm font-semibold">Svenska hits</p>
					<ol class="space-y-2 text-sm">
						<li class="flex items-center gap-2 text-muted-foreground"><Check class="h-4 w-4 text-primary" />{$t('guide.mock.step1')}</li>
						<li class="flex items-center gap-2 font-medium"><Loader2 class="h-4 w-4 text-primary" />{$t('guide.mock.step2')}</li>
						<li class="flex items-center gap-2 text-muted-foreground"><span class="h-4 w-4 rounded-full border"></span>{$t('guide.mock.step3')}</li>
					</ol>
					<div class="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div class="h-full w-2/3 rounded-full bg-primary"></div></div>
				</div>
				<div class="ml-auto flex max-w-xs items-center gap-3 rounded-lg border bg-card p-3 text-sm shadow-lg">
					<Check class="h-5 w-5 shrink-0 text-primary" />
					<div class="flex-1"><p class="font-medium">{$t('guide.mock.readyToast')}</p></div>
					<span class="rounded bg-primary px-2 py-1 text-xs font-medium text-primary-foreground">{$t('guide.mock.play')}</span>
				</div>
			</div>
		{:else if kind === 'solo'}
			<div class="mx-auto max-w-md space-y-3 rounded-lg border bg-card p-4 shadow-sm">
				<div class="flex items-center justify-between gap-2">
					<span class="rounded-full border px-2 py-0.5 text-xs">{$t('guide.mock.round', { values: { n: 1 } })}</span>
					<span class="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm"><Play class="h-4 w-4" />{$t('guide.mock.playSong')}</span>
				</div>
				<div>
					<p class="mb-1 text-sm font-semibold">{$t('guide.mock.artistQuestion')}</p>
					<div class="rounded-md border bg-background px-3 py-2 text-sm">Robyn</div>
				</div>
				<div>
					<p class="mb-1 text-sm font-semibold">{$t('guide.mock.songQuestion')}</p>
					<div class="rounded-md border bg-background px-3 py-2 text-sm text-muted-foreground">…</div>
				</div>
				<div>
					<p class="mb-1 text-sm font-semibold">{$t('guide.mock.yearQuestion')}</p>
					<div class="flex items-center gap-3">
						<div class="relative h-1.5 flex-1 rounded-full bg-muted"><span class="absolute top-1/2 left-3/4 h-4 w-4 -translate-y-1/2 rounded-full bg-primary"></span></div>
						<span class="font-semibold tabular-nums">2010</span>
					</div>
				</div>
				<div class="grid grid-cols-2 gap-2 text-center text-sm">
					<span class="rounded-md border px-3 py-2">{$t('guide.mock.skip')}</span>
					<span class="rounded-md bg-primary px-3 py-2 font-medium text-primary-foreground">{$t('guide.mock.submit')}</span>
				</div>
			</div>
		{:else if kind === 'daily'}
			<div class="mx-auto max-w-sm space-y-3 rounded-lg border bg-card p-4 text-center shadow-sm">
				<p class="text-sm font-semibold">{$t('guide.mock.dailyTitle', { values: { n: 142 } })}</p>
				<div class="flex justify-center gap-1.5">
					{#each [true, true, false, true, true] as correct, i (i)}
						<span class="h-8 w-8 rounded-md {correct ? 'bg-primary' : 'bg-destructive'}"></span>
					{/each}
				</div>
				<p class="text-sm text-muted-foreground">{$t('guide.mock.dailyResult')}</p>
				<div class="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">{$t('guide.mock.share')}</div>
			</div>
		{:else if kind === 'host'}
			{#snippet hostContent()}
				<div class="mb-4 flex items-center justify-between text-xs text-muted-foreground">
					<span>{$t('guide.mock.questionOf', { values: { n: 3, total: 15 } })}</span>
					<span class="flex items-center gap-2"><Maximize class="h-3.5 w-3.5" />F · ␣ · R · →</span>
				</div>
				<div class="grid gap-4 sm:grid-cols-[1fr_9rem]">
					<div class="space-y-3">
						<p class="text-xl font-bold sm:text-2xl">{$t('guide.mock.hostQuestion')}</p>
						<div class="flex items-center gap-3">
							<span class="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground"><Pause class="h-5 w-5" /></span>
							<div class="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><div class="h-full w-2/5 bg-primary"></div></div>
						</div>
						<p class="text-2xl font-extrabold text-primary sm:text-3xl">Dancing On My Own</p>
					</div>
					<div class="rounded-md border p-2 text-center">
						<p class="text-xs text-muted-foreground">{$t('guide.mock.joinAt')}</p>
						<div class="mx-auto my-2 grid h-16 w-16 grid-cols-4 gap-0.5 rounded bg-foreground p-1">
							{#each Array(16) as _, i (i)}
								<span class={i % 3 === 0 || i % 5 === 1 ? 'bg-background' : 'bg-foreground'}></span>
							{/each}
						</div>
						<p class="font-mono text-lg font-bold tracking-widest">98DJM9</p>
						<p class="flex items-center justify-center gap-1 text-xs text-muted-foreground"><Users class="h-3 w-3" />12</p>
					</div>
				</div>
			{/snippet}
			{@render tvFrame(hostContent)}
		{:else if kind === 'ready'}
			{#snippet readyContent()}
				<div class="space-y-4 text-center">
					<span class="inline-block rounded-full border px-3 py-0.5 text-xs font-medium">{$t('guide.mock.partyMode')}</span>
					<p class="text-2xl font-extrabold sm:text-3xl">Svenska sommarhits</p>
					<p class="flex items-center justify-center gap-1.5 text-sm text-muted-foreground"><Users class="h-4 w-4" />{$t('guide.mock.playersReady', { values: { n: 9 } })}</p>
					<ul class="mx-auto max-w-sm space-y-1 text-sm text-muted-foreground">
						<li>{$t('guide.mock.readyRule1')}</li>
						<li>{$t('guide.mock.readyRule2')}</li>
						<li>{$t('guide.mock.readyRule3')}</li>
					</ul>
					<div class="mx-auto flex w-fit items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground">
						<Play class="h-4 w-4" />{$t('guide.mock.startFirst')}
					</div>
					<p class="text-4xl font-extrabold text-primary tabular-nums">3 · 2 · 1</p>
				</div>
			{/snippet}
			{@render tvFrame(readyContent)}
		{:else if kind === 'tvChoice'}
			{#snippet choiceContent()}
				<div class="mb-3 flex items-center justify-between text-xs text-muted-foreground">
					<span>{$t('guide.mock.questionOf', { values: { n: 5, total: 15 } })}</span>
					<span class="font-semibold tabular-nums text-foreground">14</span>
				</div>
				<div class="mb-4 flex items-center gap-3">
					<span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"><Pause class="h-5 w-5" /></span>
					<p class="text-2xl font-extrabold sm:text-3xl">{$t('guide.mock.whichSong')}</p>
				</div>
				<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
					{#each choices as choice, i (choice)}
						{@const meta = MC_OPTIONS[i]}
						{@const Shape = meta.shape}
						<div class="flex items-center gap-2 rounded-lg px-3 py-2.5 font-semibold text-white {meta.bg}">
							<Shape class="h-4 w-4 shrink-0 fill-current" />
							<span class="truncate">{choice}</span>
						</div>
					{/each}
				</div>
			{/snippet}
			{@render tvFrame(choiceContent)}
		{:else if kind === 'phone'}
			{#snippet phoneContent()}
				<div class="space-y-2 text-sm">
					<div class="flex items-center justify-between text-xs text-muted-foreground">
						<span>Anna · Röda</span>
						<span class="font-semibold text-primary">{$t('guide.mock.points', { values: { n: 45 } })}</span>
					</div>
					<p class="font-semibold">{$t('guide.mock.whichSong')}</p>
					<div class="h-1 overflow-hidden rounded-full bg-muted"><div class="h-full w-3/5 bg-primary"></div></div>
					{#each choices as choice, i (choice)}
						{@const meta = MC_OPTIONS[i]}
						{@const Shape = meta.shape}
						<div class="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-white {meta.bg}">
							<Shape class="h-3.5 w-3.5 shrink-0 fill-current" />
							<span class="truncate">{choice}</span>
						</div>
					{/each}
					<p class="flex items-center justify-center gap-1 text-center text-xs text-muted-foreground"><Lock class="h-3 w-3" />{$t('guide.mock.lockHint')}</p>
				</div>
			{/snippet}
			{@render phoneFrame(phoneContent)}
		{:else if kind === 'standings'}
			<div class="mx-auto max-w-md rounded-lg border bg-card p-4 shadow-sm">
				<p class="mb-3 text-center text-lg font-bold">{$t('guide.mock.standings')}</p>
				<ol class="space-y-1.5 text-sm">
					{#each standings as row, i (row.name)}
						<li class="flex items-center gap-3 rounded-md border px-3 py-2 {i === 0 ? 'border-primary bg-primary/10 font-semibold' : ''}">
							<span class="w-4 text-muted-foreground">{i + 1}</span>
							<span class="flex-1">{row.name}</span>
							{#if row.change > 0}
								<span class="flex items-center text-xs text-primary"><ArrowUp class="h-3 w-3" />{row.change}</span>
							{:else if row.change < 0}
								<span class="flex items-center text-xs text-destructive"><ArrowDown class="h-3 w-3" />{-row.change}</span>
							{/if}
							{#if row.gained > 0}<span class="text-xs text-primary">+{row.gained}</span>{/if}
							<span class="w-10 text-right font-semibold tabular-nums">{row.points}</span>
						</li>
					{/each}
				</ol>
			</div>
		{:else if kind === 'remote'}
			{#snippet remoteContent()}
				<div class="space-y-2 text-sm">
					<p class="text-center text-xs text-muted-foreground">{$t('guide.mock.questionOf', { values: { n: 3, total: 15 } })}</p>
					<div class="relative overflow-hidden rounded-md border p-2">
						<p class="text-xs text-muted-foreground">{$t('guide.mock.hostOnly')}</p>
						<p class="font-semibold blur-sm">Robyn – Dancing On My Own</p>
						<span class="absolute inset-0 flex items-center justify-center gap-1 text-xs font-medium"><EyeOff class="h-3.5 w-3.5" />{$t('guide.mock.tapToShow')}</span>
					</div>
					<div class="flex h-12 items-center justify-center rounded-md bg-primary text-primary-foreground"><Play class="h-6 w-6" /></div>
					<div class="flex h-10 items-center justify-center gap-1 rounded-md border font-medium"><Eye class="h-4 w-4" />{$t('guide.mock.reveal')}</div>
					<div class="grid grid-cols-2 gap-2">
						<span class="flex h-10 items-center justify-center rounded-md border"><SkipBack class="h-4 w-4" /></span>
						<span class="flex h-10 items-center justify-center rounded-md border"><SkipForward class="h-4 w-4" /></span>
					</div>
				</div>
			{/snippet}
			{@render phoneFrame(remoteContent)}
		{:else if kind === 'leaderboard'}
			<div class="mx-auto max-w-sm rounded-lg border bg-card p-4 shadow-sm">
				<p class="mb-3 flex items-center gap-2 text-sm font-semibold"><Trophy class="h-4 w-4 text-primary" />{$t('guide.mock.leaderboard')}</p>
				<ol class="space-y-1.5 text-sm">
					{#each scoreboard as row, i (row.name)}
						<li class="flex items-center gap-3 rounded-md px-2 py-1 {i === 0 ? 'bg-primary/10 font-semibold' : ''}">
							<span class="w-4 text-muted-foreground">{i + 1}</span>
							<span class="flex-1">{row.name}</span>
							<span class="text-xs text-muted-foreground">{row.team}</span>
							<span class="tabular-nums">{row.points}</span>
						</li>
					{/each}
				</ol>
				<p class="mt-3 flex items-center gap-1 text-xs text-muted-foreground"><Music class="h-3 w-3" />Svenska hits</p>
			</div>
		{/if}
	</div>
	<figcaption class="mt-2 text-center text-xs text-muted-foreground">{$t(`guide.illustrations.${kind}`)}</figcaption>
</figure>
