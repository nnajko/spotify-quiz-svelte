<script lang="ts">
	import { cardCover } from '$lib/utils/cover-image';
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Play, Music, Lightbulb } from '@lucide/svelte';
	import { Badge } from '$lib/components/ui/badge';
	import StarRating from '$lib/components/app/StarRating.svelte';
	import FavoriteButton from '$lib/components/app/FavoriteButton.svelte';
	import { estimateSoloMinutes } from '$lib/utils/quiz-duration';
	import type { PublicQuizSummary } from '$lib/types/api';

	interface Props {
		quiz: PublicQuizSummary;
		/** Show the favourite toggle (explore). Omit for read-only listings. */
		favorited?: boolean;
		onToggleFavorite?: () => void;
		favoriteDisabled?: boolean;
	}

	let { quiz, favorited = false, onToggleFavorite, favoriteDisabled = false }: Props = $props();
</script>

<Card.Root class="flex flex-col overflow-hidden pt-0 transition-shadow hover:shadow-lg">
	<!-- Cover Image -->
	<div class="relative aspect-[16/9] w-full overflow-hidden bg-muted">
		<!-- The whole cover opens the quiz page, where the player picks solo or quiz night -->
		<a href="/quiz/{quiz.id}" class="absolute inset-0" tabindex="-1" aria-hidden="true"></a>
		{#if quiz.coverImageThumbUrl}
			<img
				{...cardCover(quiz.coverImageThumbUrl)}
				alt={quiz.title}
				width="400"
				height="225"
				class="pointer-events-none h-full w-full object-cover"
				loading="lazy"
			/>
			{#if quiz.coverImageAuthor && quiz.coverImageAuthorUrl}
				<div class="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent px-3 py-1.5">
					<p class="text-[10px] text-white/80">
						{$t('common.photoBy')}
						<a
							href="{quiz.coverImageAuthorUrl}?utm_source=quizlas&utm_medium=referral"
							target="_blank"
							rel="noopener noreferrer"
							class="underline hover:text-white"
						>
							{quiz.coverImageAuthor}
						</a>
						{$t('common.onUnsplash')}
					</p>
				</div>
			{/if}
		{:else}
			<div class="pointer-events-none flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
				<Music class="h-10 w-10 text-muted-foreground/50" />
			</div>
		{/if}
	</div>
	<Card.Header>
		<Card.Title class="line-clamp-1">
			<a href="/quiz/{quiz.id}" class="hover:underline">{quiz.title}</a>
		</Card.Title>
		<Card.Description class="line-clamp-2">{quiz.description}</Card.Description>
		<div class="flex flex-wrap items-center gap-2 pt-1">
			{#if quiz.ratingCount && quiz.ratingCount > 0}
				<StarRating value={quiz.ratingAverage ?? null} count={quiz.ratingCount} size="sm" />
			{/if}
			{#if onToggleFavorite}
				<FavoriteButton
					{favorited}
					count={quiz.favoriteCount ?? 0}
					onToggle={onToggleFavorite}
					disabled={favoriteDisabled}
					size="sm"
				/>
			{/if}
		</div>
	</Card.Header>
	<Card.Content class="flex-1">
		<p class="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
			{#if quiz.kind === 'Trivia'}
				<Badge variant="secondary" class="gap-1 text-xs"><Lightbulb class="size-3" aria-hidden="true" />{$t('trivia.badge')}</Badge>
				{$t('mc.questionCount', { values: { count: quiz.questionCount } })}
			{:else}
				{$t('ux.quizPage.songs', { values: { count: quiz.questionCount } })}
			{/if}
			{#if quiz.questionCount > 0}
				· {$t('quizLength.soloShort', { values: { solo: estimateSoloMinutes(quiz.questionCount) } })}
			{/if}
		</p>
		<div class="mt-2">
			<p class="text-xs text-muted-foreground">
				{#if quiz.creatorUsername}
					{$t('explore.byPrefix')}
					<a class="underline hover:text-foreground" href="/u/{quiz.creatorUsername}">{quiz.creatorName}</a>
				{:else}
					{$t('explore.by', { values: { creator: quiz.creatorName } })}
				{/if}
			</p>
		</div>
	</Card.Content>
	<Card.Footer>
		<Button href="/quiz/{quiz.id}" class="w-full">
			<Play class="mr-2 h-4 w-4" />
			{$t('explore.play')}
		</Button>
	</Card.Footer>
</Card.Root>
