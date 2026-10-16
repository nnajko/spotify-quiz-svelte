<script lang="ts">
	import ResponsiveDialog from '$lib/components/app/ResponsiveDialog.svelte';
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { normalizeTvCode, TV_CODE_PATTERN } from '$lib/live/tv';
	import type { TvStatus } from '$lib/types/tv';
	import { CheckCircle2, Loader2, Tv, Unlink, WifiOff } from '@lucide/svelte';

	interface Props {
		open: boolean;
		status: TvStatus;
		/** Pairs the TV showing this code; resolves to an i18n error key, or null on success. */
		onPair: (code: string) => Promise<string | null>;
		onUnpair: () => void;
	}

	let { open = $bindable(), status, onPair, onUnpair }: Props = $props();

	let code = $state('');
	let busy = $state(false);
	let errorKey = $state<string | null>(null);

	const valid = $derived(TV_CODE_PATTERN.test(code));
	const tvUrl = $derived(typeof window !== 'undefined' ? `${window.location.host}/tv` : 'quizlas.se/tv');

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!valid || busy) return;
		busy = true;
		errorKey = await onPair(code);
		busy = false;
		if (!errorKey) code = '';
	}
</script>

<ResponsiveDialog bind:open class="sm:max-w-md" title={$t('tv.dialog.title')} description={$t('tv.dialog.description', { values: { url: tvUrl } })}>
	{#snippet titleIcon()}
		<Tv class="size-5 text-primary" />
	{/snippet}
	<div class="space-y-4">
		{#if status.paired}
			<div
				class="flex items-center gap-2 rounded-lg border p-3 text-sm {status.connected ? 'border-primary/30 bg-primary/5' : 'border-destructive/30 bg-destructive/5'}"
				role="status"
			>
				{#if status.connected}
					<CheckCircle2 class="size-4 shrink-0 text-primary" />
					<span>{$t('tv.dialog.connected')}</span>
				{:else}
					<WifiOff class="size-4 shrink-0 text-destructive" />
					<span>{$t('tv.dialog.disconnected')}</span>
				{/if}
			</div>
		{/if}

		<ol class="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
			<li>{$t('tv.dialog.step1', { values: { url: tvUrl } })}</li>
			<li>{$t('tv.dialog.step2')}</li>
		</ol>

		<form class="space-y-2" onsubmit={submit}>
			<Label for="tv-code">{status.paired ? $t('tv.dialog.replaceLabel') : $t('tv.dialog.codeLabel')}</Label>
			<div class="flex gap-2">
				<Input
					id="tv-code"
					value={code}
					oninput={(e) => {
						code = normalizeTvCode(e.currentTarget.value);
						errorKey = null;
					}}
					maxlength={7}
					autocomplete="off"
					autocapitalize="characters"
					spellcheck={false}
					placeholder="ABC234"
					class="h-12 font-mono text-xl uppercase tracking-[0.3em]"
					aria-invalid={errorKey ? true : undefined}
					aria-describedby={errorKey ? 'tv-code-error' : undefined}
				/>
				<Button type="submit" class="h-12 px-6" disabled={!valid || busy}>
					{#if busy}<Loader2 class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />{/if}
					{$t('tv.dialog.pair')}
				</Button>
			</div>
			{#if errorKey}
				<p id="tv-code-error" class="text-sm text-destructive" role="alert">{$t(errorKey)}</p>
			{/if}
		</form>
		<p class="text-xs text-muted-foreground">{$t('tv.dialog.controllerHint')}</p>
	</div>
	{#snippet footer()}
		{#if status.paired}
			<Button variant="outline" onclick={onUnpair}>
				<Unlink class="mr-2 size-4" />
				{$t('tv.dialog.unpair')}
			</Button>
		{:else}
			<span></span>
		{/if}
		<Button onclick={() => (open = false)}>{$t('common.close')}</Button>
	{/snippet}
</ResponsiveDialog>
