<script lang="ts">
	import { goto } from '$app/navigation';
	import { auth } from '$lib/stores/auth.svelte';
	import { t } from '$lib/i18n';
	import AdminNavbar from '$lib/components/admin/AdminNavbar.svelte';
	import { Skeleton } from '$lib/components/ui/skeleton';

	let { children } = $props();

	// Redirect to dashboard if not admin
	$effect(() => {
		if (!auth.isLoading && (!auth.isAuthenticated || !auth.isAdmin)) {
			goto('/dashboard');
		}
	});
</script>

{#if auth.isLoading}
	<div class="flex min-h-screen flex-col">
		<div class="h-14 border-b">
			<div class="container flex h-full items-center">
				<Skeleton class="h-8 w-8 rounded-md" />
				<Skeleton class="ml-2 h-4 w-24" />
			</div>
		</div>
		<div class="flex-1 p-8">
			<Skeleton class="mb-4 h-8 w-48" />
			<Skeleton class="h-64 w-full" />
		</div>
	</div>
{:else if auth.isAuthenticated && auth.isAdmin}
	<div class="flex min-h-screen flex-col">
		<a href="#main-content" class="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:underline">
			{$t('common.skipToContent')}
		</a>
		<AdminNavbar />
		<main id="main-content" class="flex-1">
			{@render children()}
		</main>
	</div>
{/if}
