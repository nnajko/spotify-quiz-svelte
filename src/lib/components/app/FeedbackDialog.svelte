<script lang="ts">
	import ResponsiveDialog from '$lib/components/app/ResponsiveDialog.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import { t } from '$lib/i18n';
	import { toast } from 'svelte-sonner';
	import { page } from '$app/state';
	import { auth } from '$lib/stores/auth.svelte';
	import { feedback } from '$lib/stores/feedback.svelte';
	import { sendFeedback } from '$lib/api/feedback';
	import { trackEvent } from '$lib/analytics';
	import { translateError } from '$lib/utils/translate-error';
	import { LoaderCircle, MessageSquareHeart } from '@lucide/svelte';

	const MAX_LENGTH = 2000;

	/** 4 = 😍 … 1 = 🙁 (stored as a number; the emoji is just the face of it). */
	const RATINGS = [
		{ value: 4, emoji: '😍', key: 'feedback.ratings.love' },
		{ value: 3, emoji: '🙂', key: 'feedback.ratings.good' },
		{ value: 2, emoji: '😐', key: 'feedback.ratings.ok' },
		{ value: 1, emoji: '🙁', key: 'feedback.ratings.bad' }
	] as const;

	let rating = $state<number | null>(null);
	let message = $state('');
	let email = $state('');
	let website = $state('');
	let sending = $state(false);
	let error = $state<string | null>(null);

	const canSend = $derived(!sending && (message.trim().length > 0 || rating !== null) && message.length <= MAX_LENGTH);

	function reset() {
		rating = null;
		message = '';
		email = '';
		website = '';
		error = null;
	}

	function deviceKind(): 'mobile' | 'desktop' {
		return window.matchMedia('(pointer: coarse), (max-width: 639px)').matches ? 'mobile' : 'desktop';
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!canSend) return;
		sending = true;
		error = null;
		const result = await sendFeedback({
			message: message.trim() || undefined,
			rating: rating ?? undefined,
			email: auth.isAuthenticated ? undefined : email.trim() || undefined,
			// The path only: query strings can carry tokens, codes or email addresses
			pagePath: page.url.pathname,
			deviceKind: deviceKind(),
			website
		});
		sending = false;
		if (!result.success) {
			error = translateError(result.error);
			return;
		}
		trackEvent('feedback_sent', { rating: rating ?? 0, has_text: message.trim().length > 0 });
		toast.success($t('feedback.thanks'));
		feedback.open = false;
		reset();
	}
</script>

<ResponsiveDialog
	bind:open={feedback.open}
	class="sm:max-w-md"
	title={$t('feedback.title')}
	description={$t('feedback.description')}
>
	{#snippet titleIcon()}
		<MessageSquareHeart class="size-5 text-primary" aria-hidden="true" />
	{/snippet}
	<form class="space-y-5" onsubmit={submit} novalidate>
		<fieldset>
			<legend class="mb-2 text-sm font-medium">{$t('feedback.ratingLabel')}</legend>
			<div class="grid grid-cols-4 gap-2">
				{#each RATINGS as option (option.value)}
					<button
						type="button"
						class="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl border text-2xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring {rating === option.value
							? 'border-primary bg-primary/10'
							: 'hover:bg-muted'}"
						aria-pressed={rating === option.value}
						onclick={() => (rating = rating === option.value ? null : option.value)}
					>
						<span aria-hidden="true">{option.emoji}</span>
						<span class="text-xs text-muted-foreground">{$t(option.key)}</span>
					</button>
				{/each}
			</div>
		</fieldset>

		<div class="space-y-2">
			<Label for="feedback-message">{$t('feedback.messageLabel')}</Label>
			<Textarea
				id="feedback-message"
				bind:value={message}
				rows={4}
				maxlength={MAX_LENGTH}
				placeholder={$t('feedback.messagePlaceholder')}
			/>
			<p class="text-right text-xs text-muted-foreground">{message.length}/{MAX_LENGTH}</p>
		</div>

		{#if !auth.isAuthenticated}
			<div class="space-y-2">
				<Label for="feedback-email">{$t('feedback.emailLabel')}</Label>
				<Input id="feedback-email" type="email" autocomplete="email" bind:value={email} placeholder={$t('feedback.emailPlaceholder')} />
				<p class="text-xs text-muted-foreground">{$t('feedback.emailHint')}</p>
			</div>
		{/if}

		<!-- Honeypot: hidden from people, filled in by bots -->
		<div class="absolute -left-[9999px]" aria-hidden="true">
			<label for="feedback-website">Website</label>
			<input id="feedback-website" type="text" tabindex="-1" autocomplete="off" bind:value={website} />
		</div>

		{#if error}
			<p class="text-sm text-destructive" role="alert">{error}</p>
		{/if}

		<p class="text-xs text-muted-foreground">{$t('feedback.privacyNote')}</p>

		<div class="flex justify-end gap-2">
			<Button type="button" variant="ghost" onclick={() => (feedback.open = false)}>{$t('common.cancel')}</Button>
			<Button type="submit" disabled={!canSend}>
				{#if sending}<LoaderCircle class="mr-2 size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />{/if}
				{$t('feedback.send')}
			</Button>
		</div>
	</form>
</ResponsiveDialog>
