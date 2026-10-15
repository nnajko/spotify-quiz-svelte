<script lang="ts">
	import { t } from '$lib/i18n';
	import StatusDot from './StatusDot.svelte';
	import type { PublicationStatus } from '$lib/types/api';

	let { status, class: className = '' }: { status: PublicationStatus; class?: string } = $props();

	const tones = {
		Draft: 'neutral',
		PendingApproval: 'warning',
		Approved: 'success',
		Rejected: 'danger'
	} as const;
</script>

<StatusDot tone={tones[status]} class={className}>{$t(`admin.quizzes.status.${status}`)}</StatusDot>
