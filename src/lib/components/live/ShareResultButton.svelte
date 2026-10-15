<script lang="ts">
	import { t } from '$lib/i18n';
	import { toast } from 'svelte-sonner';
	import { Button, type ButtonProps } from '$lib/components/ui/button';
	import { Share2 } from '@lucide/svelte';
	import { gameResultPath, type GameResult } from '$lib/utils/game-result';

	interface Props {
		result: GameResult;
		/** Message shown in the share sheet next to the link. */
		text: string;
		variant?: ButtonProps['variant'];
		size?: ButtonProps['size'];
		class?: string;
		onShare?: (method: 'native' | 'copy') => void;
	}

	let { result, text, variant = 'outline', size = 'lg', class: className = '', onShare }: Props = $props();

	async function copy(url: string) {
		try {
			await navigator.clipboard.writeText(`${text} ${url}`);
			toast.success($t('guestEnd.share.copied'));
			onShare?.('copy');
		} catch {
			toast.error($t('guestEnd.share.copyFailed'));
		}
	}

	async function share() {
		const url = `${window.location.origin}${gameResultPath(result)}`;
		if (typeof navigator.share !== 'function') {
			await copy(url);
			return;
		}
		try {
			await navigator.share({ text, url });
			onShare?.('native');
		} catch (e) {
			// AbortError = the user closed the share sheet
			if (!(e instanceof DOMException && e.name === 'AbortError')) await copy(url);
		}
	}
</script>

<Button {variant} {size} class="gap-2 {className}" onclick={share}>
	<Share2 class="size-5" aria-hidden="true" />
	{$t('guestEnd.share.button')}
</Button>
