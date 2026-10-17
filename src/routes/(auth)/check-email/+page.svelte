<script lang="ts">
	import { page } from '$app/state';
	import { t } from '$lib/i18n';
	import { resendVerificationEmail } from '$lib/api/auth';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { Mail } from '@lucide/svelte';
	import { SEO } from '$lib/components/seo';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';

	const email = $derived(page.url.searchParams.get('email') ?? '');

	let isResending = $state(false);
	let resendSuccess = $state(false);
	let cooldownSeconds = $state(0);
	let cooldownInterval: ReturnType<typeof setInterval> | null = null;

	function startCooldown() {
		cooldownSeconds = 60;
		if (cooldownInterval) clearInterval(cooldownInterval);
		cooldownInterval = setInterval(() => {
			cooldownSeconds--;
			if (cooldownSeconds <= 0 && cooldownInterval) {
				clearInterval(cooldownInterval);
				cooldownInterval = null;
			}
		}, 1000);
	}

	async function handleResend() {
		if (!email || cooldownSeconds > 0) return;
		isResending = true;
		resendSuccess = false;

		await resendVerificationEmail({ email });

		// Always show success (backend doesn't reveal if email exists)
		resendSuccess = true;
		isResending = false;
		startCooldown();
	}
</script>

<SEO
	title={$t('auth.checkEmail.pageTitle')}
	description={$t('seo.checkEmail.description')}
	url="/check-email"
/>

<div class="flex min-h-screen flex-col">
	<Navbar />
	<main id="main-content" class="flex flex-1 items-center justify-center px-4 py-8">
		<Card.Root class="w-full max-w-md">
			<Card.Header class="space-y-1 text-center">
				<div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary">
					<Mail class="h-6 w-6 text-primary-foreground" />
				</div>
				<h1 class="leading-tight font-semibold text-2xl font-bold">{$t('auth.checkEmail.title')}</h1>
				<Card.Description>{$t('auth.checkEmail.description')}</Card.Description>
			</Card.Header>
			<Card.Content class="space-y-4">
				{#if email}
					<div class="rounded-md bg-primary/10 p-4 text-center text-sm text-primary">
						{$t('auth.checkEmail.sentTo')}
						<span class="font-medium">{email}</span>
					</div>
				{/if}

				{#if resendSuccess}
					<div class="rounded-md bg-primary/10 p-3 text-sm text-primary">
						{$t('auth.checkEmail.resendSuccess')}
					</div>
				{/if}

				<Button
					variant="outline"
					class="w-full"
					onclick={handleResend}
					disabled={isResending || cooldownSeconds > 0 || !email}
				>
					{#if isResending}
						{$t('auth.checkEmail.resending')}
					{:else if cooldownSeconds > 0}
						{$t('auth.checkEmail.resendCooldown', { values: { seconds: cooldownSeconds } })}
					{:else}
						{$t('auth.checkEmail.resend')}
					{/if}
				</Button>

				<div class="text-center">
					<a href="/login" class="text-sm font-medium text-primary hover:underline">
						{$t('auth.checkEmail.backToLogin')}
					</a>
				</div>
			</Card.Content>
		</Card.Root>
	</main>
	<Footer />
</div>
