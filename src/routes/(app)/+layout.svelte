<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { loginUrl } from '$lib/utils/redirect';
	import { auth } from '$lib/stores/auth.svelte';
	import { t } from '$lib/i18n';
	import Navbar from '$lib/components/app/Navbar.svelte';
	import Footer from '$lib/components/app/Footer.svelte';
	import { Skeleton } from '$lib/components/ui/skeleton';

	let { children } = $props();

	// Redirect to login if not authenticated
	$effect(() => {
		if (!auth.isLoading && !auth.isAuthenticated) {
			goto(loginUrl(page.url.pathname + page.url.search), { replaceState: true });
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
			<Skeleton class="h-8 w-48 mb-4" />
			<Skeleton class="h-64 w-full" />
		</div>
	</div>
{:else if auth.isAuthenticated}
	<div class="flex min-h-screen flex-col">
		<a href="#main-content" class="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:underline">
			{$t('common.skipToContent')}
		</a>
		<Navbar />
		<main id="main-content" class="flex-1">
			{@render children()}
		</main>
		<Footer />
	</div>
{/if}
