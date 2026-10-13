<script lang="ts">
	import { onMount } from 'svelte';
	import { t, locale } from '$lib/i18n';
	import { getPublicProfile } from '$lib/api/users';
	import type { PublicProfile } from '$lib/types/api';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { SEO, JsonLd } from '$lib/components/seo';
	import { formatRelativeTime } from '$lib/utils/relative-time';
	import { Music, Calendar, Play, Trophy, UserX } from '@lucide/svelte';

	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Server-rendered when the API is reachable; otherwise fetched client-side.
	let clientProfile = $state<PublicProfile | null>(null);
	const profile = $derived(data.profile ?? clientProfile);
	let isLoading = $state(false);
	let notFound = $state(false);

	const username = $derived(data.username);

	async function loadProfile() {
		if (!username) {
			notFound = true;
			isLoading = false;
			return;
		}
		isLoading = true;
		notFound = false;
		const result = await getPublicProfile(username);
		if (result.success) {
			clientProfile = result.data;
		} else {
			notFound = true;
		}
		isLoading = false;
	}

	onMount(() => {
		if (!data.profile) loadProfile();
	});

	const SITE_URL = 'https://www.quizlas.se';

	const personSchema = $derived(
		profile
			? {
					'@type': 'Person',
					name: profile.displayName,
					url: `${SITE_URL}/u/${profile.username}`
				}
			: null
	);

</script>

{#if profile}
	<SEO
		title={$t('profile.pageTitle', { values: { name: profile.displayName } })}
		description={$t('profile.metaDescription', {
			values: { name: profile.displayName, count: profile.quizCount }
		})}
		url="/u/{profile.username}"
		image={`${SITE_URL}/og?title=${encodeURIComponent(profile.displayName)}&description=${encodeURIComponent(
			$t('profile.metaDescription', {
				values: { name: profile.displayName, count: profile.quizCount }
			})
		)}&type=profile`}
	/>
	{#if personSchema}
		<JsonLd schema={personSchema} />
	{/if}
{:else}
	<SEO
		title={$t('profile.notFound.pageTitle')}
		description={$t('profile.notFound.description')}
		url="/u/{username}"
		noindex
	/>
{/if}

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main id="main-content" class="flex-1">
		<div class="container py-8 md:py-12">
			{#if isLoading}
				<div class="space-y-6">
					<Skeleton class="h-12 w-64" />
					<Skeleton class="h-6 w-40" />
					<div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
						{#each Array(3) as _}
							<Skeleton class="h-64 w-full" />
						{/each}
					</div>
				</div>
			{:else if notFound || !profile}
				<div class="py-16 text-center">
					<div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
						<UserX class="h-8 w-8 text-muted-foreground" />
					</div>
					<h1 class="text-2xl font-semibold">{$t('profile.notFound.title')}</h1>
					<p class="mt-2 text-muted-foreground">{$t('profile.notFound.description')}</p>
					<Button class="mt-6" href="/explore">{$t('profile.notFound.cta')}</Button>
				</div>
			{:else}
				<!-- Hero -->
				<header class="mb-8">
					<h1 class="text-3xl font-bold tracking-tight md:text-4xl">{profile.displayName}</h1>
					<p class="mt-1 text-sm text-muted-foreground">@{profile.username}</p>
					<p class="mt-3 text-muted-foreground">
						{$t('profile.quizCount', { values: { count: profile.quizCount } })}
					</p>
				</header>

				{#if profile.quizzes.length === 0}
					<div class="py-16 text-center">
						<div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
							<Trophy class="h-8 w-8 text-muted-foreground" />
						</div>
						<p class="text-muted-foreground">{$t('profile.empty')}</p>
					</div>
				{:else}
					<div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
						{#each profile.quizzes as quiz (quiz.id)}
							<Card.Root class="flex flex-col overflow-hidden transition-shadow hover:shadow-lg">
								<div class="relative aspect-[16/9] w-full overflow-hidden bg-muted">
									{#if quiz.coverImageThumbUrl}
										<img
											src={quiz.coverImageThumbUrl}
											alt=""
											width="400"
											height="225"
											class="h-full w-full object-cover"
											loading="lazy"
										/>
									{:else}
										<div class="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
											<Music class="h-10 w-10 text-muted-foreground/50" />
										</div>
									{/if}
								</div>
								<Card.Header>
									<Card.Title class="line-clamp-1">{quiz.title}</Card.Title>
									<Card.Description class="line-clamp-2">{quiz.description}</Card.Description>
								</Card.Header>
								<Card.Content class="flex-1">
									<div class="flex flex-wrap gap-2 text-sm text-muted-foreground">
										<span>{$t('explore.sections', { values: { count: quiz.sectionCount } })}</span>
										<span>-</span>
										<span>{$t('explore.questions', { values: { count: quiz.questionCount } })}</span>
									</div>
									{#if quiz.tags && quiz.tags.length > 0}
										<div class="mt-2 flex flex-wrap gap-1">
											{#each quiz.tags as tag (tag.id)}
												<Badge variant="secondary" class="text-[10px]">{tag.name}</Badge>
											{/each}
										</div>
									{/if}
									<div class="mt-3 flex justify-end">
										<Badge variant="outline" class="gap-1 text-xs">
											<Calendar class="h-3 w-3" />
											{formatRelativeTime(quiz.createdAt, $locale ?? 'en')}
										</Badge>
									</div>
								</Card.Content>
								<Card.Footer>
									<Button href="/quiz/{quiz.id}" class="w-full">
										<Play class="mr-2 h-4 w-4" />
										{$t('explore.playNow')}
									</Button>
								</Card.Footer>
							</Card.Root>
						{/each}
					</div>
				{/if}
			{/if}
		</div>
	</main>

	<Footer />
</div>
