<script lang="ts">
	const SITE_URL = 'https://www.quizlas.se';
	const SITE_NAME = 'Quizlas';
	const DEFAULT_IMAGE = `${SITE_URL}/og-image.png`;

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

	// Ensure URL is absolute - use $derived for reactivity
	const canonicalUrl = $derived(url.startsWith('http') ? url : `${SITE_URL}${url}`);
	const imageUrl = $derived(image.startsWith('http') ? image : `${SITE_URL}${image}`);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={canonicalUrl} />

	{#if noindex}
		<meta name="robots" content="noindex, nofollow" />
	{/if}

	<!-- Open Graph -->
	<meta property="og:type" content={type} />
	<meta property="og:site_name" content={SITE_NAME} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={canonicalUrl} />
	<meta property="og:image" content={imageUrl} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:locale" content="sv_SE" />
	<meta property="og:locale:alternate" content="en_US" />

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={imageUrl} />


</svelte:head>
