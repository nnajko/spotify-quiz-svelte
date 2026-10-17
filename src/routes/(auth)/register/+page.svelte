<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { safeRedirect, rememberPendingEmail } from '$lib/utils/redirect';
	import { Gift } from '@lucide/svelte';
	import Logo from '$lib/components/brand/Logo.svelte';
	import { auth } from '$lib/stores/auth.svelte';
	import { t } from '$lib/i18n';
	import { trackSignUp, trackFunnel, captureSignupSource, signupSourceParams, type SignupSource } from '$lib/analytics';
	import { onMount } from 'svelte';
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
	const loginHref = $derived(
		page.url.searchParams.get('redirectTo') ? `/login?redirectTo=${encodeURIComponent(redirectTo)}` : '/login'
	);

	let email = $state('');
	let firstName = $state('');
	let lastName = $state('');
	let password = $state('');
	let confirmPassword = $state('');
	let honeypot = $state(''); // Hidden field for bot detection
	let isSubmitting = $state(false);
	let localError = $state<string | null>(null);

	async function handleSubmit(e: Event) {
		e.preventDefault();
		localError = null;
		auth.clearError();

		if (password !== confirmPassword) {
			localError = $t('auth.register.errors.passwordMismatch');
			return;
		}

		if (password.length < 8) {
			localError = $t('auth.register.errors.passwordLength');
			return;
		}

		isSubmitting = true;

		const success = await auth.register({ email, firstName, lastName, password, website: honeypot });
		if (success) rememberPendingEmail(email);

		if (success) {
			trackSignUp();
			trackFunnel('signup_complete', { method: 'email', ...signupSourceParams(signupSource) });
			goto(`/check-email?email=${encodeURIComponent(email)}`);
		}

		isSubmitting = false;
	}

	const displayError = $derived(localError || auth.error);

	// Attribution for links like /register?ref=live (quiz-night guests)
	let signupSource: SignupSource | null = null;

	onMount(() => {
		signupSource = captureSignupSource(page.url.searchParams.get('ref'));
		trackFunnel('signup_start', signupSourceParams(signupSource));
	});
</script>

<SEO
	title={$t('auth.register.pageTitle')}
	description={$t('seo.register.description')}
	url="/register"
/>

<div class="flex min-h-screen flex-col">
	<Navbar />
	<main id="main-content" class="flex flex-1 items-center justify-center px-4 py-8">
		<Card.Root class="w-full max-w-md">
			<Card.Header class="space-y-1 text-center">
				<Logo variant="mark" label="" class="mx-auto mb-4 h-12 w-12" />
				<h1 class="leading-tight font-semibold text-2xl font-bold">{$t('auth.register.title')}</h1>
				<Card.Description>{$t('auth.register.description')}</Card.Description>
				<p class="mx-auto mt-3 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
					<Gift class="h-4 w-4" aria-hidden="true" />
					{$t('ux.register.freeQuiz')}
				</p>
			</Card.Header>
			<Card.Content>
				<form onsubmit={handleSubmit} class="space-y-4">
				{#if displayError}
					<div role="alert" class="rounded-md bg-destructive/15 p-3 text-sm text-destructive">
						{displayError}
					</div>
				{/if}

					<div class="grid grid-cols-2 gap-4">
						<div class="space-y-2">
							<Label for="firstName">{$t('auth.register.firstName')}</Label>
							<Input
								id="firstName"
								type="text"
								placeholder={$t('auth.register.firstNamePlaceholder')}
								bind:value={firstName}
								required
								disabled={isSubmitting}
							/>
						</div>
						<div class="space-y-2">
							<Label for="lastName">{$t('auth.register.lastName')}</Label>
							<Input
								id="lastName"
								type="text"
								placeholder={$t('auth.register.lastNamePlaceholder')}
								bind:value={lastName}
								required
								disabled={isSubmitting}
							/>
						</div>
					</div>

					<div class="space-y-2">
						<Label for="email">{$t('auth.register.email')}</Label>
						<Input
							id="email"
							type="email"
							placeholder={$t('auth.register.emailPlaceholder')}
							bind:value={email}
							required
							disabled={isSubmitting}
						/>
					</div>

					<div class="space-y-2">
						<Label for="password">{$t('auth.register.password')}</Label>
						<Input
							id="password"
							type="password"
							placeholder={$t('auth.register.passwordPlaceholder')}
							bind:value={password}
							required
							disabled={isSubmitting}
						/>
					</div>

					<div class="space-y-2">
						<Label for="confirmPassword">{$t('auth.register.confirmPassword')}</Label>
						<Input
							id="confirmPassword"
							type="password"
							placeholder={$t('auth.register.confirmPasswordPlaceholder')}
							bind:value={confirmPassword}
							required
							disabled={isSubmitting}
						/>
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
							{$t('auth.register.submitting')}
						{:else}
							{$t('auth.register.submit')}
						{/if}
					</Button>
				</form>

				<!-- Signing up (email or Google) means accepting the terms, so say so with links -->
				<p class="mt-4 text-center text-xs leading-relaxed text-muted-foreground">
					{#each $t('auth.register.termsNotice', { values: { terms: '\u0000T\u0000', privacy: '\u0000P\u0000' } }).split('\u0000') as part, i (i)}
						{#if part === 'T'}
							<a href="/terms" target="_blank" class="underline underline-offset-2 hover:text-primary">{$t('auth.register.termsLink')}</a>
						{:else if part === 'P'}
							<a href="/privacy" target="_blank" class="underline underline-offset-2 hover:text-primary">{$t('auth.register.privacyLink')}</a>
						{:else}{part}{/if}
					{/each}
				</p>

				<div class="mt-6">
					<GoogleSignInButton
						context="signup"
						onSuccess={() => {
							trackSignUp('google');
							trackFunnel('signup_complete', { method: 'google', ...signupSourceParams(signupSource) });
							goto(redirectTo);
						}}
					/>
				</div>
			</Card.Content>
			<Card.Footer class="flex justify-center">
				<p class="text-sm text-muted-foreground">
					{$t('auth.register.hasAccount')}
					<a href={loginHref} class="font-medium text-primary hover:underline">{$t('auth.register.signIn')}</a>
				</p>
			</Card.Footer>
		</Card.Root>
	</main>
	<Footer />
</div>
