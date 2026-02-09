<script lang="ts">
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
	{@html `<script type="application/ld+json">${JSON.stringify(schemaWithContext)}</script>`}
</svelte:head>
