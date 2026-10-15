<script lang="ts">
	import { page } from '$app/state';
	import { t } from '$lib/i18n';
	import { translateError } from '$lib/utils/translate-error';
	import { verifyEmail } from '$lib/api/auth';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { ShieldCheck, Loader2 } from '@lucide/svelte';
	import { SEO } from '$lib/components/seo';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { auth } from '$lib/stores/auth.svelte';
	import { takePendingEmail } from '$lib/utils/redirect';
	import { trackFunnel } from '$lib/analytics';

	const token = $derived(page.url.searchParams.get('token') ?? '');

	let isVerifying = $state(true);
	let isSuccess = $state(false);
	let errorCode = $state('');
	let errorMessage = $state('');
	let pendingEmail = $state<string | null>(null);

	// After verifying, the next step is creating the first quiz (the welcome credit is waiting).
	const continueHref = $derived(
		auth.isAuthenticated
			? '/quizzes/new'
			: `/login?redirectTo=${encodeURIComponent('/quizzes/new')}${pendingEmail ? `&email=${encodeURIComponent(pendingEmail)}` : ''}`
	);

	onMount(async () => {
		if (!token) {
			isVerifying = false;
			errorCode = 'missing_token';
			return;
		}

		const result = await verifyEmail({ token });

		if (result.success) {
			isSuccess = true;
			trackFunnel('email_verified');
			pendingEmail = takePendingEmail();
			// Already signed in on this device: go straight to creating the first quiz
			if (auth.isAuthenticated) goto('/quizzes/new');
		} else {
			errorCode = result.error.code;
			errorMessage = translateError(result.error);
		}

		isVerifying = false;
	});
</script>

<SEO
	title={$t('auth.verifyEmail.pageTitle')}
	description={$t('seo.verifyEmail.description')}
	url="/verify-email"
/>

<div class="flex min-h-screen flex-col">
	<Navbar />
	<main id="main-content" class="flex flex-1 items-center justify-center px-4 py-8">
		<Card.Root class="w-full max-w-md">
			<Card.Header class="space-y-1 text-center">
				<div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary">
					{#if isVerifying}
						<Loader2 class="h-6 w-6 animate-spin text-primary-foreground motion-reduce:animate-none" aria-hidden="true" />
					{:else}
						<ShieldCheck class="h-6 w-6 text-primary-foreground" />
					{/if}
				</div>
				<Card.Title class="text-2xl font-bold">{$t('auth.verifyEmail.title')}</Card.Title>
				{#if isVerifying}
					<Card.Description>{$t('auth.verifyEmail.verifying')}</Card.Description>
				{/if}
			</Card.Header>
			<Card.Content>
				{#if isVerifying}
					<div class="flex justify-center py-4">
						<Loader2 class="h-8 w-8 animate-spin text-muted-foreground motion-reduce:animate-none" aria-hidden="true" />
					</div>
				{:else if isSuccess}
					<div class="space-y-4">
						<div class="rounded-md bg-primary/10 p-4 text-sm text-primary">
							{$t('auth.verifyEmail.success')}
						</div>
						<Button href={continueHref} class="w-full">
							{auth.isAuthenticated ? $t('ux.verify.createFirstQuiz') : $t('ux.verify.loginToStart')}
						</Button>
					</div>
				{:else if errorCode === 'User.AlreadyVerified'}
					<div class="space-y-4">
						<div class="rounded-md bg-primary/10 p-4 text-sm text-primary">
							{$t('auth.verifyEmail.alreadyVerified')}
						</div>
						<Button href={continueHref} class="w-full">
							{auth.isAuthenticated ? $t('ux.verify.createFirstQuiz') : $t('ux.verify.loginToStart')}
						</Button>
					</div>
				{:else}
					<div class="space-y-4">
						<div role="alert" class="rounded-md bg-destructive/15 p-4 text-sm text-destructive">
							{#if errorCode === 'missing_token'}
								{$t('auth.verifyEmail.invalidToken')}
							{:else if errorCode === 'User.InvalidVerificationToken'}
								{$t('auth.verifyEmail.expiredToken')}
							{:else}
								{errorMessage || $t('auth.verifyEmail.invalidToken')}
							{/if}
						</div>
						<Button href="/check-email" variant="outline" class="w-full">
							{$t('auth.verifyEmail.requestNewLink')}
						</Button>
					</div>
				{/if}
			</Card.Content>
		</Card.Root>
	</main>
	<Footer />
</div>
