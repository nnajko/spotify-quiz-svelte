<script lang="ts">
	import { t, locale } from '$lib/i18n';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import { SEO } from '$lib/components/seo';
	import { Button } from '$lib/components/ui/button';
	import { Separator } from '$lib/components/ui/separator';
	import { Shield } from '@lucide/svelte';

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
	title={$t('privacy.pageTitle')}
	description={$t('seo.privacy.description')}
	url="/privacy"
/>

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main class="flex-1">
		<div class="container py-12 md:py-16">
			<div class="mx-auto max-w-4xl">
				<!-- Header -->
				<div class="text-center mb-12">
					<div class="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
						<Shield class="h-10 w-10 text-primary" />
					</div>
					<h1 class="text-3xl font-bold tracking-tight md:text-4xl mb-4">{$t('privacy.title')}</h1>
					<p class="text-muted-foreground">
						{$t('privacy.lastUpdated', { values: { date: formattedDate } })}
					</p>
				</div>

				<!-- Table of Contents -->
				<nav class="mb-12 p-6 rounded-lg bg-muted/50">
					<h2 class="font-semibold mb-4">{$t('privacy.toc.title')}</h2>
					<ol class="grid gap-2 text-sm md:grid-cols-2">
						<li><a href="#intro" class="text-muted-foreground hover:text-primary transition-colors">{$t('privacy.toc.intro')}</a></li>
						<li><a href="#controller" class="text-muted-foreground hover:text-primary transition-colors">{$t('privacy.toc.controller')}</a></li>
						<li><a href="#collected" class="text-muted-foreground hover:text-primary transition-colors">{$t('privacy.toc.collected')}</a></li>
						<li><a href="#use" class="text-muted-foreground hover:text-primary transition-colors">{$t('privacy.toc.use')}</a></li>
						<li><a href="#legal" class="text-muted-foreground hover:text-primary transition-colors">{$t('privacy.toc.legal')}</a></li>
						<li><a href="#spotify" class="text-muted-foreground hover:text-primary transition-colors">{$t('privacy.toc.spotify')}</a></li>
						<li><a href="#payments" class="text-muted-foreground hover:text-primary transition-colors">{$t('privacy.toc.payments')}</a></li>
						<li><a href="#cookies" class="text-muted-foreground hover:text-primary transition-colors">{$t('privacy.toc.cookies')}</a></li>
						<li><a href="#sharing" class="text-muted-foreground hover:text-primary transition-colors">{$t('privacy.toc.sharing')}</a></li>
						<li><a href="#storage" class="text-muted-foreground hover:text-primary transition-colors">{$t('privacy.toc.storage')}</a></li>
						<li><a href="#retention" class="text-muted-foreground hover:text-primary transition-colors">{$t('privacy.toc.retention')}</a></li>
						<li><a href="#rights" class="text-muted-foreground hover:text-primary transition-colors">{$t('privacy.toc.rights')}</a></li>
						<li><a href="#children" class="text-muted-foreground hover:text-primary transition-colors">{$t('privacy.toc.children')}</a></li>
						<li><a href="#transfers" class="text-muted-foreground hover:text-primary transition-colors">{$t('privacy.toc.transfers')}</a></li>
						<li><a href="#changes" class="text-muted-foreground hover:text-primary transition-colors">{$t('privacy.toc.changes')}</a></li>
						<li><a href="#contact" class="text-muted-foreground hover:text-primary transition-colors">{$t('privacy.toc.contact')}</a></li>
					</ol>
				</nav>

				<!-- Privacy Policy Content -->
				<div class="prose prose-neutral dark:prose-invert max-w-none">
					<!-- 1. Introduction -->
					<section id="intro" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('privacy.intro.title')}</h2>
						<p class="text-muted-foreground mb-3">{$t('privacy.intro.p1')}</p>
						<p class="text-muted-foreground">{$t('privacy.intro.p2')}</p>
					</section>

					<Separator class="my-8" />

					<!-- 2. Data Controller -->
					<section id="controller" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('privacy.controller.title')}</h2>
						<p class="text-muted-foreground mb-3">{$t('privacy.controller.p1')}</p>
						<p class="text-muted-foreground">{$t('privacy.controller.location')}</p>
					</section>

					<Separator class="my-8" />

					<!-- 3. Data We Collect -->
					<section id="collected" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('privacy.dataCollected.title')}</h2>
						<p class="text-muted-foreground mb-4">{$t('privacy.dataCollected.intro')}</p>
						
						<div class="space-y-4">
							<div class="p-4 rounded-lg bg-muted/30">
								<h3 class="font-medium mb-2">{$t('privacy.dataCollected.account.title')}</h3>
								<p class="text-sm text-muted-foreground">{$t('privacy.dataCollected.account.items')}</p>
							</div>
							
							<div class="p-4 rounded-lg bg-muted/30">
								<h3 class="font-medium mb-2">{$t('privacy.dataCollected.spotify.title')}</h3>
								<p class="text-sm text-muted-foreground">{$t('privacy.dataCollected.spotify.items')}</p>
							</div>
							
							<div class="p-4 rounded-lg bg-muted/30">
								<h3 class="font-medium mb-2">{$t('privacy.dataCollected.payment.title')}</h3>
								<p class="text-sm text-muted-foreground">{$t('privacy.dataCollected.payment.items')}</p>
							</div>
							
							<div class="p-4 rounded-lg bg-muted/30">
								<h3 class="font-medium mb-2">{$t('privacy.dataCollected.cookies.title')}</h3>
								<p class="text-sm text-muted-foreground">{$t('privacy.dataCollected.cookies.items')}</p>
							</div>
						</div>
					</section>

					<Separator class="my-8" />

					<!-- 4. How We Use Your Data -->
					<section id="use" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('privacy.howWeUse.title')}</h2>
						<p class="text-muted-foreground mb-4">{$t('privacy.howWeUse.intro')}</p>
						<ul class="list-disc list-inside space-y-2 text-muted-foreground">
							<li>{$t('privacy.howWeUse.item1')}</li>
							<li>{$t('privacy.howWeUse.item2')}</li>
							<li>{$t('privacy.howWeUse.item3')}</li>
							<li>{$t('privacy.howWeUse.item4')}</li>
							<li>{$t('privacy.howWeUse.item5')}</li>
							<li>{$t('privacy.howWeUse.item6')}</li>
							<li>{$t('privacy.howWeUse.item7')}</li>
						</ul>
					</section>

					<Separator class="my-8" />

					<!-- 5. Legal Basis for Processing -->
					<section id="legal" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('privacy.legalBasis.title')}</h2>
						<p class="text-muted-foreground mb-4">{$t('privacy.legalBasis.intro')}</p>
						
						<div class="space-y-4">
							<div class="border-l-4 border-primary pl-4">
								<h3 class="font-medium">{$t('privacy.legalBasis.contract.title')}</h3>
								<p class="text-sm text-muted-foreground">{$t('privacy.legalBasis.contract.description')}</p>
							</div>
							
							<div class="border-l-4 border-primary pl-4">
								<h3 class="font-medium">{$t('privacy.legalBasis.consent.title')}</h3>
								<p class="text-sm text-muted-foreground">{$t('privacy.legalBasis.consent.description')}</p>
							</div>
							
							<div class="border-l-4 border-primary pl-4">
								<h3 class="font-medium">{$t('privacy.legalBasis.legitimate.title')}</h3>
								<p class="text-sm text-muted-foreground">{$t('privacy.legalBasis.legitimate.description')}</p>
							</div>
							
							<div class="border-l-4 border-primary pl-4">
								<h3 class="font-medium">{$t('privacy.legalBasis.legal.title')}</h3>
								<p class="text-sm text-muted-foreground">{$t('privacy.legalBasis.legal.description')}</p>
							</div>
						</div>
					</section>

					<Separator class="my-8" />

					<!-- 6. Spotify Integration -->
					<section id="spotify" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('privacy.spotifyData.title')}</h2>
						<p class="text-muted-foreground mb-4">{$t('privacy.spotifyData.p1')}</p>
						<ul class="list-disc list-inside space-y-2 text-muted-foreground mb-4">
							<li>{$t('privacy.spotifyData.item1')}</li>
							<li>{$t('privacy.spotifyData.item2')}</li>
							<li>{$t('privacy.spotifyData.item3')}</li>
						</ul>
						<p class="text-muted-foreground mb-3">{$t('privacy.spotifyData.p2')}</p>
						<p class="text-muted-foreground">{$t('privacy.spotifyData.p3')}</p>
					</section>

					<Separator class="my-8" />

					<!-- 7. Payment Processing -->
					<section id="payments" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('privacy.payments.title')}</h2>
						<p class="text-muted-foreground mb-3">{$t('privacy.payments.p1')}</p>
						<p class="text-muted-foreground mb-3">{$t('privacy.payments.p2')}</p>
						<p class="text-muted-foreground">{$t('privacy.payments.p3')}</p>
					</section>

					<Separator class="my-8" />

					<!-- 8. Cookies -->
					<section id="cookies" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('privacy.cookies.title')}</h2>
						<p class="text-muted-foreground mb-4">{$t('privacy.cookies.intro')}</p>
						
					<div class="space-y-4 mb-4">
						<div class="p-4 rounded-lg bg-muted/30">
							<h3 class="font-medium mb-2">{$t('privacy.cookies.session.title')}</h3>
							<p class="text-sm text-muted-foreground">{$t('privacy.cookies.session.description')}</p>
						</div>
						
						<div class="p-4 rounded-lg bg-muted/30">
							<h3 class="font-medium mb-2">{$t('privacy.cookies.preferences.title')}</h3>
							<p class="text-sm text-muted-foreground">{$t('privacy.cookies.preferences.description')}</p>
						</div>

						<div class="p-4 rounded-lg bg-muted/30">
							<h3 class="font-medium mb-2">{$t('privacy.cookies.analytics.title')}</h3>
							<p class="text-sm text-muted-foreground">{$t('privacy.cookies.analytics.description')}</p>
						</div>
					</div>
						
						<p class="text-muted-foreground mb-3 font-medium">{$t('privacy.cookies.noTracking')}</p>
						<p class="text-muted-foreground">{$t('privacy.cookies.manage')}</p>
					</section>

					<Separator class="my-8" />

					<!-- 9. Data Sharing -->
					<section id="sharing" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('privacy.sharing.title')}</h2>
						<p class="text-muted-foreground mb-4">{$t('privacy.sharing.intro')}</p>
						
						<div class="space-y-3 mb-4">
							<div>
								<h3 class="font-medium">{$t('privacy.sharing.spotify.title')}</h3>
								<p class="text-sm text-muted-foreground">{$t('privacy.sharing.spotify.description')}</p>
							</div>
							
							<div>
								<h3 class="font-medium">{$t('privacy.sharing.stripe.title')}</h3>
								<p class="text-sm text-muted-foreground">{$t('privacy.sharing.stripe.description')}</p>
							</div>
							
						<div>
							<h3 class="font-medium">{$t('privacy.sharing.hosting.title')}</h3>
							<p class="text-sm text-muted-foreground">{$t('privacy.sharing.hosting.description')}</p>
						</div>
						
						<div>
							<h3 class="font-medium">{$t('privacy.sharing.google.title')}</h3>
							<p class="text-sm text-muted-foreground">{$t('privacy.sharing.google.description')}</p>
						</div>
					</div>
						
						<p class="text-muted-foreground font-medium">{$t('privacy.sharing.noSale')}</p>
					</section>

					<Separator class="my-8" />

					<!-- 10. Data Storage and Security -->
					<section id="storage" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('privacy.storage.title')}</h2>
						<p class="text-muted-foreground mb-4">{$t('privacy.storage.location')}</p>
						<p class="text-muted-foreground mb-4">{$t('privacy.storage.security')}</p>
						<ul class="list-disc list-inside space-y-2 text-muted-foreground mb-4">
							<li>{$t('privacy.storage.item1')}</li>
							<li>{$t('privacy.storage.item2')}</li>
							<li>{$t('privacy.storage.item3')}</li>
							<li>{$t('privacy.storage.item4')}</li>
						</ul>
						<p class="text-muted-foreground">{$t('privacy.storage.breach')}</p>
					</section>

					<Separator class="my-8" />

					<!-- 11. Data Retention -->
					<section id="retention" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('privacy.retention.title')}</h2>
						<p class="text-muted-foreground mb-3">{$t('privacy.retention.p1')}</p>
						<p class="text-muted-foreground mb-3"><strong class="text-foreground">{$t('privacy.labels.accountData')}</strong> {$t('privacy.retention.account')}</p>
						<p class="text-muted-foreground mb-3"><strong class="text-foreground">{$t('privacy.labels.deletion')}</strong> {$t('privacy.retention.deletion')}</p>
						<p class="text-muted-foreground"><strong class="text-foreground">{$t('privacy.labels.exceptions')}</strong> {$t('privacy.retention.exceptions')}</p>
					</section>

					<Separator class="my-8" />

					<!-- 12. Your Rights -->
					<section id="rights" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('privacy.rights.title')}</h2>
						<p class="text-muted-foreground mb-4">{$t('privacy.rights.intro')}</p>
						
						<div class="grid gap-3 md:grid-cols-2 mb-4">
							<div class="p-4 rounded-lg border">
								<h3 class="font-medium mb-1">{$t('privacy.rights.access.title')}</h3>
								<p class="text-sm text-muted-foreground">{$t('privacy.rights.access.description')}</p>
							</div>
							
							<div class="p-4 rounded-lg border">
								<h3 class="font-medium mb-1">{$t('privacy.rights.rectification.title')}</h3>
								<p class="text-sm text-muted-foreground">{$t('privacy.rights.rectification.description')}</p>
							</div>
							
							<div class="p-4 rounded-lg border">
								<h3 class="font-medium mb-1">{$t('privacy.rights.erasure.title')}</h3>
								<p class="text-sm text-muted-foreground">{$t('privacy.rights.erasure.description')}</p>
							</div>
							
							<div class="p-4 rounded-lg border">
								<h3 class="font-medium mb-1">{$t('privacy.rights.restriction.title')}</h3>
								<p class="text-sm text-muted-foreground">{$t('privacy.rights.restriction.description')}</p>
							</div>
							
							<div class="p-4 rounded-lg border">
								<h3 class="font-medium mb-1">{$t('privacy.rights.portability.title')}</h3>
								<p class="text-sm text-muted-foreground">{$t('privacy.rights.portability.description')}</p>
							</div>
							
							<div class="p-4 rounded-lg border">
								<h3 class="font-medium mb-1">{$t('privacy.rights.objection.title')}</h3>
								<p class="text-sm text-muted-foreground">{$t('privacy.rights.objection.description')}</p>
							</div>
							
							<div class="p-4 rounded-lg border md:col-span-2">
								<h3 class="font-medium mb-1">{$t('privacy.rights.withdraw.title')}</h3>
								<p class="text-sm text-muted-foreground">{$t('privacy.rights.withdraw.description')}</p>
							</div>
						</div>
						
						<p class="text-muted-foreground mb-3">{$t('privacy.rights.exercise')}</p>
						<p class="text-muted-foreground">{$t('privacy.rights.complaint')}</p>
					</section>

					<Separator class="my-8" />

					<!-- 13. Children's Privacy -->
					<section id="children" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('privacy.children.title')}</h2>
						<p class="text-muted-foreground mb-3">{$t('privacy.children.p1')}</p>
						<p class="text-muted-foreground">{$t('privacy.children.p2')}</p>
					</section>

					<Separator class="my-8" />

					<!-- 14. International Transfers -->
					<section id="transfers" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('privacy.transfers.title')}</h2>
						<p class="text-muted-foreground mb-3">{$t('privacy.transfers.p1')}</p>
						<p class="text-muted-foreground">{$t('privacy.transfers.p2')}</p>
					</section>

					<Separator class="my-8" />

					<!-- 15. Changes to Policy -->
					<section id="changes" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('privacy.changes.title')}</h2>
						<p class="text-muted-foreground mb-3">{$t('privacy.changes.p1')}</p>
						<p class="text-muted-foreground">{$t('privacy.changes.p2')}</p>
					</section>

					<Separator class="my-8" />

					<!-- 16. Contact -->
					<section id="contact" class="scroll-mt-20 mb-10">
						<h2 class="text-xl font-semibold mb-4">{$t('privacy.contact.title')}</h2>
						<p class="text-muted-foreground mb-4">{$t('privacy.contact.p1')}</p>
						<Button href="/contact">{$t('privacy.contact.linkText')}</Button>
					</section>
				</div>
			</div>
		</div>
	</main>

	<Footer />
</div>
