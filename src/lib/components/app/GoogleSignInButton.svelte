<script lang="ts" module>
	// Google Identity Services script is loaded once per page session, only on pages that
	// render this component (login/register).
	const GIS_SRC = 'https://accounts.google.com/gsi/client';
	let gisScript: Promise<void> | null = null;

	function loadGoogleScript(): Promise<void> {
		if (window.google?.accounts?.id) return Promise.resolve();
		gisScript ??= new Promise<void>((resolve, reject) => {
			const script = document.createElement('script');
			script.src = GIS_SRC;
			script.async = true;
			script.defer = true;
			script.onload = () => resolve();
			script.onerror = () => {
				gisScript = null;
				script.remove();
				reject(new Error('Failed to load Google Identity Services'));
			};
			document.head.appendChild(script);
		});
		return gisScript;
	}

	interface GoogleCredentialResponse {
		credential: string;
	}

	interface GoogleAccountsId {
		initialize(config: {
			client_id: string;
			callback: (response: GoogleCredentialResponse) => void;
			ux_mode?: 'popup' | 'redirect';
			auto_select?: boolean;
			itp_support?: boolean;
			context?: 'signin' | 'signup' | 'use';
		}): void;
		renderButton(
			parent: HTMLElement,
			options: {
				type?: 'standard' | 'icon';
				theme?: 'outline' | 'filled_blue' | 'filled_black';
				size?: 'large' | 'medium' | 'small';
				text?: 'signin_with' | 'signup_with' | 'continue_with';
				shape?: 'rectangular' | 'pill';
				width?: number;
				locale?: string;
			}
		): void;
	}

	declare global {
		interface Window {
			google?: { accounts?: { id?: GoogleAccountsId } };
		}
	}
</script>

<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { mode } from 'mode-watcher';
	import { toast } from 'svelte-sonner';
	import { t, getLocale } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import { getGoogleSignInConfig } from '$lib/api/auth';

	interface Props {
		/** Wording on Google's button. */
		context?: 'signin' | 'signup';
		/** Called after a successful sign-in (tokens already stored). */
		onSuccess: () => void;
	}

	let { context = 'signin', onSuccess }: Props = $props();

	let enabled = $state(false);
	let ready = $state(false);
	let isSigningIn = $state(false);
	let container = $state<HTMLDivElement | null>(null);

	// Google's button is an iframe, so it can't follow our CSS; redraw it with the matching theme.
	// The theme is read from the <html> class, which mode-watcher keeps in sync.
	function renderGoogleButton() {
		const gis = window.google?.accounts?.id;
		if (!gis || !container) return;
		container.replaceChildren();
		const isDark = document.documentElement.classList.contains('dark');
		gis.renderButton(container, {
			type: 'standard',
			theme: isDark ? 'filled_black' : 'outline',
			size: 'large',
			text: context === 'signup' ? 'signup_with' : 'signin_with',
			shape: 'rectangular',
			width: Math.min(container.clientWidth || 320, 400),
			locale: getLocale()
		});
	}

	$effect(() => {
		void mode.current;
		if (ready) renderGoogleButton();
	});

	async function handleCredential(response: GoogleCredentialResponse) {
		isSigningIn = true;
		auth.clearError();
		const success = await auth.loginWithGoogle(response.credential);
		isSigningIn = false;
		if (success) {
			onSuccess();
		} else {
			toast.error(auth.error ?? $t('googleSignIn.failed'));
		}
	}

	onMount(() => {
		let cancelled = false;

		(async () => {
			const config = await getGoogleSignInConfig();
			if (cancelled || !config.success || !config.data.enabled || !config.data.clientId) return;

			try {
				await loadGoogleScript();
			} catch {
				if (!cancelled) toast.error($t('googleSignIn.scriptFailed'));
				return;
			}

			const gis = window.google?.accounts?.id;
			if (cancelled || !gis) return;

			enabled = true;
			// Wait for the container to render now that `enabled` is true
			await tick();
			if (!container) return;

			gis.initialize({
				client_id: config.data.clientId,
				callback: handleCredential,
				ux_mode: 'popup',
				auto_select: false,
				itp_support: true,
				context
			});
			ready = true;
			renderGoogleButton();
		})();

		return () => {
			cancelled = true;
		};
	});
</script>

{#if enabled}
	<div class="space-y-4">
		<div class="relative flex items-center" aria-hidden="true">
			<span class="h-px flex-1 bg-border"></span>
			<span class="px-3 text-xs uppercase text-muted-foreground">{$t('googleSignIn.or')}</span>
			<span class="h-px flex-1 bg-border"></span>
		</div>
		<div class="flex min-h-11 justify-center" aria-busy={isSigningIn}>
			<!-- color-scheme: light stops browsers painting an opaque white box behind Google's iframe in dark mode -->
			<div bind:this={container} class="w-full max-w-[400px] [&>div]:mx-auto" style="color-scheme: light"></div>
		</div>
		{#if isSigningIn}
			<p class="text-center text-sm text-muted-foreground" role="status">{$t('googleSignIn.loading')}</p>
		{/if}
	</div>
{/if}
