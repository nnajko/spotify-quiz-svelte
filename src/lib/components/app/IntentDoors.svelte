<script lang="ts">
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import { Headphones, Wand, Tv } from '@lucide/svelte';

	interface Props {
		/** Where "create" leads: /quizzes/new when signed in, /register otherwise. */
		createHref: string;
		/** Draws the eye to one door, e.g. "create" for a signed-in user without quizzes. */
		highlight?: 'solo' | 'create' | 'host';
		/** Where "host" leads: a signed-in user with quizzes picks one of their own. */
		hostHref?: string;
		/** Leaves out a door that something else on the page already offers. */
		omit?: 'solo' | 'create' | 'host';
	}

	let { createHref, highlight, hostHref = '/explore', omit }: Props = $props();

	const doors = $derived(
		[
			{ key: 'solo', icon: Headphones, href: '/explore' },
			{ key: 'create', icon: Wand, href: createHref },
			{ key: 'host', icon: Tv, href: hostHref }
		].filter((door) => door.key !== omit) as { key: 'solo' | 'create' | 'host'; icon: typeof Tv; href: string }[]
	);
</script>

<!-- The three ways to use Quizlas: play, create, host. Headings carry the search terms. -->
<div class="grid gap-4 {doors.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'}">
	{#each doors as door (door.key)}
		{@const primary = highlight === door.key}
		<article
			class="flex flex-col rounded-xl border bg-card p-5 shadow-sm {primary
				? 'border-primary/60 ring-1 ring-primary/30'
				: ''}"
		>
			<div class="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
				<door.icon class="h-5 w-5 text-primary" aria-hidden="true" />
			</div>
			<h3 class="text-lg font-bold leading-snug">{$t(`home.doors.${door.key}.title`)}</h3>
			<p class="mt-1.5 flex-1 text-sm text-muted-foreground">{$t(`home.doors.${door.key}.body`)}</p>
			<div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
				<Button href={door.href} variant={primary || (!highlight && door.key === 'create') ? 'default' : 'outline'} size="sm">
					{$t(`home.doors.${door.key}.cta`)}
				</Button>
				{#if door.key === 'solo'}
					<a href="/daily" class="text-sm font-medium text-primary hover:underline">{$t('home.doors.solo.daily')}</a>
					<a href="/quick-play" class="text-sm font-medium text-primary hover:underline">{$t('home.doors.solo.quickPlay')}</a>
				{:else if door.key === 'host'}
					<a href="/guide" class="text-sm font-medium text-primary hover:underline">{$t('home.doors.host.guide')}</a>
				{/if}
			</div>
		</article>
	{/each}
</div>
