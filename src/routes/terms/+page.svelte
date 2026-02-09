<script lang="ts">
	import { t, locale } from '$lib/i18n';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import { SEO } from '$lib/components/seo';
	import { Button } from '$lib/components/ui/button';
	import { Separator } from '$lib/components/ui/separator';
	import { Scale } from '@lucide/svelte';

	const lastUpdated = new Date('2026-02-06');
	const formattedDate = $derived(
		lastUpdated.toLocaleDateString($locale ?? 'en', {
			year: 'numeric',
			month: 'long',
			day: 'numeric'
		})
	);
</script>

<SEO
	title={$t('terms.pageTitle')}
	description={$t('seo.terms.description')}
	url="/terms"
/>

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main class="flex-1">
		<div class="container py-12 md:py-16">
			<div class="mx-auto max-w-4xl">
				<!-- Header -->
				<div class="text-center mb-12">
					<div class="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
						<Scale class="h-10 w-10 text-primary" />
					</div>
					<h1 class="text-3xl font-bold tracking-tight md:text-4xl mb-4">{$t('terms.title')}</h1>
					<p class="text-muted-foreground">
						{$t('terms.lastUpdated', { values: { date: formattedDate } })}
					</p>
				</div>

				<!-- Table of Contents -->
				<nav class="mb-12 p-6 rounded-lg bg-muted/50">
					<h2 class="font-semibold mb-4">{$t('terms.toc.title')}</h2>
					<ol class="grid gap-2 text-sm md:grid-cols-2">
						<li><a href="#intro" class="text-muted-foreground hover:text-primary transition-colors">{$t('terms.toc.intro')}</a></li>
						<li><a href="#definitions" class="text-muted-foreground hover:text-primary transition-colors">{$t('terms.toc.definitions')}</a></li>
						<li><a href="#eligibility" class="text-muted-foreground hover:text-primary transition-colors">{$t('terms.toc.eligibility')}</a></li>
						<li><a href="#service" class="text-muted-foreground hover:text-primary transition-colors">{$t('terms.toc.service')}</a></li>
						<li><a href="#spotify" class="text-muted-foreground hover:text-primary transition-colors">{$t('terms.toc.spotify')}</a></li>
						<li><a href="#credits" class="text-muted-foreground hover:text-primary transition-colors">{$t('terms.toc.credits')}</a></li>
						<li><a href="#content" class="text-muted-foreground hover:text-primary transition-colors">{$t('terms.toc.content')}</a></li>
						<li><a href="#ip" class="text-muted-foreground hover:text-primary transition-colors">{$t('terms.toc.ip')}</a></li>
						<li><a href="#use" class="text-muted-foreground hover:text-primary transition-colors">{$t('terms.toc.use')}</a></li>
						<li><a href="#liability" class="text-muted-foreground hover:text-primary transition-colors">{$t('terms.toc.liability')}</a></li>
						<li><a href="#termination" class="text-muted-foreground hover:text-primary transition-colors">{$t('terms.toc.termination')}</a></li>
						<li><a href="#changes" class="text-muted-foreground hover:text-primary transition-colors">{$t('terms.toc.changes')}</a></li>
						<li><a href="#governing" class="text-muted-foreground hover:text-primary transition-colors">{$t('terms.toc.governing')}</a></li>
						<li><a href="#contact" class="text-muted-foreground hover:text-primary transition-colors">{$t('terms.toc.contact')}</a></li>
					</ol>
				</nav>

				<!-- Terms Content -->
				<div class="prose prose-neutral dark:prose-invert max-w-none">
					<!-- 1. Introduction -->
					<section id="intro" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('terms.intro.title')}</h2>
						<p class="text-muted-foreground mb-3">{$t('terms.intro.p1')}</p>
						<p class="text-muted-foreground">{$t('terms.intro.p2')}</p>
					</section>

					<Separator class="my-8" />

					<!-- 2. Definitions -->
					<section id="definitions" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('terms.definitions.title')}</h2>
						<ul class="space-y-2 text-muted-foreground">
							<li><strong class="text-foreground">{$t('terms.labels.service')}</strong> {$t('terms.definitions.service')}</li>
							<li><strong class="text-foreground">{$t('terms.labels.user')}</strong> {$t('terms.definitions.user')}</li>
							<li><strong class="text-foreground">{$t('terms.labels.content')}</strong> {$t('terms.definitions.content')}</li>
							<li><strong class="text-foreground">{$t('terms.labels.quiz')}</strong> {$t('terms.definitions.quiz')}</li>
							<li><strong class="text-foreground">{$t('terms.labels.credits')}</strong> {$t('terms.definitions.credits')}</li>
						</ul>
					</section>

					<Separator class="my-8" />

					<!-- 3. Account Registration -->
					<section id="eligibility" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('terms.eligibility.title')}</h2>
						<div class="space-y-3 text-muted-foreground">
							<p><strong class="text-foreground">{$t('terms.labels.ageRequirement')}</strong> {$t('terms.eligibility.age')}</p>
							<p><strong class="text-foreground">{$t('terms.labels.accountSecurity')}</strong> {$t('terms.eligibility.account')}</p>
							<p><strong class="text-foreground">{$t('terms.labels.accurateInfo')}</strong> {$t('terms.eligibility.accuracy')}</p>
							<p><strong class="text-foreground">{$t('terms.labels.responsibility')}</strong> {$t('terms.eligibility.responsibility')}</p>
						</div>
					</section>

					<Separator class="my-8" />

					<!-- 4. Service Description -->
					<section id="service" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('terms.serviceDescription.title')}</h2>
						<p class="text-muted-foreground mb-4">{$t('terms.serviceDescription.p1')}</p>
						<ul class="list-disc list-inside space-y-2 text-muted-foreground">
							<li>{$t('terms.serviceDescription.feature1')}</li>
							<li>{$t('terms.serviceDescription.feature2')}</li>
							<li>{$t('terms.serviceDescription.feature3')}</li>
							<li>{$t('terms.serviceDescription.feature4')}</li>
							<li>{$t('terms.serviceDescription.feature5')}</li>
							<li>{$t('terms.serviceDescription.feature6')}</li>
						</ul>
					</section>

					<Separator class="my-8" />

					<!-- 5. Spotify Integration -->
					<section id="spotify" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('terms.spotify.title')}</h2>
						<p class="text-muted-foreground mb-4">{$t('terms.spotify.p1')}</p>
						<ul class="list-disc list-inside space-y-2 text-muted-foreground">
							<li>{$t('terms.spotify.item1')}</li>
							<li>{$t('terms.spotify.item2')}</li>
							<li>{$t('terms.spotify.item3')}</li>
							<li>{$t('terms.spotify.item4')}</li>
							<li>{$t('terms.spotify.item5')}</li>
						</ul>
					</section>

					<Separator class="my-8" />

					<!-- 6. Credits and Payments -->
					<section id="credits" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('terms.credits.title')}</h2>
						<p class="text-muted-foreground mb-4">{$t('terms.credits.p1')}</p>
						<ul class="list-disc list-inside space-y-2 text-muted-foreground mb-4">
							<li>{$t('terms.credits.method1')}</li>
							<li>{$t('terms.credits.method2')}</li>
							<li>{$t('terms.credits.method3')}</li>
						</ul>
						<div class="space-y-3 text-muted-foreground">
							<p><strong class="text-foreground">{$t('terms.labels.pricing')}</strong> {$t('terms.credits.pricing')}</p>
							<p><strong class="text-foreground">{$t('terms.labels.validity')}</strong> {$t('terms.credits.validity')}</p>
							<p><strong class="text-foreground">{$t('terms.labels.refunds')}</strong> {$t('terms.credits.refunds')}</p>
							<p><strong class="text-foreground">{$t('terms.labels.noTransfer')}</strong> {$t('terms.credits.noTransfer')}</p>
						</div>
					</section>

					<Separator class="my-8" />

					<!-- 7. User Content -->
					<section id="content" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('terms.userContent.title')}</h2>
						<div class="space-y-4 text-muted-foreground">
							<p><strong class="text-foreground">{$t('terms.labels.ownership')}</strong> {$t('terms.userContent.ownership')}</p>
							<p><strong class="text-foreground">{$t('terms.labels.responsibility')}</strong> {$t('terms.userContent.responsibility')}</p>
							<p><strong class="text-foreground">{$t('terms.labels.prohibitedContent')}</strong> {$t('terms.userContent.prohibited')}</p>
							<ul class="list-disc list-inside space-y-2 ml-4">
								<li>{$t('terms.userContent.prohibited1')}</li>
								<li>{$t('terms.userContent.prohibited2')}</li>
								<li>{$t('terms.userContent.prohibited3')}</li>
								<li>{$t('terms.userContent.prohibited4')}</li>
								<li>{$t('terms.userContent.prohibited5')}</li>
							</ul>
							<p><strong class="text-foreground">{$t('terms.labels.moderation')}</strong> {$t('terms.userContent.moderation')}</p>
						</div>
					</section>

					<Separator class="my-8" />

					<!-- 8. Intellectual Property -->
					<section id="ip" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('terms.intellectualProperty.title')}</h2>
						<div class="space-y-3 text-muted-foreground">
							<p><strong class="text-foreground">{$t('terms.labels.quizlasIP')}</strong> {$t('terms.intellectualProperty.quizlasIP')}</p>
							<p><strong class="text-foreground">{$t('terms.labels.yourIP')}</strong> {$t('terms.intellectualProperty.userIP')}</p>
							<p><strong class="text-foreground">{$t('terms.labels.thirdPartyContent')}</strong> {$t('terms.intellectualProperty.thirdParty')}</p>
						</div>
					</section>

					<Separator class="my-8" />

					<!-- 9. Acceptable Use -->
					<section id="use" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('terms.acceptableUse.title')}</h2>
						<p class="text-muted-foreground mb-4">{$t('terms.acceptableUse.intro')}</p>
						<ul class="list-disc list-inside space-y-2 text-muted-foreground">
							<li>{$t('terms.acceptableUse.item1')}</li>
							<li>{$t('terms.acceptableUse.item2')}</li>
							<li>{$t('terms.acceptableUse.item3')}</li>
							<li>{$t('terms.acceptableUse.item4')}</li>
							<li>{$t('terms.acceptableUse.item5')}</li>
							<li>{$t('terms.acceptableUse.item6')}</li>
							<li>{$t('terms.acceptableUse.item7')}</li>
						</ul>
					</section>

					<Separator class="my-8" />

					<!-- 10. Limitation of Liability -->
					<section id="liability" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('terms.liability.title')}</h2>
						<div class="space-y-4 text-muted-foreground">
							<p class="text-xs uppercase tracking-wide">{$t('terms.liability.asIs')}</p>
							<p>{$t('terms.liability.noGuarantee')}</p>
							<p class="text-xs uppercase tracking-wide">{$t('terms.liability.limitation')}</p>
							<p>{$t('terms.liability.cap')}</p>
						</div>
					</section>

					<Separator class="my-8" />

					<!-- 11. Termination -->
					<section id="termination" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('terms.termination.title')}</h2>
						<div class="space-y-3 text-muted-foreground">
							<p><strong class="text-foreground">{$t('terms.labels.byYou')}</strong> {$t('terms.termination.byUser')}</p>
							<p><strong class="text-foreground">{$t('terms.labels.byUs')}</strong> {$t('terms.termination.byUs')}</p>
							<p><strong class="text-foreground">{$t('terms.labels.effect')}</strong> {$t('terms.termination.effect')}</p>
						</div>
					</section>

					<Separator class="my-8" />

					<!-- 12. Changes to Terms -->
					<section id="changes" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('terms.changes.title')}</h2>
						<div class="space-y-3 text-muted-foreground">
							<p>{$t('terms.changes.p1')}</p>
							<p>{$t('terms.changes.p2')}</p>
						</div>
					</section>

					<Separator class="my-8" />

					<!-- 13. Governing Law -->
					<section id="governing" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('terms.governing.title')}</h2>
						<div class="space-y-3 text-muted-foreground">
							<p>{$t('terms.governing.p1')}</p>
							<p>{$t('terms.governing.p2')}</p>
						</div>
					</section>

					<Separator class="my-8" />

					<!-- 14. Contact -->
					<section id="contact" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('terms.contact.title')}</h2>
						<p class="text-muted-foreground mb-4">{$t('terms.contact.p1')}</p>
						<Button href="/contact">{$t('terms.contact.linkText')}</Button>
					</section>
				</div>
			</div>
		</div>
	</main>

	<Footer />
</div>
