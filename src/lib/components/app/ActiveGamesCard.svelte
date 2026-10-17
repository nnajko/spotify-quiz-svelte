<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { t, locale } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import { askConfirm } from '$lib/stores/confirm.svelte';
	import { endMyLiveGame, getMyLiveGames, type MyLiveGame } from '$lib/api/my-live-games';
	import { translateError } from '$lib/utils/translate-error';
	import { Button } from '$lib/components/ui/button';
	import { Radio, Tv, Users } from '@lucide/svelte';

	interface Props {
		/** Only this quiz's games (the host start); otherwise all of them (Översikt). */
		quizId?: string;
		/** A single slim row instead of a card, for the host start. */
		compact?: boolean;
		/** Games to leave out, e.g. the one this browser can already resume. */
		excludeCodes?: string[];
	}

	let { quizId, compact = false, excludeCodes = [] }: Props = $props();

	let games = $state<MyLiveGame[]>([]);
	let ending = $state<string | null>(null);

	const visible = $derived(
		games.filter((g) => (!quizId || g.quizId === quizId) && !excludeCodes.includes(g.code))
	);

	onMount(async () => {
		await auth.whenReady();
		if (!auth.isAuthenticated) return;
		const result = await getMyLiveGames();
		if (result.success) games = result.data;
	});

	function ago(iso: string): string {
		const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
		const format = new Intl.RelativeTimeFormat($locale ?? 'sv', { numeric: 'auto' });
		return minutes < 60 ? format.format(-minutes, 'minute') : format.format(-Math.round(minutes / 60), 'hour');
	}

	function resumeHref(game: MyLiveGame): string {
		return `/host/${game.quizId}?resume=${encodeURIComponent(game.code)}`;
	}

	async function end(game: MyLiveGame) {
		const confirmed = await askConfirm({
			title: $t('activeGames.endTitle'),
			description: $t('activeGames.endDescription', { values: { title: game.quizTitle } }),
			confirmLabel: $t('activeGames.end'),
			destructive: true
		});
		if (!confirmed) return;
		ending = game.code;
		const result = await endMyLiveGame(game.code);
		ending = null;
		if (result.success) {
			games = games.filter((g) => g.code !== game.code);
			toast.success($t('activeGames.ended'));
		} else {
			// Already gone (ended elsewhere or timed out): just drop it from the list
			games = games.filter((g) => g.code !== game.code);
			toast.error(translateError(result.error));
		}
	}
</script>

{#if visible.length > 0}
	{#if compact}
		{#each visible as game (game.code)}
			<div class="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3 text-left">
				<Radio class="size-5 shrink-0 text-primary" aria-hidden="true" />
				<p class="min-w-0 flex-1 text-sm">
					<span class="font-medium">{$t('activeGames.compactTitle')}</span>
					<span class="text-muted-foreground">
						· {$t('activeGames.meta', { values: { code: game.code, players: game.playerCount, ago: ago(game.lastActivityAt) } })}
					</span>
				</p>
				<div class="flex gap-2">
					<Button size="sm" href={resumeHref(game)} data-sveltekit-reload>{$t('activeGames.resume')}</Button>
					<Button size="sm" variant="ghost" disabled={ending === game.code} onclick={() => end(game)}>
						{$t('activeGames.end')}
					</Button>
				</div>
			</div>
		{/each}
	{:else}
		<section class="mb-8" aria-labelledby="active-games-title">
			<h2 id="active-games-title" class="mb-3 flex items-center gap-2 text-lg font-semibold">
				<Radio class="size-5 text-primary" aria-hidden="true" />
				{$t('activeGames.title')}
			</h2>
			<ul class="space-y-3">
				{#each visible as game (game.code)}
					<li class="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center">
						<div class="min-w-0 flex-1">
							<p class="truncate font-semibold">{game.quizTitle}</p>
							<p class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
								<span class="font-mono tracking-widest text-foreground">{game.code}</span>
								<span class="inline-flex items-center gap-1">
									<Users class="size-3.5" aria-hidden="true" />
									{$t('activeGames.players', { values: { count: game.playerCount } })}
								</span>
								{#if game.tvPaired}
									<span class="inline-flex items-center gap-1">
										<Tv class="size-3.5" aria-hidden="true" />
										{$t('activeGames.tv')}
									</span>
								{/if}
								<span>{ago(game.lastActivityAt)}</span>
							</p>
						</div>
						<div class="flex gap-2">
							<Button href={resumeHref(game)} data-sveltekit-reload>{$t('activeGames.resume')}</Button>
							<Button variant="outline" disabled={ending === game.code} onclick={() => end(game)}>
								{$t('activeGames.end')}
							</Button>
						</div>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
{/if}
