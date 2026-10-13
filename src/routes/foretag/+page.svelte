<script lang="ts">
	import { t } from '$lib/i18n';
	import { toast } from 'svelte-sonner';
	import { translateError } from '$lib/utils/translate-error';
	import { sendContactMessage } from '$lib/api/contact';
	import { trackContactFormSubmit } from '$lib/analytics';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import * as Card from '$lib/components/ui/card';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import { SEO, JsonLd } from '$lib/components/seo';
	import {
		Sparkles,
		Smartphone,
		Presentation,
		Handshake,
		CheckCircle,
		Building2,
		PartyPopper,
		Briefcase,
		Users,
		Mic,
		GraduationCap
	} from '@lucide/svelte';

	const SITE_URL = 'https://www.quizlas.se';
	// The contact API accepts 2000 characters; leave room for the structured header.
	const MAX_DETAILS = 1500;

	let company = $state('');
	let name = $state('');
	let email = $state('');
	let phone = $state('');
	let eventDate = $state('');
	let participants = $state('');
	let details = $state('');
	let honeypot = $state(''); // Hidden field for bot detection
	let isSubmitting = $state(false);
	let isSuccess = $state(false);

	const occasions = [
		{ key: 'kickoff', icon: Briefcase },
		{ key: 'afterWork', icon: PartyPopper },
		{ key: 'christmas', icon: Sparkles },
		{ key: 'conference', icon: Presentation },
		{ key: 'customerEvent', icon: Handshake },
		{ key: 'schools', icon: GraduationCap }
	] as const;

	const features = [
		{ key: 'tailored', icon: Sparkles },
		{ key: 'phones', icon: Smartphone },
		{ key: 'hosting', icon: Mic },
		{ key: 'help', icon: Users }
	] as const;

	function buildMessage(): string {
		const lines = [
			'[Företagsförfrågan]',
			`Företag: ${company.trim()}`,
			`Namn: ${name.trim()}`,
			phone.trim() ? `Telefon: ${phone.trim()}` : null,
			eventDate ? `Datum: ${eventDate}` : null,
			participants ? `Deltagare: ${participants}` : null,
			'',
			details.trim()
		];
		return lines.filter((line) => line !== null).join('\n');
	}

	async function handleSubmit(e: Event) {
		e.preventDefault();
		if (isSubmitting) return;
		isSubmitting = true;

		const result = await sendContactMessage({
			email: email.trim(),
			message: buildMessage(),
			website: honeypot
		});

		isSubmitting = false;
		if (result.success) {
			isSuccess = true;
			trackContactFormSubmit();
			toast.success($t('business.form.success'));
		} else {
			toast.error($t('business.form.error'), { description: translateError(result.error) });
		}
	}

	const serviceSchema = {
		'@type': 'Service',
		name: 'Musikquiz för företag och evenemang',
		serviceType: 'Musikquiz för företagsevent',
		provider: { '@type': 'Organization', name: 'Quizlas', url: SITE_URL },
		areaServed: { '@type': 'Country', name: 'Sverige' },
		url: `${SITE_URL}/foretag`
	};

	const breadcrumbSchema = {
		'@type': 'BreadcrumbList',
		itemListElement: [
			{ '@type': 'ListItem', position: 1, name: 'Hem', item: SITE_URL },
			{ '@type': 'ListItem', position: 2, name: 'För företag', item: `${SITE_URL}/foretag` }
		]
	};
</script>

<SEO title={$t('business.seo.title')} description={$t('business.seo.description')} url="/foretag" />
<JsonLd schema={serviceSchema} />
<JsonLd schema={breadcrumbSchema} />

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main id="main-content" class="flex-1">
		<!-- Hero -->
		<section class="hero-glow border-b">
			<div class="container flex flex-col items-center gap-6 py-16 text-center md:py-24">
				<span class="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
					<Building2 class="h-4 w-4" aria-hidden="true" />
					{$t('business.hero.eyebrow')}
				</span>
				<h1 class="max-w-3xl text-3xl font-bold tracking-tight md:text-5xl">{$t('business.hero.title')}</h1>
				<p class="max-w-2xl text-lg text-muted-foreground">{$t('business.hero.lead')}</p>
				<div class="flex flex-col gap-3 sm:flex-row">
					<Button size="lg" href="#offert">{$t('business.hero.cta')}</Button>
					<Button size="lg" variant="outline" href="/register">{$t('business.hero.secondary')}</Button>
				</div>
			</div>
		</section>

		<!-- Occasions -->
		<section class="container py-12 md:py-16" aria-labelledby="occasions-title">
			<h2 id="occasions-title" class="mb-8 text-center text-2xl font-bold tracking-tight md:text-3xl">
				{$t('business.occasions.title')}
			</h2>
			<ul class="mx-auto grid max-w-4xl grid-cols-2 gap-3 md:grid-cols-3">
				{#each occasions as occasion (occasion.key)}
					<li class="flex items-center gap-3 rounded-xl border p-4">
						<occasion.icon class="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
						<span class="font-medium">{$t(`business.occasions.${occasion.key}`)}</span>
					</li>
				{/each}
			</ul>
		</section>

		<!-- What's included -->
		<section class="border-t bg-muted/30" aria-labelledby="included-title">
			<div class="container py-12 md:py-16">
				<h2 id="included-title" class="mb-8 text-center text-2xl font-bold tracking-tight md:text-3xl">
					{$t('business.included.title')}
				</h2>
				<div class="mx-auto grid max-w-5xl gap-6 md:grid-cols-2">
					{#each features as feature (feature.key)}
						<Card.Root>
							<Card.Header>
								<div class="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
									<feature.icon class="h-5 w-5 text-primary" aria-hidden="true" />
								</div>
								<Card.Title>{$t(`business.included.${feature.key}.title`)}</Card.Title>
							</Card.Header>
							<Card.Content class="text-muted-foreground">
								{$t(`business.included.${feature.key}.body`)}
							</Card.Content>
						</Card.Root>
					{/each}
				</div>
			</div>
		</section>

		<!-- How it works -->
		<section class="container py-12 md:py-16" aria-labelledby="steps-title">
			<h2 id="steps-title" class="mb-8 text-center text-2xl font-bold tracking-tight md:text-3xl">
				{$t('business.steps.title')}
			</h2>
			<ol class="mx-auto grid max-w-4xl gap-6 md:grid-cols-3">
				{#each [1, 2, 3] as step (step)}
					<li class="text-center">
						<div
							class="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground"
							aria-hidden="true"
						>
							{step}
						</div>
						<p class="font-semibold">{$t(`business.steps.step${step}.title`)}</p>
						<p class="mt-1 text-sm text-muted-foreground">{$t(`business.steps.step${step}.body`)}</p>
					</li>
				{/each}
			</ol>
		</section>

		<!-- Inquiry form -->
		<section id="offert" class="scroll-mt-20 border-t bg-muted/30" aria-labelledby="form-title">
			<div class="container py-12 md:py-16">
				<Card.Root class="mx-auto max-w-2xl">
					<Card.Header>
						<Card.Title id="form-title" class="text-2xl">{$t('business.form.title')}</Card.Title>
						<Card.Description>{$t('business.form.description')}</Card.Description>
					</Card.Header>
					<Card.Content>
						{#if isSuccess}
							<div class="flex flex-col items-center gap-3 py-8 text-center" role="status">
								<CheckCircle class="h-12 w-12 text-primary" aria-hidden="true" />
								<p class="text-lg font-semibold">{$t('business.form.successTitle')}</p>
								<p class="text-muted-foreground">{$t('business.form.successBody')}</p>
							</div>
						{:else}
							<form class="grid gap-4 sm:grid-cols-2" onsubmit={handleSubmit}>
								<div class="space-y-2">
									<Label for="b-company">{$t('business.form.company')}</Label>
									<Input id="b-company" bind:value={company} required maxlength={100} autocomplete="organization" />
								</div>
								<div class="space-y-2">
									<Label for="b-name">{$t('business.form.name')}</Label>
									<Input id="b-name" bind:value={name} required maxlength={100} autocomplete="name" />
								</div>
								<div class="space-y-2">
									<Label for="b-email">{$t('business.form.email')}</Label>
									<Input id="b-email" type="email" bind:value={email} required maxlength={254} autocomplete="email" />
								</div>
								<div class="space-y-2">
									<Label for="b-phone">{$t('business.form.phone')}</Label>
									<Input id="b-phone" type="tel" bind:value={phone} maxlength={30} autocomplete="tel" />
								</div>
								<div class="space-y-2">
									<Label for="b-date">{$t('business.form.date')}</Label>
									<Input id="b-date" type="date" bind:value={eventDate} />
								</div>
								<div class="space-y-2">
									<Label for="b-participants">{$t('business.form.participants')}</Label>
									<Input id="b-participants" type="number" min={1} max={10000} bind:value={participants} />
								</div>
								<div class="space-y-2 sm:col-span-2">
									<Label for="b-details">{$t('business.form.details')}</Label>
									<Textarea
										id="b-details"
										bind:value={details}
										required
										rows={5}
										maxlength={MAX_DETAILS}
										placeholder={$t('business.form.detailsPlaceholder')}
									/>
									<p class="text-right text-xs text-muted-foreground">{details.length}/{MAX_DETAILS}</p>
								</div>

								<!-- Honeypot: hidden from people, often filled in by bots -->
								<div class="absolute -left-[9999px]" aria-hidden="true">
									<label for="b-website">Website</label>
									<input id="b-website" type="text" name="website" tabindex={-1} autocomplete="off" bind:value={honeypot} />
								</div>

								<div class="sm:col-span-2">
									<Button type="submit" size="lg" class="w-full" disabled={isSubmitting}>
										{isSubmitting ? $t('business.form.sending') : $t('business.form.submit')}
									</Button>
									<p class="mt-3 text-center text-xs text-muted-foreground">
										{$t('business.form.privacyNote')}
										<a href="/privacy" class="underline hover:text-primary">{$t('business.form.privacyLink')}</a>
									</p>
								</div>
							</form>
						{/if}
					</Card.Content>
				</Card.Root>
			</div>
		</section>
	</main>

	<Footer />
</div>
