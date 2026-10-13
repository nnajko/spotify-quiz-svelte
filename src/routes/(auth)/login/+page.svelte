<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { safeRedirect } from '$lib/utils/redirect';
	import { auth } from '$lib/stores/auth.svelte';
	import { t } from '$lib/i18n';
	import { trackLogin } from '$lib/analytics';
	import { resendVerificationEmail } from '$lib/api/auth';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import { Music } from '@lucide/svelte';
	import { SEO } from '$lib/components/seo';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import GoogleSignInButton from '$lib/components/app/GoogleSignInButton.svelte';

	const redirectTo = $derived(safeRedirect(page.url.searchParams.get('redirectTo')));
	const registerHref = $derived(
		page.url.searchParams.get('redirectTo')
			? `/register?redirectTo=${encodeURIComponent(redirectTo)}`
			: '/register'
	);

	// Prefilled after email verification (see verify-email page)
	let email = $state(page.url.searchParams.get('email') ?? '');
	let password = $state('');
	let isSubmitting = $state(false);
	let isResendingVerification = $state(false);
	let verificationResent = $state(false);

	const isEmailNotVerified = $derived(auth.errorCode === 'User.EmailNotVerified');

	async function handleSubmit(e: Event) {
		e.preventDefault();
		isSubmitting = true;
		verificationResent = false;
		auth.clearError();

		const success = await auth.login({ email, password });

		if (success) {
			trackLogin();
			goto(redirectTo);
		}

		isSubmitting = false;
	}

	async function handleResendVerification() {
		if (!email || isResendingVerification) return;
		isResendingVerification = true;

		await resendVerificationEmail({ email });

		verificationResent = true;
		isResendingVerification = false;
	}
</script>

<SEO
	title={$t('auth.login.pageTitle')}
	description={$t('seo.login.description')}
	url="/login"
/>

<div class="flex min-h-screen flex-col">
	<Navbar />
	<main id="main-content" class="flex flex-1 items-center justify-center px-4 py-8">
		<Card.Root class="w-full max-w-md">
			<Card.Header class="space-y-1 text-center">
				<div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary">
					<Music class="h-6 w-6 text-primary-foreground" />
				</div>
				<Card.Title class="text-2xl font-bold">{$t('auth.login.title')}</Card.Title>
				<Card.Description>{$t('auth.login.description')}</Card.Description>
			</Card.Header>
			<Card.Content>
				<form onsubmit={handleSubmit} class="space-y-4">
				{#if auth.error}
					<div role="alert" class="rounded-md bg-destructive/15 p-3 text-sm text-destructive">
						{#if isEmailNotVerified}
							{$t('auth.login.emailNotVerified')}
						{:else}
							{auth.error}
						{/if}
					</div>
					{#if isEmailNotVerified}
						{#if verificationResent}
							<div class="rounded-md bg-primary/10 p-3 text-sm text-primary">
								{$t('auth.checkEmail.resendSuccess')}
							</div>
						{:else}
							<Button
								variant="outline"
								size="sm"
								class="w-full"
								onclick={handleResendVerification}
								disabled={isResendingVerification}
							>
								{#if isResendingVerification}
									{$t('auth.checkEmail.resending')}
								{:else}
									{$t('auth.login.resendVerification')}
								{/if}
							</Button>
						{/if}
					{/if}
				{/if}

					<div class="space-y-2">
						<Label for="email">{$t('auth.login.email')}</Label>
						<Input
							id="email"
							type="email"
							placeholder={$t('auth.login.emailPlaceholder')}
							bind:value={email}
							required
							disabled={isSubmitting}
						/>
					</div>

				<div class="space-y-2">
					<div class="flex items-center justify-between">
						<Label for="password">{$t('auth.login.password')}</Label>
						<a href="/forgot-password" class="text-sm font-medium text-primary hover:underline">
							{$t('auth.login.forgotPassword')}
						</a>
					</div>
					<Input
						id="password"
						type="password"
						placeholder={$t('auth.login.passwordPlaceholder')}
						bind:value={password}
						required
						disabled={isSubmitting}
					/>
				</div>

				<Button type="submit" class="w-full" disabled={isSubmitting}>
						{#if isSubmitting}
							{$t('auth.login.submitting')}
						{:else}
							{$t('auth.login.submit')}
						{/if}
					</Button>
				</form>

				<div class="mt-6">
					<GoogleSignInButton
						context="signin"
						onSuccess={() => {
							trackLogin();
							goto(redirectTo);
						}}
					/>
				</div>
			</Card.Content>
			<Card.Footer class="flex justify-center">
				<p class="text-sm text-muted-foreground">
					{$t('auth.login.noAccount')}
					<a href={registerHref} class="font-medium text-primary hover:underline">{$t('auth.login.signUp')}</a>
				</p>
			</Card.Footer>
		</Card.Root>
	</main>
	<Footer />
</div>
