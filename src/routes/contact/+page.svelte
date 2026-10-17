<script lang="ts">
	import { t } from '$lib/i18n';
	import { toast } from 'svelte-sonner';
	import { translateError } from '$lib/utils/translate-error';
	import { sendContactMessage } from '$lib/api/contact';
	import { trackContactFormSubmit } from '$lib/analytics';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import * as Card from '$lib/components/ui/card';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import { Mail } from '@lucide/svelte';
	import { SEO } from '$lib/components/seo';

	let email = $state('');
	let message = $state('');
	let honeypot = $state(''); // Hidden field for bot detection
	let isSubmitting = $state(false);
	let isSuccess = $state(false);
	let error = $state<string | null>(null);

	const MAX_MESSAGE_LENGTH = 2000;
	let messageLength = $derived(message.length);

	async function handleSubmit(e: Event) {
		e.preventDefault();
		isSubmitting = true;
		error = null;

		const result = await sendContactMessage({
			email,
			message,
			website: honeypot // Honeypot field
		});

		if (result.success) {
			isSuccess = true;
			trackContactFormSubmit();
			toast.success($t('contact.success'), {
				description: $t('contact.successDescription')
			});
			// Reset form
			email = '';
			message = '';
		} else {
			error = translateError(result.error) || $t('contact.error');
		}

		isSubmitting = false;
	}
</script>

<SEO
	title={$t('contact.pageTitle')}
	description={$t('seo.contact.description')}
	url="/contact"
/>

<div class="flex min-h-screen flex-col">
	<Navbar />

	<main id="main-content" class="flex-1">
		<div class="container flex items-center justify-center py-16 md:py-24">
			<Card.Root class="w-full max-w-lg">
				<Card.Header class="space-y-1 text-center">
					<div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary">
						<Mail class="h-6 w-6 text-primary-foreground" />
					</div>
					<h1 class="leading-tight font-semibold text-2xl font-bold">{$t('contact.title')}</h1>
					<Card.Description>{$t('contact.description')}</Card.Description>
				</Card.Header>
				<Card.Content>
					{#if isSuccess}
						<div class="rounded-md bg-green-500/15 p-4 text-center text-green-600 dark:text-green-400">
							<p class="font-medium">{$t('contact.success')}</p>
							<p class="mt-1 text-sm">{$t('contact.successDescription')}</p>
						</div>
					{:else}
						<form onsubmit={handleSubmit} class="space-y-4">
						{#if error}
							<div role="alert" class="rounded-md bg-destructive/15 p-3 text-sm text-destructive">
								{error}
							</div>
						{/if}

							<div class="space-y-2">
								<Label for="email">{$t('contact.email')}</Label>
								<Input
									id="email"
									type="email"
									placeholder={$t('contact.emailPlaceholder')}
									bind:value={email}
									required
									disabled={isSubmitting}
								/>
							</div>

							<div class="space-y-2">
								<Label for="message">{$t('contact.message')}</Label>
								<Textarea
									id="message"
									placeholder={$t('contact.messagePlaceholder')}
									bind:value={message}
									required
									disabled={isSubmitting}
									rows={6}
									maxlength={MAX_MESSAGE_LENGTH}
									class="resize-none"
								/>
								<p class="text-xs text-muted-foreground text-right">
									{messageLength}/{MAX_MESSAGE_LENGTH}
								</p>
							</div>

							<!-- Honeypot field - hidden from users, bots will fill it -->
							<div class="absolute -left-[9999px]" aria-hidden="true">
								<Label for="website">Website</Label>
								<Input
									id="website"
									type="text"
									name="website"
									tabindex={-1}
									autocomplete="off"
									bind:value={honeypot}
								/>
							</div>

							<Button type="submit" class="w-full" disabled={isSubmitting}>
								{#if isSubmitting}
									{$t('contact.submitting')}
								{:else}
									{$t('contact.submit')}
								{/if}
							</Button>
						</form>
					{/if}
				</Card.Content>
			</Card.Root>
		</div>
	</main>

	<Footer />
</div>
