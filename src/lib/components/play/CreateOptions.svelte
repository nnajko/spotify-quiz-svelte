<script lang="ts">
	import { t } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import { trackFunnel } from '$lib/analytics';
	import { registerUrl } from '$lib/utils/redirect';
	import ChoiceCard from './ChoiceCard.svelte';
	import { Lightbulb, ListMusic, PartyPopper } from '@lucide/svelte';

	/** The three ways to make your own quiz: /skapa and the top of the dashboard. */
	interface Props {
		compact?: boolean;
	}

	let { compact = false }: Props = $props();

	const OPTIONS = [
		{ key: 'music', icon: ListMusic, path: '/quizzes/new' },
		{ key: 'trivia', icon: Lightbulb, path: '/quizzes/new?kind=trivia' },
		{ key: 'party', icon: PartyPopper, path: '/party?own=1' }
	] as const;

	// Creating needs an account: signed-out visitors register first and come back to the same choice
	const href = (path: string) => (auth.isAuthenticated ? path : registerUrl(path));
</script>

<div class="grid gap-4 {compact ? 'md:grid-cols-3' : ''}">
	{#each OPTIONS as option (option.key)}
		<ChoiceCard
			href={href(option.path)}
			icon={option.icon}
			title={$t(`createHub.options.${option.key}.title`)}
			description={$t(`createHub.options.${option.key}.description`)}
			badge={$t(`createHub.options.${option.key}.price`)}
			note={compact ? null : $t(`createHub.options.${option.key}.how`)}
			{compact}
			onclick={() => trackFunnel('create_hub_pick', { option: option.key, signed_in: auth.isAuthenticated })}
		/>
	{/each}
</div>
