<script lang="ts">
	import { goto } from '$app/navigation';
	import { t, enableLanguageSwitcher } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import { changePassword } from '$lib/api/auth';
	import { setUsername, getMyUsername, getEmailPreferences, updateEmailPreferences, type EmailPreferences } from '$lib/api/users';
	import { Switch } from '$lib/components/ui/switch';
	import { onMount } from 'svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Lock, Loader2, KeyRound, AlertTriangle, Trash2, Globe, AtSign, ExternalLink, Mail } from '@lucide/svelte';
	import { toast } from 'svelte-sonner';
	import { translateError } from '$lib/utils/translate-error';

	// Language preference state
	let isSavingLanguage = $state(false);
	let selectedLanguage = $derived(auth.user?.languagePreference || 'sv');

	// Username state — fetched on mount because the username isn't part of the JWT,
	// so auth.user.username can't be the source of truth here.
	let usernameInput = $state('');
	// Tracks the username that's actually persisted (separate from the in-flight input
	// so we can show a "View public profile" link only when the user has saved one).
	let savedUsername = $state<string | null>(null);
	let isSavingUsername = $state(false);
	let isLoadingUsername = $state(true);
	const USERNAME_REGEX = /^[a-z0-9-]{3,30}$/;
	const usernameValid = $derived(usernameInput === '' || USERNAME_REGEX.test(usernameInput));

	// Optional emails: "Ditt quiz är klart" and news from Quizlas; null until loaded
	let emailPreferences = $state<EmailPreferences | null>(null);
	let isSavingEmailPreferences = $state(false);

	async function setEmailPreference(key: keyof EmailPreferences, value: boolean) {
		if (!emailPreferences) return;
		const previous = emailPreferences;
		emailPreferences = { ...emailPreferences, [key]: value };
		isSavingEmailPreferences = true;
		const result = await updateEmailPreferences(emailPreferences);
		isSavingEmailPreferences = false;
		if (result.success) {
			toast.success($t('settings.emails.saved'));
		} else {
			emailPreferences = previous;
			toast.error(translateError(result.error));
		}
	}

	onMount(async () => {
		getEmailPreferences().then((r) => {
			if (r.success) emailPreferences = r.data;
		});
		const result = await getMyUsername();
		if (result.success) {
			usernameInput = result.data.username ?? '';
			savedUsername = result.data.username;
		}
		isLoadingUsername = false;
	});

	async function handleUsernameSave() {
		if (!usernameValid) return;
		isSavingUsername = true;
		const trimmed = usernameInput.trim().toLowerCase() || null;
		const result = await setUsername(trimmed);
		if (result.success) {
			// Reflect the canonical (server-side normalized) value in the input.
			usernameInput = result.data.username ?? '';
			savedUsername = result.data.username;
			toast.success($t('settings.username.toast.saved'));
		} else {
			toast.error($t('settings.username.toast.error'), { description: translateError(result.error) });
		}
		isSavingUsername = false;
	}

	// Change password state
	let currentPassword = $state('');
	let newPassword = $state('');
	let confirmPassword = $state('');
	let isSubmitting = $state(false);
	let validationError = $state('');

	// Delete account state
	let deleteModalOpen = $state(false);
	let isDeleting = $state(false);

	function validate(): boolean {
		if (newPassword.length < 8) {
			validationError = $t('settings.changePassword.errors.passwordLength');
			return false;
		}
		if (newPassword !== confirmPassword) {
			validationError = $t('settings.changePassword.errors.passwordMismatch');
			return false;
		}
		if (currentPassword === newPassword) {
			validationError = $t('settings.changePassword.errors.samePassword');
			return false;
		}
		validationError = '';
		return true;
	}

	async function handleSubmit(e: Event) {
		e.preventDefault();
		if (!validate()) return;

		isSubmitting = true;
		const result = await changePassword({ currentPassword, newPassword });

		if (result.success) {
			toast.success($t('settings.changePassword.toast.success'));
			currentPassword = '';
			newPassword = '';
			confirmPassword = '';
			validationError = '';
		} else {
			toast.error($t('settings.changePassword.toast.error'), {
				description: translateError(result.error)
			});
		}

		isSubmitting = false;
	}

	let canSubmit = $derived(
		currentPassword.length > 0 && newPassword.length > 0 && confirmPassword.length > 0 && !isSubmitting
	);

	async function handleLanguageChange(language: string) {
		if (language === selectedLanguage) return;
		isSavingLanguage = true;
		const success = await auth.updateLanguagePreference(language);

		if (success) {
			toast.success($t('settings.language.toast.success'));
		} else {
			toast.error($t('settings.language.toast.error'));
		}

		isSavingLanguage = false;
	}

	async function handleDeleteAccount() {
		isDeleting = true;
		const success = await auth.deleteAccount();

		if (success) {
			toast.success($t('dashboard.deleteAccount.toast.success'));
			goto('/');
		} else {
			toast.error($t('dashboard.deleteAccount.toast.error'));
		}

		isDeleting = false;
	}
</script>

<svelte:head>
	<title>{$t('settings.pageTitle')}</title>
</svelte:head>

<div class="container max-w-2xl py-8">
	<div class="mb-8">
		<h1 class="text-3xl font-bold tracking-tight">{$t('settings.title')}</h1>
		<p class="text-muted-foreground">{$t('settings.description')}</p>
	</div>

	<!-- Public profile username -->
	<Card.Root class="mb-6">
		<Card.Header>
			<Card.Title class="flex items-center gap-2">
				<AtSign class="h-5 w-5" />
				{$t('settings.username.title')}
			</Card.Title>
			<Card.Description>{$t('settings.username.description')}</Card.Description>
		</Card.Header>
		<Card.Content>
			<div class="space-y-2">
				<Label for="settings-username">{$t('settings.username.label')}</Label>
				<Input
					id="settings-username"
					bind:value={usernameInput}
					placeholder={$t('settings.username.placeholder')}
					maxlength={30}
				/>
				{#if !usernameValid}
					<p class="text-sm text-destructive">{$t('settings.username.invalid')}</p>
				{:else if usernameInput}
					<p class="text-xs text-muted-foreground">
						{$t('settings.username.preview')}
						<code class="ml-1">/u/{usernameInput.toLowerCase()}</code>
					</p>
				{:else}
					<p class="text-xs text-muted-foreground">{$t('settings.username.hint')}</p>
				{/if}
			</div>
		</Card.Content>
		<Card.Footer class="flex flex-wrap gap-2">
			<Button onclick={handleUsernameSave} disabled={isSavingUsername || !usernameValid}>
				{#if isSavingUsername}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('settings.username.save')}
			</Button>
			{#if savedUsername}
				<Button variant="outline" href="/u/{savedUsername}" target="_blank" rel="noopener">
					<ExternalLink class="mr-2 h-4 w-4" />
					{$t('settings.username.viewProfile')}
				</Button>
			{/if}
		</Card.Footer>
	</Card.Root>

	<!-- Email Language Preference (only shown when language switching is enabled) -->
	{#if enableLanguageSwitcher}
	<Card.Root class="mb-6">
		<Card.Header>
			<Card.Title class="flex items-center gap-2">
				<Globe class="h-5 w-5" />
				{$t('settings.language.title')}
			</Card.Title>
			<Card.Description>
				{$t('settings.language.description')}
			</Card.Description>
		</Card.Header>
		<Card.Content>
			<div class="space-y-2">
				<Label>{$t('settings.language.label')}</Label>
				<div class="flex gap-2">
					<Button
						variant={selectedLanguage === 'sv' ? 'default' : 'outline'}
						size="sm"
						disabled={isSavingLanguage}
						onclick={() => handleLanguageChange('sv')}
					>
						{#if isSavingLanguage && selectedLanguage !== 'sv'}
							<Loader2 class="mr-2 h-4 w-4 animate-spin" />
						{/if}
						{$t('settings.language.options.sv')}
					</Button>
					<Button
						variant={selectedLanguage === 'en' ? 'default' : 'outline'}
						size="sm"
						disabled={isSavingLanguage}
						onclick={() => handleLanguageChange('en')}
					>
						{#if isSavingLanguage && selectedLanguage !== 'en'}
							<Loader2 class="mr-2 h-4 w-4 animate-spin" />
						{/if}
						{$t('settings.language.options.en')}
					</Button>
				</div>
			</div>
		</Card.Content>
	</Card.Root>
	{/if}

	<!-- Service emails -->
	<Card.Root class="mb-6">
		<Card.Header>
			<Card.Title class="flex items-center gap-2">
				<Mail class="h-5 w-5" />
				{$t('settings.emails.title')}
			</Card.Title>
			<Card.Description>{$t('settings.emails.description')}</Card.Description>
		</Card.Header>
		<Card.Content>
			<div class="flex items-start justify-between gap-4">
				<Label for="quiz-ready-emails" class="flex-1 flex-col items-start gap-1 font-normal">
					<span class="font-medium">{$t('settings.emails.quizReady')}</span>
					<span class="text-sm text-muted-foreground">{$t('settings.emails.quizReadyHint')}</span>
				</Label>
				<Switch
					id="quiz-ready-emails"
					checked={emailPreferences?.quizReady ?? true}
					disabled={emailPreferences === null || isSavingEmailPreferences}
					onCheckedChange={(value) => setEmailPreference('quizReady', value)}
				/>
			</div>
			<div class="mt-5 flex items-start justify-between gap-4 border-t pt-5">
				<Label for="news-emails" class="flex-1 flex-col items-start gap-1 font-normal">
					<span class="font-medium">{$t('settings.emails.news')}</span>
					<span class="text-sm text-muted-foreground">{$t('settings.emails.newsHint')}</span>
				</Label>
				<Switch
					id="news-emails"
					checked={emailPreferences?.news ?? true}
					disabled={emailPreferences === null || isSavingEmailPreferences}
					onCheckedChange={(value) => setEmailPreference('news', value)}
				/>
			</div>
		</Card.Content>
	</Card.Root>

	<!-- Change Password -->
	<Card.Root>
		<Card.Header>
			<Card.Title class="flex items-center gap-2">
				<KeyRound class="h-5 w-5" />
				{$t('settings.changePassword.title')}
			</Card.Title>
			<Card.Description>
				{$t('settings.changePassword.description')}
			</Card.Description>
		</Card.Header>
		<Card.Content>
			<form onsubmit={handleSubmit} class="space-y-4">
				<div class="space-y-2">
					<Label for="current-password">{$t('settings.changePassword.currentPassword')}</Label>
					<div class="relative">
						<Lock class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
						<Input
							id="current-password"
							type="password"
							placeholder={$t('settings.changePassword.currentPasswordPlaceholder')}
							bind:value={currentPassword}
							class="pl-10"
							autocomplete="current-password"
						/>
					</div>
				</div>

				<div class="space-y-2">
					<Label for="new-password">{$t('settings.changePassword.newPassword')}</Label>
					<div class="relative">
						<Lock class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
						<Input
							id="new-password"
							type="password"
							placeholder={$t('settings.changePassword.newPasswordPlaceholder')}
							bind:value={newPassword}
							class="pl-10"
							autocomplete="new-password"
						/>
					</div>
				</div>

				<div class="space-y-2">
					<Label for="confirm-password">{$t('settings.changePassword.confirmPassword')}</Label>
					<div class="relative">
						<Lock class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
						<Input
							id="confirm-password"
							type="password"
							placeholder={$t('settings.changePassword.confirmPasswordPlaceholder')}
							bind:value={confirmPassword}
							class="pl-10"
							autocomplete="new-password"
						/>
					</div>
				</div>

				{#if validationError}
					<p class="text-sm text-destructive">{validationError}</p>
				{/if}

				<Button type="submit" disabled={!canSubmit}>
					{#if isSubmitting}
						<Loader2 class="mr-2 h-4 w-4 animate-spin" />
						{$t('settings.changePassword.submitting')}
					{:else}
						{$t('settings.changePassword.submit')}
					{/if}
				</Button>
			</form>
		</Card.Content>
	</Card.Root>

	<!-- Danger Zone - Delete Account -->
	<Card.Root class="mt-12 border-destructive/50">
		<Card.Header>
			<Card.Title class="flex items-center gap-2 text-destructive">
				<AlertTriangle class="h-5 w-5" />
				{$t('dashboard.deleteAccount.title')}
			</Card.Title>
		</Card.Header>
		<Card.Content>
			<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<div>
					<p class="font-medium">{$t('dashboard.deleteAccount.subtitle')}</p>
					<p class="text-sm text-muted-foreground">
						{$t('dashboard.deleteAccount.description')}
					</p>
				</div>
				<Button variant="destructive" onclick={() => deleteModalOpen = true}>
					<Trash2 class="mr-2 h-4 w-4" />
					{$t('dashboard.deleteAccount.button')}
				</Button>
			</div>
		</Card.Content>
	</Card.Root>
</div>

<!-- Delete Account Confirmation Modal -->
<Dialog.Root bind:open={deleteModalOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title class="flex items-center gap-2 text-destructive">
				<AlertTriangle class="h-5 w-5" />
				{$t('dashboard.deleteAccount.dialog.title')}
			</Dialog.Title>
			<Dialog.Description>
				{$t('dashboard.deleteAccount.dialog.description')}
			</Dialog.Description>
		</Dialog.Header>

		<div class="py-4">
			<ul class="space-y-2 text-sm text-muted-foreground">
				<li class="flex items-start gap-2">
					<span class="text-destructive">•</span>
					{$t('dashboard.deleteAccount.dialog.item1')}
				</li>
				<li class="flex items-start gap-2">
					<span class="text-destructive">•</span>
					{$t('dashboard.deleteAccount.dialog.item2')}
				</li>
				<li class="flex items-start gap-2">
					<span class="text-destructive">•</span>
					{$t('dashboard.deleteAccount.dialog.item3')}
				</li>
				<li class="flex items-start gap-2">
					<span class="text-destructive">•</span>
					{$t('dashboard.deleteAccount.dialog.item4')}
				</li>
			</ul>

			<div class="mt-4 rounded-md bg-destructive/10 p-3">
				<p class="text-sm font-medium text-destructive">
					{$t('dashboard.deleteAccount.warning')}
				</p>
			</div>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => deleteModalOpen = false}>
				{$t('common.cancel')}
			</Button>
			<Button variant="destructive" onclick={handleDeleteAccount} disabled={isDeleting}>
				{#if isDeleting}
					<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{/if}
				{$t('dashboard.deleteAccount.dialog.confirm')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
