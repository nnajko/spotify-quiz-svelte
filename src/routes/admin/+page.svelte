<script lang="ts">
	import { onMount } from 'svelte';
	import { t } from '$lib/i18n';
	import { getUsers, getAllQuizzes, getUnreadContactMessagesCount } from '$lib/api/admin';
	import { getSongs } from '$lib/api/songs';
	import { getQuestions } from '$lib/api/questions';
	import { getSections } from '$lib/api/sections';
	import { Card, CardDescription, CardHeader, CardTitle } from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Users, Music, HelpCircle, Layers, FileText, Mail, ChevronRight, Megaphone, Tag as TagIcon, MailCheck, Bot, Flag } from '@lucide/svelte';

	let stats = $state({
		totalUsers: 0,
		totalSongs: 0,
		totalQuestions: 0,
		totalSections: 0,
		totalQuizzes: 0,
		unreadMessages: 0
	});

	onMount(async () => {
		const [usersResult, songsResult, questionsResult, sectionsResult, quizzesResult, messagesResult] =
			await Promise.all([
				getUsers(),
				getSongs(),
				getQuestions(),
				getSections(),
				getAllQuizzes({ page: 1, pageSize: 1 }),
				getUnreadContactMessagesCount()
			]);

		if (usersResult.success) {
			stats.totalUsers = usersResult.data.length;
		}
		if (songsResult.success) {
			stats.totalSongs = songsResult.data.length;
		}
		if (questionsResult.success) {
			stats.totalQuestions = questionsResult.data.length;
		}
		if (sectionsResult.success) {
			stats.totalSections = sectionsResult.data.length;
		}
		if (quizzesResult.success) {
			stats.totalQuizzes = quizzesResult.data.totalCount;
		}
		if (messagesResult.success) {
			stats.unreadMessages = messagesResult.data.count;
		}
	});
</script>

<svelte:head>
	<title>{$t('admin.dashboard.pageTitle')}</title>
</svelte:head>

<div class="container py-8">
	<div class="mb-8">
		<h1 class="text-3xl font-bold tracking-tight">{$t('admin.dashboard.title')}</h1>
		<p class="text-muted-foreground">{$t('admin.dashboard.description')}</p>
	</div>

	<!-- Quick Links Section -->
	<div class="mb-8">
		<h2 class="text-xl font-semibold mb-4">{$t('admin.dashboard.quickLinks')}</h2>
		<div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
			<!-- Users Management -->
			<a href="/admin/users" class="block">
				<Card class="transition-colors hover:bg-muted/50">
					<CardHeader>
						<div class="flex items-center justify-between">
							<div class="flex items-center gap-3">
								<div class="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
									<Users class="h-5 w-5 text-primary" />
								</div>
								<div>
									<CardTitle class="text-base">{$t('admin.dashboard.links.users.title')}</CardTitle>
									<CardDescription>{$t('admin.dashboard.links.users.description')}</CardDescription>
								</div>
							</div>
							<div class="flex items-center gap-2">
								<Badge variant="secondary">{stats.totalUsers}</Badge>
								<ChevronRight class="h-5 w-5 text-muted-foreground" />
							</div>
						</div>
					</CardHeader>
				</Card>
			</a>

			<!-- Quizzes Management -->
			<a href="/admin/quizzes" class="block">
				<Card class="transition-colors hover:bg-muted/50">
					<CardHeader>
						<div class="flex items-center justify-between">
							<div class="flex items-center gap-3">
								<div class="flex h-10 w-10 items-center justify-center rounded-md bg-blue-500/10">
									<FileText class="h-5 w-5 text-blue-500" />
								</div>
								<div>
									<CardTitle class="text-base">{$t('admin.dashboard.links.quizzes.title')}</CardTitle>
									<CardDescription>{$t('admin.dashboard.links.quizzes.description')}</CardDescription>
								</div>
							</div>
							<div class="flex items-center gap-2">
								<Badge variant="secondary">{stats.totalQuizzes}</Badge>
								<ChevronRight class="h-5 w-5 text-muted-foreground" />
							</div>
						</div>
					</CardHeader>
				</Card>
			</a>

			<!-- Songs Management -->
			<a href="/admin/songs" class="block">
				<Card class="transition-colors hover:bg-muted/50">
					<CardHeader>
						<div class="flex items-center justify-between">
							<div class="flex items-center gap-3">
								<div class="flex h-10 w-10 items-center justify-center rounded-md bg-green-500/10">
									<Music class="h-5 w-5 text-green-500" />
								</div>
								<div>
									<CardTitle class="text-base">{$t('admin.dashboard.links.songs.title')}</CardTitle>
									<CardDescription>{$t('admin.dashboard.links.songs.description')}</CardDescription>
								</div>
							</div>
							<div class="flex items-center gap-2">
								<Badge variant="secondary">{stats.totalSongs}</Badge>
								<ChevronRight class="h-5 w-5 text-muted-foreground" />
							</div>
						</div>
					</CardHeader>
				</Card>
			</a>

			<!-- Questions Management -->
			<a href="/admin/questions" class="block">
				<Card class="transition-colors hover:bg-muted/50">
					<CardHeader>
						<div class="flex items-center justify-between">
							<div class="flex items-center gap-3">
								<div class="flex h-10 w-10 items-center justify-center rounded-md bg-purple-500/10">
									<HelpCircle class="h-5 w-5 text-purple-500" />
								</div>
								<div>
									<CardTitle class="text-base">{$t('admin.dashboard.links.questions.title')}</CardTitle>
									<CardDescription>{$t('admin.dashboard.links.questions.description')}</CardDescription>
								</div>
							</div>
							<div class="flex items-center gap-2">
								<Badge variant="secondary">{stats.totalQuestions}</Badge>
								<ChevronRight class="h-5 w-5 text-muted-foreground" />
							</div>
						</div>
					</CardHeader>
				</Card>
			</a>

			<!-- Sections Management -->
			<a href="/admin/sections" class="block">
				<Card class="transition-colors hover:bg-muted/50">
					<CardHeader>
						<div class="flex items-center justify-between">
							<div class="flex items-center gap-3">
								<div class="flex h-10 w-10 items-center justify-center rounded-md bg-orange-500/10">
									<Layers class="h-5 w-5 text-orange-500" />
								</div>
								<div>
									<CardTitle class="text-base">{$t('admin.dashboard.links.sections.title')}</CardTitle>
									<CardDescription>{$t('admin.dashboard.links.sections.description')}</CardDescription>
								</div>
							</div>
							<div class="flex items-center gap-2">
								<Badge variant="secondary">{stats.totalSections}</Badge>
								<ChevronRight class="h-5 w-5 text-muted-foreground" />
							</div>
						</div>
					</CardHeader>
				</Card>
			</a>

			<!-- Tags -->
			<a href="/admin/tags" class="block">
				<Card class="transition-colors hover:bg-muted/50">
					<CardHeader>
						<div class="flex items-center justify-between">
							<div class="flex items-center gap-3">
								<div class="flex h-10 w-10 items-center justify-center rounded-md bg-orange-500/10">
									<TagIcon class="h-5 w-5 text-orange-600" />
								</div>
								<div>
									<CardTitle class="text-base">{$t('admin.dashboard.links.tags.title')}</CardTitle>
									<CardDescription>{$t('admin.dashboard.links.tags.description')}</CardDescription>
								</div>
							</div>
							<ChevronRight class="h-5 w-5 text-muted-foreground" />
						</div>
					</CardHeader>
				</Card>
			</a>

			<!-- Themed collections -->
			<a href="/admin/collections" class="block">
				<Card class="transition-colors hover:bg-muted/50">
					<CardHeader>
						<div class="flex items-center justify-between">
							<div class="flex items-center gap-3">
								<div class="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
									<Layers class="h-5 w-5 text-primary" />
								</div>
								<div>
									<CardTitle class="text-base">{$t('collections.admin.title')}</CardTitle>
									<CardDescription>{$t('collections.admin.isCollectionHint')}</CardDescription>
								</div>
							</div>
							<ChevronRight class="h-5 w-5 text-muted-foreground" />
						</div>
					</CardHeader>
				</Card>
			</a>

			<!-- Player reports -->
			<a href="/admin/reports" class="block">
				<Card class="transition-colors hover:bg-muted/50">
					<CardHeader>
						<div class="flex items-center justify-between">
							<div class="flex items-center gap-3">
								<div class="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
									<Flag class="h-5 w-5 text-primary" />
								</div>
								<div>
									<CardTitle class="text-base">{$t('admin.dashboard.links.reports.title')}</CardTitle>
									<CardDescription>{$t('admin.dashboard.links.reports.description')}</CardDescription>
								</div>
							</div>
							<ChevronRight class="h-5 w-5 text-muted-foreground" />
						</div>
					</CardHeader>
				</Card>
			</a>

			<!-- Re-engagement -->
			<a href="/admin/reengagement" class="block">
				<Card class="transition-colors hover:bg-muted/50">
					<CardHeader>
						<div class="flex items-center justify-between">
							<div class="flex items-center gap-3">
								<div class="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
									<MailCheck class="h-5 w-5 text-primary" />
								</div>
								<div>
									<CardTitle class="text-base">{$t('admin.dashboard.links.reengagement.title')}</CardTitle>
									<CardDescription>{$t('admin.dashboard.links.reengagement.description')}</CardDescription>
								</div>
							</div>
							<ChevronRight class="h-5 w-5 text-muted-foreground" />
						</div>
					</CardHeader>
				</Card>
			</a>

			<!-- AI moderation -->
			<a href="/admin/moderation" class="block">
				<Card class="transition-colors hover:bg-muted/50">
					<CardHeader>
						<div class="flex items-center justify-between">
							<div class="flex items-center gap-3">
								<div class="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
									<Bot class="h-5 w-5 text-primary" />
								</div>
								<div>
									<CardTitle class="text-base">{$t('admin.dashboard.links.moderation.title')}</CardTitle>
									<CardDescription>{$t('admin.dashboard.links.moderation.description')}</CardDescription>
								</div>
							</div>
							<ChevronRight class="h-5 w-5 text-muted-foreground" />
						</div>
					</CardHeader>
				</Card>
			</a>

			<!-- Banners -->
			<a href="/admin/banners" class="block">
				<Card class="transition-colors hover:bg-muted/50">
					<CardHeader>
						<div class="flex items-center justify-between">
							<div class="flex items-center gap-3">
								<div class="flex h-10 w-10 items-center justify-center rounded-md bg-pink-500/10">
									<Megaphone class="h-5 w-5 text-pink-600" />
								</div>
								<div>
									<CardTitle class="text-base">{$t('admin.dashboard.links.banners.title')}</CardTitle>
									<CardDescription>{$t('admin.dashboard.links.banners.description')}</CardDescription>
								</div>
							</div>
							<ChevronRight class="h-5 w-5 text-muted-foreground" />
						</div>
					</CardHeader>
				</Card>
			</a>

			<!-- Contact Messages -->
			<a href="/admin/messages" class="block">
				<Card class="transition-colors hover:bg-muted/50">
					<CardHeader>
						<div class="flex items-center justify-between">
							<div class="flex items-center gap-3">
								<div class="flex h-10 w-10 items-center justify-center rounded-md bg-yellow-500/10">
									<Mail class="h-5 w-5 text-yellow-600" />
								</div>
								<div>
									<CardTitle class="text-base">{$t('admin.dashboard.links.messages.title')}</CardTitle>
									<CardDescription>{$t('admin.dashboard.links.messages.description')}</CardDescription>
								</div>
							</div>
							<div class="flex items-center gap-2">
								{#if stats.unreadMessages > 0}
									<span class="flex h-6 min-w-6 items-center justify-center rounded-full bg-yellow-500 px-2 text-xs font-medium text-yellow-950">
										{stats.unreadMessages}
									</span>
								{/if}
								<ChevronRight class="h-5 w-5 text-muted-foreground" />
							</div>
						</div>
					</CardHeader>
				</Card>
			</a>
		</div>
	</div>
</div>
