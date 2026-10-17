<script lang="ts">
	import { goto } from '$app/navigation';
	import { t } from '$lib/i18n';
	import { getLiveGameInfo } from '$lib/api/live-games';
	import { JOIN_CODE_PATTERN, normalizeJoinCode } from '$lib/live/game-connection';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Card from '$lib/components/ui/card';
	import { Smartphone } from '@lucide/svelte';

	let code = $state('');
	let error = $state<string | null>(null);
	let isChecking = $state(false);

	const isValid = $derived(JOIN_CODE_PATTERN.test(code));

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		if (!isValid) {
			error = $t('live.join.invalidCode');
			return;
		}

		isChecking = true;
		const result = await getLiveGameInfo(code);
		isChecking = false;

		if (!result.success) {
			error = $t('live.errors.notFound');
			return;
		}

		goto(`/join/${code}`);
	}
</script>

<svelte:head>
	<title>{$t('live.join.pageTitle')}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main-content" class="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
	<Card.Root class="w-full max-w-sm">
		<Card.Header class="text-center">
			<div class="mx-auto mb-2 flex size-14 items-center justify-center rounded-full bg-primary/15">
				<Smartphone class="size-7 text-primary" />
			</div>
			<h1 class="leading-tight font-semibold text-2xl">{$t('live.join.title')}</h1>
			<Card.Description>{$t('live.join.description')}</Card.Description>
		</Card.Header>
		<Card.Content>
			<form class="space-y-4" onsubmit={handleSubmit} novalidate>
				<div class="space-y-2">
					<Label for="join-code">{$t('live.join.codeLabel')}</Label>
					<Input
						id="join-code"
						value={code}
						oninput={(e) => (code = normalizeJoinCode((e.currentTarget as HTMLInputElement).value))}
						placeholder={$t('live.join.codePlaceholder')}
						autocomplete="off"
						autocapitalize="characters"
						spellcheck={false}
						inputmode="text"
						enterkeyhint="go"
						maxlength={6}
						aria-invalid={error ? true : undefined}
						aria-describedby={error ? 'join-code-error' : undefined}
						class="h-14 text-center font-mono text-2xl tracking-[0.4em] uppercase placeholder:font-sans placeholder:text-base placeholder:tracking-normal placeholder:normal-case"
					/>
					{#if error}
						<p id="join-code-error" class="text-sm text-destructive" role="alert">{error}</p>
					{/if}
				</div>
				<Button type="submit" size="lg" class="h-12 w-full text-base" disabled={isChecking || code.length === 0}>
					{isChecking ? $t('live.join.checking') : $t('live.join.continue')}
				</Button>
			</form>
		</Card.Content>
	</Card.Root>
</main>
