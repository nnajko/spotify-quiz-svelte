<script lang="ts">
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { XCircle, ArrowLeft, RefreshCw } from '@lucide/svelte';
</script>

<svelte:head>
	<title>{$t('credits.cancel.pageTitle')}</title>
</svelte:head>

<div class="container flex min-h-[60vh] items-center justify-center py-8">
	<Card.Root class="w-full max-w-md text-center">
		<Card.Header>
			<div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
				<XCircle class="h-10 w-10 text-muted-foreground" />
			</div>
			<Card.Title class="text-2xl">{$t('credits.cancel.title')}</Card.Title>
			<Card.Description>
				{$t('credits.cancel.description')}
			</Card.Description>
		</Card.Header>
		<Card.Content>
			<p class="text-sm text-muted-foreground">
				{$t('credits.cancel.noCharge')}
			</p>
		</Card.Content>
		<Card.Footer class="flex flex-col gap-3">
			<Button href="/credits" class="w-full gap-2">
				<RefreshCw class="h-4 w-4" />
				{$t('credits.cancel.tryAgain')}
			</Button>
			<Button href="/dashboard" variant="outline" class="w-full gap-2">
				<ArrowLeft class="h-4 w-4" />
				{$t('credits.cancel.backToDashboard')}
			</Button>
		</Card.Footer>
	</Card.Root>
</div>
