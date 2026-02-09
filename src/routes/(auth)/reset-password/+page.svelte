<script lang="ts">
	import { page } from '$app/state';
	import { t } from '$lib/i18n';
	import { translateError } from '$lib/utils/translate-error';
	import { resetPassword } from '$lib/api/auth';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import { KeyRound } from '@lucide/svelte';
	import { SEO } from '$lib/components/seo';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';

	let newPassword = $state('');
	let confirmPassword = $state('');
	let isSubmitting = $state(false);
	let isSuccess = $state(false);
	let error = $state('');

	const token = $derived(page.url.searchParams.get('token') ?? '');
	const localError = $derived.by(() => {
		if (newPassword && newPassword.length < 8) {
			return $t('auth.resetPassword.errors.passwordLength');
		}
		if (confirmPassword && newPassword !== confirmPassword) {
			return $t('auth.resetPassword.errors.passwordMismatch');
		}
		return '';
	});

	const canSubmit = $derived(
		newPassword.length >= 8 &&
		newPassword === confirmPassword &&
		!isSubmitting
	);

	async function handleSubmit(e: Event) {
		e.preventDefault();

		if (!token) {
			error = $t('auth.resetPassword.errors.missingToken');
			return;
		}

		isSubmitting = true;
		error = '';

		const result = await resetPassword({ token, newPassword });

		if (result.success) {
			isSuccess = true;
		} else {
			error = translateError(result.error);
		}

		isSubmitting = false;
	}
</script>

<SEO
	title={$t('auth.resetPassword.pageTitle')}
	description={$t('seo.resetPassword.description')}
	url="/reset-password"
/>

<div class="flex min-h-screen flex-col">
	<Navbar />
	<main class="flex flex-1 items-center justify-center px-4 py-8">
		<Card.Root class="w-full max-w-md">
			<Card.Header class="space-y-1 text-center">
				<div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary">
					<KeyRound class="h-6 w-6 text-primary-foreground" />
				</div>
				<Card.Title class="text-2xl font-bold">{$t('auth.resetPassword.title')}</Card.Title>
				<Card.Description>{$t('auth.resetPassword.description')}</Card.Description>
			</Card.Header>
			<Card.Content>
				{#if isSuccess}
					<div class="space-y-4">
						<div class="rounded-md bg-primary/10 p-4 text-sm text-primary">
							{$t('auth.resetPassword.success')}
						</div>
						<a href="/login" class="block">
							<Button class="w-full">
								{$t('auth.resetPassword.loginLink')}
							</Button>
						</a>
					</div>
				{:else if !token}
					<div class="space-y-4">
						<div role="alert" class="rounded-md bg-destructive/15 p-4 text-sm text-destructive">
							{$t('auth.resetPassword.errors.missingToken')}
						</div>
						<a href="/forgot-password" class="block">
							<Button variant="outline" class="w-full">
								{$t('auth.resetPassword.requestNewLink')}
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
							<Label for="newPassword">{$t('auth.resetPassword.newPassword')}</Label>
							<Input
								id="newPassword"
								type="password"
								placeholder={$t('auth.resetPassword.newPasswordPlaceholder')}
								bind:value={newPassword}
								required
								disabled={isSubmitting}
							/>
						</div>

						<div class="space-y-2">
							<Label for="confirmPassword">{$t('auth.resetPassword.confirmPassword')}</Label>
							<Input
								id="confirmPassword"
								type="password"
								placeholder={$t('auth.resetPassword.confirmPasswordPlaceholder')}
								bind:value={confirmPassword}
								required
								disabled={isSubmitting}
							/>
						</div>

						{#if localError}
							<p class="text-sm text-destructive">{localError}</p>
						{/if}

						<Button type="submit" class="w-full" disabled={!canSubmit}>
							{#if isSubmitting}
								{$t('auth.resetPassword.submitting')}
							{:else}
								{$t('auth.resetPassword.submit')}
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
