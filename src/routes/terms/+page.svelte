<script lang="ts">
	import { t, locale } from '$lib/i18n';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import { SEO } from '$lib/components/seo';
	import LegalDocument from '$lib/legal/LegalDocument.svelte';
	import { termsContent } from '$lib/legal/terms';

	const lang = $derived($locale?.startsWith('en') ? 'en' : 'sv');
</script>

<SEO title={$t('terms.pageTitle')} description={$t('seo.terms.description')} url="/terms" />

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main id="main-content" class="flex-1">
		<div class="container py-12 md:py-16">
			<LegalDocument content={termsContent[lang]} locale={lang} />
		</div>
	</main>

	<Footer />
</div>
