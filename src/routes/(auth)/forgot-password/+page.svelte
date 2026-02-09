<script lang="ts">
	import { t } from '$lib/i18n';
	import { translateError } from '$lib/utils/translate-error';
	import { forgotPassword } from '$lib/api/auth';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import { Mail } from '@lucide/svelte';
	import { SEO } from '$lib/components/seo';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';

	let email = $state('');
	let isSubmitting = $state(false);
	let isSuccess = $state(false);
	let error = $state('');

	async function handleSubmit(e: Event) {
		e.preventDefault();
		isSubmitting = true;
		error = '';

		const result = await forgotPassword({ email });

		if (result.success) {
			isSuccess = true;
		} else {
			error = translateError(result.error);
		}

		isSubmitting = false;
	}
</script>

<SEO
	title={$t('auth.forgotPassword.pageTitle')}
	description={$t('seo.forgotPassword.description')}
	url="/forgot-password"
/>

<div class="flex min-h-screen flex-col">
	<Navbar />
	<main class="flex flex-1 items-center justify-center px-4 py-8">
		<Card.Root class="w-full max-w-md">
			<Card.Header class="space-y-1 text-center">
				<div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary">
					<Mail class="h-6 w-6 text-primary-foreground" />
				</div>
				<Card.Title class="text-2xl font-bold">{$t('auth.forgotPassword.title')}</Card.Title>
				<Card.Description>{$t('auth.forgotPassword.description')}</Card.Description>
			</Card.Header>
			<Card.Content>
				{#if isSuccess}
					<div class="space-y-4">
						<div class="rounded-md bg-primary/10 p-4 text-sm text-primary">
							{$t('auth.forgotPassword.success')}
						</div>
						<a href="/login" class="block">
							<Button variant="outline" class="w-full">
								{$t('auth.forgotPassword.backToLogin')}
							</Button>
						</a>
					</div>
				{:else}
					<form onsubmit={handleSubmit} class="space-y-4">
						{#if error}
							<div role="alert" class="rounded-md bg-destructive/15 p-3 text-sm text-destructive">
								{error}
							</div>
						{/if}

						<div class="space-y-2">
							<Label for="email">{$t('auth.forgotPassword.email')}</Label>
							<Input
								id="email"
								type="email"
								placeholder={$t('auth.forgotPassword.emailPlaceholder')}
								bind:value={email}
								required
								disabled={isSubmitting}
							/>
						</div>

						<Button type="submit" class="w-full" disabled={isSubmitting}>
							{#if isSubmitting}
								{$t('auth.forgotPassword.submitting')}
							{:else}
								{$t('auth.forgotPassword.submit')}
							{/if}
						</Button>
					</form>

					<div class="mt-4 text-center">
						<a href="/login" class="text-sm font-medium text-primary hover:underline">
							{$t('auth.forgotPassword.backToLogin')}
						</a>
					</div>
				{/if}
			</Card.Content>
		</Card.Root>
	</main>
	<Footer />
</div>
