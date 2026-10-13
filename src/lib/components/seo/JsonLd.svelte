<script lang="ts">
	import { serializeJsonLd } from '$lib/utils/json-ld';

	interface Props {
		schema: Record<string, unknown>;
	}

	let { schema }: Props = $props();

	// Ensure @context is always present - use $derived for reactivity
	const schemaWithContext = $derived({
		'@context': 'https://schema.org',
		...schema
	});
</script>

<svelte:head>
	{@html `<script type="application/ld+json">${serializeJsonLd(schemaWithContext)}</script>`}
</svelte:head>
