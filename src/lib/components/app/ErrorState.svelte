<script lang="ts" module>
	export type ErrorKind = 'not-found' | 'network' | 'generic';

	/** Maps an API error code to the kind of error state to show. */
	export function errorKindFromCode(code: string | null | undefined): ErrorKind {
		if (!code) return 'generic';
		if (code === 'Network') return 'network';
		if (/NotFound$|\.NotFound|IdNotFound/i.test(code)) return 'not-found';
		return 'generic';
	}
</script>

<script lang="ts">
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import { SearchX, WifiOff, AlertCircle, RotateCw } from '@lucide/svelte';

	interface Props {
		kind?: ErrorKind;
		/** Overrides the default title for the kind. */
		title?: string;
		/** Extra explanation shown under the title. */
		message?: string | null;
		/** Shown as "Försök igen" for network/generic errors. */
		onRetry?: () => void;
		/** Secondary link; defaults to the home page. */
		backHref?: string;
		backLabel?: string;
		class?: string;
	}

	let {
		kind = 'generic',
		title,
		message,
		onRetry,
		backHref = '/',
		backLabel,
		class: className = ''
	}: Props = $props();

	const Icon = $derived(kind === 'not-found' ? SearchX : kind === 'network' ? WifiOff : AlertCircle);
	const heading = $derived(
		title ??
			(kind === 'not-found'
				? $t('ux.error.notFoundTitle')
				: kind === 'network'
					? $t('ux.error.networkTitle')
					: $t('ux.error.genericTitle'))
	);
	const body = $derived(message ?? (kind === 'network' ? $t('ux.error.networkMessage') : null));
</script>

<div role="alert" class="mx-auto flex max-w-md flex-col items-center px-4 py-12 text-center {className}">
	<div
		class="mb-4 flex h-14 w-14 items-center justify-center rounded-full {kind === 'not-found'
			? 'bg-muted text-muted-foreground'
			: 'bg-destructive/10 text-destructive'}"
	>
		<Icon class="h-7 w-7" aria-hidden="true" />
	</div>
	<h2 class="mb-2 text-xl font-semibold">{heading}</h2>
	{#if body}
		<p class="mb-6 text-muted-foreground">{body}</p>
	{/if}
	<div class="flex flex-wrap justify-center gap-3">
		{#if onRetry && kind !== 'not-found'}
			<Button onclick={onRetry} class="gap-2">
				<RotateCw class="h-4 w-4" aria-hidden="true" />
				{$t('ux.error.retry')}
			</Button>
		{/if}
		<Button href={backHref} variant={onRetry && kind !== 'not-found' ? 'outline' : 'default'}>
			{backLabel ?? $t('common.goHome')}
		</Button>
	</div>
</div>
