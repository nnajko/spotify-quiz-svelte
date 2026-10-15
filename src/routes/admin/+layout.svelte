<script lang="ts">
	import { goto } from '$app/navigation';
	import { browser } from '$app/environment';
	import { onMount } from 'svelte';
	import { auth } from '$lib/stores/auth.svelte';
	import { t } from '$lib/i18n';
	import * as Sidebar from '$lib/components/ui/sidebar';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import AdminSidebar from '$lib/components/admin/AdminSidebar.svelte';
	import AdminHeader from '$lib/components/admin/AdminHeader.svelte';
	import AdminCommand from '$lib/components/admin/AdminCommand.svelte';
	import { adminBadges } from '$lib/stores/admin-badges.svelte';
	import { SIDEBAR_COOKIE_NAME } from '$lib/components/ui/sidebar/constants';

	let { children } = $props();

	let commandOpen = $state(false);

	// Remember collapsed/expanded between visits (the sidebar writes this cookie).
	let sidebarOpen = $state(
		browser ? !document.cookie.split('; ').includes(`${SIDEBAR_COOKIE_NAME}=false`) : true
	);

	const isAdmin = $derived(auth.isAuthenticated && auth.isAdmin);

	// Redirect to the regular dashboard if not admin
	$effect(() => {
		if (!auth.isLoading && !isAdmin) {
			goto('/dashboard');
		}
	});

	onMount(() => {
		let stop: (() => void) | undefined;
		auth.whenReady().then(() => {
			if (auth.isAdmin) stop = adminBadges.start();
		});
		return () => stop?.();
	});
</script>

{#if auth.isLoading}
	<div class="flex min-h-svh">
		<div class="hidden w-64 border-r p-4 md:block">
			<Skeleton class="mb-6 h-8 w-32" />
			{#each Array(8) as _, i (i)}
				<Skeleton class="mb-2 h-7 w-full" />
			{/each}
		</div>
		<div class="flex-1 p-6">
			<Skeleton class="mb-4 h-8 w-48" />
			<Skeleton class="h-64 w-full" />
		</div>
	</div>
{:else if isAdmin}
	<a
		href="#main-content"
		class="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:underline"
	>
		{$t('common.skipToContent')}
	</a>
	<Sidebar.Provider bind:open={sidebarOpen}>
		<AdminSidebar />
		<Sidebar.Inset class="min-w-0">
			<AdminHeader onOpenCommand={() => (commandOpen = true)} />
			<main id="main-content" class="flex-1 px-4 py-6 sm:px-6 lg:px-8">
				<div class="mx-auto w-full max-w-7xl">
					{@render children()}
				</div>
			</main>
		</Sidebar.Inset>
	</Sidebar.Provider>
	<AdminCommand bind:open={commandOpen} />
{/if}
