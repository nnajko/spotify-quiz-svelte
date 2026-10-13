<script lang="ts">
	import { t } from '$lib/i18n';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import { buttonVariants } from '$lib/components/ui/button';
	import { confirmState } from '$lib/stores/confirm.svelte';

	const request = $derived(confirmState.current);
</script>

<AlertDialog.Root
	open={request !== null}
	onOpenChange={(open) => {
		// Escape / overlay click closes the dialog: treat it as cancel.
		if (!open) confirmState.settle(false);
	}}
>
	{#if request}
		<AlertDialog.Content>
			<AlertDialog.Header>
				<AlertDialog.Title>{request.title}</AlertDialog.Title>
				{#if request.description}
					<AlertDialog.Description>{request.description}</AlertDialog.Description>
				{/if}
			</AlertDialog.Header>
			<AlertDialog.Footer>
				<AlertDialog.Cancel onclick={() => confirmState.settle(false)}>
					{request.cancelLabel ?? $t('common.cancel')}
				</AlertDialog.Cancel>
				<AlertDialog.Action
					class={request.destructive ? buttonVariants({ variant: 'destructive' }) : undefined}
					onclick={() => confirmState.settle(true)}
				>
					{request.confirmLabel ?? $t('common.confirm')}
				</AlertDialog.Action>
			</AlertDialog.Footer>
		</AlertDialog.Content>
	{/if}
</AlertDialog.Root>
