<script lang="ts">
	import { t, locale } from '$lib/i18n';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import { SEO } from '$lib/components/seo';
	import LegalDocument from '$lib/legal/LegalDocument.svelte';
	import { privacyContent } from '$lib/legal/privacy';

	const lang = $derived($locale?.startsWith('en') ? 'en' : 'sv');
</script>

<SEO title={$t('privacy.pageTitle')} description={$t('seo.privacy.description')} url="/privacy" />

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main id="main-content" class="flex-1">
		<div class="container py-12 md:py-16">
			<LegalDocument content={privacyContent[lang]} locale={lang} />
		</div>
	</main>

	<Footer />
</div>
