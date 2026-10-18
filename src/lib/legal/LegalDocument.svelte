<script lang="ts">
	import { business, LEGAL_TEXTS_VERSION } from './business';
	import type { LegalDocumentContent, LegalLocale } from './types';

	interface Props {
		content: LegalDocumentContent;
		locale: LegalLocale;
	}

	let { content, locale }: Props = $props();

	const missing = $derived(locale === 'sv' ? '[saknas]' : '[missing]');

	function fill(text: string): string {
		return text
			.replaceAll(
				'{seller}',
				business.legalForm ? `${business.name} (${business.legalForm[locale]})` : business.name
			)
			.replaceAll('{email}', business.email ?? missing)
			.replaceAll('{address}', business.address ?? missing)
			.replaceAll('{orgNumber}', business.orgNumber ?? missing);
	}

	type Segment = { text: string; href?: string };

	// Splits "[label](href)" links out of plain text; only same-site paths and https URLs are allowed.
	function segments(text: string): Segment[] {
		const result: Segment[] = [];
		const pattern = /\[([^\]]+)\]\(((?:\/|https:\/\/)[^\s)]*)\)/g;
		let last = 0;
		for (const match of fill(text).matchAll(pattern)) {
			if (match.index > last) result.push({ text: fill(text).slice(last, match.index) });
			result.push({ text: match[1], href: match[2] });
			last = match.index + match[0].length;
		}
		const filled = fill(text);
		if (last < filled.length) result.push({ text: filled.slice(last) });
		return result;
	}

	const effectiveDate = $derived(
		new Date(LEGAL_TEXTS_VERSION).toLocaleDateString(locale === 'sv' ? 'sv-SE' : 'en-GB', {
			year: 'numeric',
			month: 'long',
			day: 'numeric'
		})
	);
</script>

{#snippet rich(text: string)}
	{#each segments(text) as segment, i (i)}
		{#if segment.href}
			<a
				href={segment.href}
				class="font-medium text-primary underline underline-offset-4 hover:no-underline"
				{...segment.href.startsWith('https://') ? { target: '_blank', rel: 'noopener noreferrer' } : {}}
				>{segment.text}</a
			>
		{:else}{segment.text}{/if}
	{/each}
{/snippet}

<article class="mx-auto max-w-3xl">
	<header class="mb-10">
		<h1 class="mb-3 text-3xl font-bold tracking-tight md:text-4xl">{content.title}</h1>
		<p class="text-sm text-muted-foreground">{content.lastUpdatedLabel} {effectiveDate}</p>
		{#if content.effectiveNote}
			<p class="mt-1 text-sm text-muted-foreground">{content.effectiveNote}</p>
		{/if}
		<p class="mt-6 text-lg leading-relaxed text-muted-foreground">{@render rich(content.intro)}</p>
	</header>

	<nav aria-labelledby="legal-toc" class="mb-12 rounded-lg bg-muted/50 p-6">
		<h2 id="legal-toc" class="mb-4 font-semibold">{content.tocTitle}</h2>
		<ol class="grid gap-2 text-sm md:grid-cols-2">
			{#each content.sections as section (section.id)}
				<li>
					<a href="#{section.id}" class="text-muted-foreground transition-colors hover:text-primary">{section.title}</a>
				</li>
			{/each}
		</ol>
	</nav>

	<div class="space-y-10">
		{#each content.sections as section (section.id)}
			<section id={section.id} class="scroll-mt-24">
				<h2 class="mb-4 text-xl font-semibold">{section.title}</h2>
				<div class="space-y-4 leading-relaxed text-muted-foreground">
					{#each section.blocks as block, i (i)}
						{#if 'p' in block}
							<p>{@render rich(block.p)}</p>
						{:else if 'ul' in block}
							<ul class="list-disc space-y-2 pl-6">
								{#each block.ul as item, j (j)}
									<li>{@render rich(item)}</li>
								{/each}
							</ul>
						{:else}
							<dl class="space-y-3">
								{#each block.dl.filter(([, d]) => (d !== '{orgNumber}' || business.orgNumber) && (d !== '{address}' || business.address)) as [term, description], j (j)}
									<div>
										<dt class="font-medium text-foreground">{term}</dt>
										<dd>{@render rich(description)}</dd>
									</div>
								{/each}
							</dl>
						{/if}
					{/each}
				</div>
			</section>
		{/each}
	</div>
</article>
