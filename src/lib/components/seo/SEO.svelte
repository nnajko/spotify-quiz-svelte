<script lang="ts">
	const SITE_URL = 'https://www.quizlas.se';
	const SITE_NAME = 'Quizlas';
	const TITLE_SUFFIX = ` | ${SITE_NAME}`;
	const DEFAULT_IMAGE = `${SITE_URL}/og-image.jpg`;

	interface Props {
		title: string;
		description: string;
		url?: string;
		image?: string;
		type?: 'website' | 'article';
		noindex?: boolean;
	}

	let {
		title,
		description,
		url = SITE_URL,
		image = DEFAULT_IMAGE,
		type = 'website',
		noindex = false
	}: Props = $props();

	/**
	 * One title format across the site: "<page> | Quizlas". Existing titles end in " - Quizlas",
	 * " – Quizlas" or " | Quizlas"; titles that already lead with the brand are left alone.
	 */
	function normalizeTitle(raw: string): string {
		const base = raw.replace(/\s+[-–—|]\s+Quizlas\s*$/u, '').trim();
		if (base !== raw.trim()) return `${base}${TITLE_SUFFIX}`;
		return raw.includes(SITE_NAME) ? raw : `${raw}${TITLE_SUFFIX}`;
	}

	const fullTitle = $derived(normalizeTitle(title));
	// Ensure URL is absolute - use $derived for reactivity
	const canonicalUrl = $derived(url.startsWith('http') ? url : `${SITE_URL}${url}`);
	const imageUrl = $derived(image.startsWith('http') ? image : `${SITE_URL}${image}`);
</script>

<svelte:head>
	<title>{fullTitle}</title>
	<meta name="description" content={description} />

	{#if noindex}
		<!-- No canonical on noindex pages: a canonical pointing elsewhere contradicts noindex. -->
		<meta name="robots" content="noindex, nofollow" />
	{:else}
		<link rel="canonical" href={canonicalUrl} />
	{/if}

	<!-- Open Graph -->
	<meta property="og:type" content={type} />
	<meta property="og:site_name" content={SITE_NAME} />
	<meta property="og:title" content={fullTitle} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={canonicalUrl} />
	<meta property="og:image" content={imageUrl} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<!-- Content is served in Swedish; English is only a client-side switch on the same URL. -->
	<meta property="og:locale" content="sv_SE" />

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={fullTitle} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={imageUrl} />
</svelte:head>
