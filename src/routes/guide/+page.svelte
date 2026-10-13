<script lang="ts">
	import { t } from '$lib/i18n';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import { SEO } from '$lib/components/seo';
	import {
		ListMusic,
		Sparkles,
		Coins,
		Play,
		Users,
		Music,
		Share2,
		ShieldCheck,
		HelpCircle,
		CalendarDays,
		Monitor,
		Smartphone,
		Gamepad2,
		Trophy,
		Building2
	} from '@lucide/svelte';
	import GuideIllustration from './GuideIllustration.svelte';

	type Illustration = 'create' | 'generation' | 'solo' | 'daily' | 'host' | 'phone' | 'remote' | 'leaderboard';

	const sections: { id: string; icon: typeof HelpCircle; key: string; illustration?: Illustration }[] = [
		{ id: 'overview', icon: HelpCircle, key: 'overview' },
		{ id: 'account', icon: ShieldCheck, key: 'account' },
		{ id: 'credits', icon: Coins, key: 'credits' },
		{ id: 'create', icon: ListMusic, key: 'create', illustration: 'create' },
		{ id: 'generation', icon: Sparkles, key: 'generation', illustration: 'generation' },
		{ id: 'play-solo', icon: Play, key: 'playSolo', illustration: 'solo' },
		{ id: 'leaderboards', icon: Trophy, key: 'leaderboards', illustration: 'leaderboard' },
		{ id: 'daily', icon: CalendarDays, key: 'daily', illustration: 'daily' },
		{ id: 'host', icon: Monitor, key: 'host', illustration: 'host' },
		{ id: 'phone-game', icon: Gamepad2, key: 'phoneGame', illustration: 'phone' },
		{ id: 'remote', icon: Smartphone, key: 'remote', illustration: 'remote' },
		{ id: 'share', icon: Share2, key: 'share' },
		{ id: 'previews', icon: Music, key: 'previews' },
		{ id: 'business', icon: Building2, key: 'business' }
	];
</script>

<SEO
	title={$t('guide.pageTitle')}
	description={$t('guide.metaDescription')}
	url="/guide"
/>

<Navbar />

<main id="main-content" class="container max-w-4xl py-12">
	<header class="mb-10">
		<h1 class="text-4xl font-bold tracking-tight">{$t('guide.title')}</h1>
		<p class="mt-3 text-lg text-muted-foreground">{$t('guide.subtitle')}</p>
	</header>

	<!-- TOC -->
	<nav class="mb-12 rounded-lg border bg-card p-6">
		<h2 class="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
			{$t('guide.toc')}
		</h2>
		<ol class="grid gap-2 sm:grid-cols-2">
			{#each sections as section, i (section.id)}
				<li>
					<a
						href="#{section.id}"
						class="flex items-center gap-2 text-sm hover:text-primary"
					>
						<span class="text-muted-foreground">{i + 1}.</span>
						<span>{$t(`guide.sections.${section.key}.title`)}</span>
					</a>
				</li>
			{/each}
		</ol>
	</nav>

	<!-- Sections -->
	<div class="space-y-12">
		{#each sections as section, i (section.id)}
			{@const Icon = section.icon}
			<section id={section.id} class="scroll-mt-24">
				<div class="mb-4 flex items-center gap-3">
					<div class="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
						<Icon class="h-5 w-5 text-primary" />
					</div>
					<h2 class="text-2xl font-semibold tracking-tight">
						<span class="text-muted-foreground">{i + 1}.</span>
						{$t(`guide.sections.${section.key}.title`)}
					</h2>
				</div>
				<div class="prose prose-sm max-w-none space-y-4 text-muted-foreground dark:prose-invert">
					{#each $t(`guide.sections.${section.key}.body`).split('\n\n') as para}
						<p class="leading-relaxed">{para}</p>
					{/each}
				</div>
				{#if section.illustration}
					<GuideIllustration kind={section.illustration} />
				{/if}
				{#if section.key === 'business'}
					<a href="/foretag" class="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
						{$t('guide.businessLink')} →
					</a>
				{/if}
			</section>
		{/each}
	</div>

	<div class="mt-16 rounded-lg border bg-muted/30 p-6 text-center">
		<p class="text-sm text-muted-foreground">{$t('guide.cta.text')}</p>
		<a
			href="/quizzes/new"
			class="mt-3 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
		>
			<Sparkles class="h-4 w-4" />
			{$t('guide.cta.button')}
		</a>
	</div>
</main>

<Footer />
