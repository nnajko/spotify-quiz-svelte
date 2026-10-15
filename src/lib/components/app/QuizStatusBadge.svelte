<script lang="ts">
	import { t } from '$lib/i18n';
	import type { PublicationStatus } from '$lib/types/api';
	import { Badge } from '$lib/components/ui/badge';
	import { Globe, Lock, Hourglass, CircleAlert } from '@lucide/svelte';

	/** Private / in review / public, in the owner's words rather than the workflow's. */
	let { status }: { status: PublicationStatus } = $props();

	const config = $derived(
		status === 'Approved'
			? { key: 'approved', icon: Globe, variant: 'default' as const }
			: status === 'PendingApproval'
				? { key: 'pendingApproval', icon: Hourglass, variant: 'secondary' as const }
				: status === 'Rejected'
					? { key: 'rejected', icon: CircleAlert, variant: 'destructive' as const }
					: { key: 'draft', icon: Lock, variant: 'outline' as const }
	);
</script>

<Badge variant={config.variant} class="gap-1">
	<config.icon class="h-3 w-3" aria-hidden="true" />
	{$t(`quizDetail.publicationStatus.${config.key}`)}
</Badge>
