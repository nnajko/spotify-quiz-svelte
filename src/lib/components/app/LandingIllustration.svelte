<script lang="ts">
	// Decorative mock-ups for the landing page, drawn with theme tokens so they follow light/dark
	// mode. The figure gets an accessible label; the mock itself is hidden from assistive tech.
	import { t } from '$lib/i18n';
	import { Crown, ArrowUp, ArrowDown, Music, Users } from '@lucide/svelte';

	type Kind = 'hero' | 'paste' | 'join' | 'win';

	let { kind, class: className = '' }: { kind: Kind; class?: string } = $props();

	// The four answer colours used for multiple choice, from theme tokens
	const optionColors = ['bg-primary', 'bg-info', 'bg-warning', 'bg-destructive'];
	const options = ['Dancing Queen', 'Waterloo', 'Mamma Mia', 'Take a Chance on Me'];
	const correct = 1;
	const standings = [
		{ name: 'Anna', points: 142, change: 1 },
		{ name: 'Erik', points: 128, change: -1 },
		{ name: 'Sara', points: 121, change: 2 }
	];
</script>

<figure class={className} aria-label={$t(`home.illustration.${kind}`)}>
	<div aria-hidden="true">
		{#if kind === 'hero'}
			<!-- TV with a multiple-choice question, a phone with the four buttons in front -->
			<div class="relative mx-auto max-w-lg pb-10 pr-16 sm:pr-10">
				<div class="rounded-xl border-4 border-foreground/80 bg-background p-4 shadow-xl sm:p-5">
					<div class="mb-3 flex items-center justify-between text-xs text-muted-foreground">
						<span class="flex items-center gap-1.5"><Music class="h-3.5 w-3.5" /> 7 / 15</span>
						<span class="flex items-center gap-1"><Users class="h-3.5 w-3.5" /> 9</span>
					</div>
					<p class="mb-3 text-lg font-bold sm:text-xl">{$t('home.illustration.whichSong')}</p>
					<div class="mb-3 h-1.5 overflow-hidden rounded-full bg-muted">
						<div class="landing-timer h-full w-2/3 rounded-full bg-primary"></div>
					</div>
					<div class="grid grid-cols-2 gap-2">
						{#each options as option, i (option)}
							<div
								class="flex items-center gap-2 rounded-lg border px-2.5 py-2 text-sm font-medium {i === correct
									? 'landing-correct border-primary'
									: ''}"
							>
								<span class="h-3 w-3 shrink-0 rounded-sm {optionColors[i]}"></span>
								<span class="truncate">{option}</span>
							</div>
						{/each}
					</div>
				</div>
				<!-- Phone -->
				<div class="absolute bottom-0 right-0 w-24 rounded-[1.2rem] border-4 border-foreground/80 bg-background p-1.5 shadow-2xl sm:w-36 sm:rounded-[1.4rem] sm:p-2">
					<div class="mx-auto mb-2 h-1 w-8 rounded-full bg-foreground/30"></div>
					<div class="grid grid-cols-2 gap-1.5">
						{#each optionColors as color, i (color)}
							<span class="aspect-square rounded-lg {color} {i === correct ? 'landing-tap' : 'opacity-90'}"></span>
						{/each}
					</div>
					<p class="mt-2 text-center text-[0.6rem] font-semibold text-primary">+24</p>
				</div>
			</div>
		{:else if kind === 'paste'}
			<div class="mx-auto max-w-xs rounded-xl border bg-background p-3 shadow-sm">
				<div class="truncate rounded-md border bg-muted/40 px-2.5 py-2 font-mono text-xs text-muted-foreground">
					open.spotify.com/playlist/4uLU6h…
				</div>
				<div class="mt-2 rounded-md bg-primary py-2 text-center text-sm font-semibold text-primary-foreground">
					{$t('home.illustration.createButton')}
				</div>
			</div>
		{:else if kind === 'join'}
			<div class="mx-auto flex max-w-xs items-end justify-center gap-3">
				<div class="rounded-lg border-4 border-foreground/80 bg-background p-2 text-center shadow-sm">
					<div class="mx-auto grid h-14 w-14 grid-cols-4 gap-0.5 rounded bg-foreground p-1">
						{#each Array(16) as _, i (i)}
							<span class={i % 3 === 0 || i % 5 === 1 ? 'bg-background' : 'bg-foreground'}></span>
						{/each}
					</div>
					<p class="mt-1 font-mono text-xs font-bold tracking-widest">98DJM9</p>
				</div>
				{#each [0, 1] as phone (phone)}
					<div class="w-14 rounded-xl border-[3px] border-foreground/80 bg-background p-1.5 shadow-sm">
						<div class="grid grid-cols-2 gap-1">
							{#each optionColors as color (color)}
								<span class="aspect-square rounded {color}"></span>
							{/each}
						</div>
					</div>
				{/each}
			</div>
		{:else if kind === 'win'}
			<div class="mx-auto max-w-xs space-y-1.5">
				{#each standings as row, i (row.name)}
					<div
						class="flex items-center gap-2 rounded-lg border bg-background px-3 py-2 text-sm {i === 0
							? 'border-primary bg-primary/5'
							: ''}"
					>
						<span class="w-4 font-bold text-muted-foreground">{i + 1}</span>
						<span class="flex-1 font-semibold">{row.name}</span>
						{#if i === 0}<Crown class="h-4 w-4 text-warning" />{/if}
						<span class="flex items-center text-xs font-semibold {row.change > 0 ? 'text-primary' : 'text-destructive'}">
							{#if row.change > 0}<ArrowUp class="h-3 w-3" />{:else}<ArrowDown class="h-3 w-3" />{/if}{Math.abs(row.change)}
						</span>
						<span class="w-9 text-right font-bold tabular-nums">{row.points}</span>
					</div>
				{/each}
			</div>
		{/if}
	</div>
</figure>

<style>
	/* A gentle loop: the timer runs down and the right answer gets tapped. Off for reduced motion. */
	@media (prefers-reduced-motion: no-preference) {
		.landing-timer {
			animation: landing-timer 6s linear infinite;
		}
		.landing-tap {
			animation: landing-tap 6s ease-in-out infinite;
		}
		.landing-correct {
			animation: landing-correct 6s ease-in-out infinite;
		}
	}

	@keyframes landing-timer {
		from {
			width: 100%;
		}
		to {
			width: 0%;
		}
	}

	@keyframes landing-tap {
		0%,
		40%,
		60%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(0.85);
		}
	}

	@keyframes landing-correct {
		0%,
		55% {
			background-color: transparent;
		}
		65%,
		95% {
			background-color: color-mix(in oklch, var(--primary) 15%, transparent);
		}
	}
</style>
