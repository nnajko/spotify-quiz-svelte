<script lang="ts">
	import { t } from '$lib/i18n';
	import ResponsiveDialog from '$lib/components/app/ResponsiveDialog.svelte';
	import DecadeChips from '$lib/components/party/DecadeChips.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { getQuizzes, getRandomPublicQuiz } from '$lib/api/quizzes';
	import { createParty, getPartyDecades } from '$lib/api/party';
	import { translateError } from '$lib/utils/translate-error';
	import type { PartyDecades, Quiz } from '$lib/types/api';
	import { toast } from 'svelte-sonner';
	import { Dices, PartyPopper, RotateCcw, ChevronRight } from '@lucide/svelte';

	/**
	 * "Kör igen" at the end of a phone game: the next round runs on the same game, so players,
	 * teams and a paired TV stay. The host picks the same quiz, one of their own, a random one or a
	 * new library party; `onStart` gets the quiz id and starts the round.
	 */
	interface Props {
		open: boolean;
		currentQuizId: string;
		currentTitle: string;
		onStart: (quizId: string) => Promise<boolean>;
	}

	let { open = $bindable(), currentQuizId, currentTitle, onStart }: Props = $props();

	let busy = $state<string | null>(null);
	let quizzes = $state<Quiz[] | null>(null);
	let decades = $state<PartyDecades | null>(null);
	let decade = $state<number | null>(null);

	$effect(() => {
		if (!open || quizzes !== null) return;
		void getQuizzes().then((result) => {
			quizzes = result.success
				? result.data.filter((q) => !q.isPartyOnly && q.id !== currentQuizId).slice(0, 8)
				: [];
		});
		void getPartyDecades().then((result) => {
			if (result.success) decades = result.data;
		});
	});

	async function start(key: string, resolveQuizId: () => Promise<string | null>) {
		if (busy) return;
		busy = key;
		try {
			const quizId = await resolveQuizId();
			if (quizId && (await onStart(quizId))) open = false;
		} finally {
			busy = null;
		}
	}

	const sameQuiz = () => start('same', async () => currentQuizId);

	const randomQuiz = () =>
		start('random', async () => {
			const result = await getRandomPublicQuiz('Music');
			if (!result.success) {
				toast.error(translateError(result.error));
				return null;
			}
			return result.data.quizId;
		});

	const newParty = () =>
		start('party', async () => {
			const result = await createParty({ decade, length: 'Medium' });
			if (!result.success) {
				toast.error(translateError(result.error));
				return null;
			}
			return result.data.quizId;
		});
</script>

<ResponsiveDialog bind:open title={$t('nextRound.title')} description={$t('nextRound.description')} class="sm:max-w-lg">
	<div class="space-y-4">
		<Button size="lg" class="h-auto w-full justify-start gap-3 py-3 text-left" disabled={busy !== null} onclick={sameQuiz}>
			<RotateCcw class="size-5 shrink-0" aria-hidden="true" />
			<span class="min-w-0 flex-1">
				<span class="block font-semibold">{$t('nextRound.same')}</span>
				<span class="block truncate text-sm font-normal opacity-90">{currentTitle}</span>
			</span>
		</Button>

		<div class="space-y-3 rounded-xl border p-3">
			<p class="flex items-center gap-2 font-semibold">
				<PartyPopper class="size-5 text-primary" aria-hidden="true" />
				{$t('nextRound.party')}
			</p>
			<DecadeChips {decades} value={decade} onchange={(d) => (decade = d)} label={$t('nextRound.partyDecade')} />
			<Button variant="secondary" class="w-full" disabled={busy !== null} onclick={newParty}>
				{busy === 'party' ? $t('nextRound.starting') : $t('nextRound.startParty')}
			</Button>
		</div>

		<Button variant="outline" class="w-full justify-start gap-3" disabled={busy !== null} onclick={randomQuiz}>
			<Dices class="size-5 shrink-0 text-primary" aria-hidden="true" />
			{busy === 'random' ? $t('nextRound.starting') : $t('nextRound.random')}
		</Button>

		<div class="space-y-2">
			<p class="text-sm font-semibold">{$t('nextRound.mine')}</p>
			{#if quizzes === null}
				<Skeleton class="h-11 w-full" />
				<Skeleton class="h-11 w-full" />
			{:else if quizzes.length === 0}
				<p class="text-sm text-muted-foreground">{$t('nextRound.mineEmpty')}</p>
			{:else}
				<ul class="max-h-60 space-y-1 overflow-y-auto">
					{#each quizzes as quiz (quiz.id)}
						<li>
							<button
								type="button"
								class="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
								disabled={busy !== null}
								onclick={() => start(quiz.id, async () => quiz.id)}
							>
								<span class="min-w-0 flex-1 truncate">{quiz.title}</span>
								<ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</div>

		<p class="text-xs text-muted-foreground">{$t('nextRound.keepsPlayers')}</p>
	</div>
</ResponsiveDialog>
