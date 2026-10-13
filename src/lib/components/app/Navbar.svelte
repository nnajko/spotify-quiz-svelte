<script lang="ts">
	import Tip from '$lib/components/app/Tip.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { auth } from '$lib/stores/auth.svelte';
	import { credits } from '$lib/stores/credits.svelte';
	import { generations } from '$lib/stores/generations.svelte';
	import { LoaderCircle } from '@lucide/svelte';
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import { Separator } from '$lib/components/ui/separator';
	import { Badge } from '$lib/components/ui/badge';
	import LanguageSwitcher from './LanguageSwitcher.svelte';
	import { Music, LayoutDashboard, Trophy, LogOut, User, Menu, Sun, Moon, Monitor, Coins, Shield, Mail, Compass, Settings, Bookmark, Zap, CalendarDays } from '@lucide/svelte';
	import { setMode, mode } from 'mode-watcher';

	const navItems = [
		{ href: '/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
		{ href: '/quizzes', labelKey: 'nav.quizzes', icon: Trophy },
		{ href: '/favorites', labelKey: 'nav.favorites', icon: Bookmark },
		{ href: '/explore', labelKey: 'nav.explore', icon: Compass },
		{ href: '/quick-play', labelKey: 'nav.quickPlay', icon: Zap },
		{ href: '/daily', labelKey: 'nav.daily', icon: CalendarDays }
	];

	async function handleLogout() {
		await auth.logout();
		goto('/login');
	}

	function isActive(href: string): boolean {
		return page.url.pathname.startsWith(href);
	}

	// Fetch credits when user is authenticated
	onMount(() => {
		if (auth.isAuthenticated) {
			credits.fetch();
		}
	});

	// Re-fetch when auth state changes
	$effect(() => {
		if (auth.isAuthenticated) {
			credits.refreshIfStale();
		}
	});

	// Track background quiz generations on every app page (badge + "quiz ready" toast)
	$effect(() => {
		if (auth.isAuthenticated) {
			generations.start();
		} else {
			generations.stop();
		}
	});
</script>

<header class="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
	<div class="container flex h-14 items-center">
		<!-- Logo -->
		<a href="/" class="mr-6 flex items-center space-x-2">
			<div class="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
				<Music class="h-4 w-4 text-primary-foreground" />
			</div>
			<span class="hidden font-bold sm:inline-block">{$t('common.brand')}</span>
		</a>

		<!-- Desktop Navigation -->
		{#if auth.isAuthenticated}
			<nav aria-label={$t('nav.mainNavigation')} class="hidden md:flex md:flex-1 md:items-center md:gap-8">
				{#each navItems as item}
					<a
						href={item.href}
						class="flex items-center gap-2 whitespace-nowrap text-sm font-medium transition-colors hover:text-primary {isActive(item.href)
							? 'text-primary'
							: 'text-muted-foreground'}"
					>
						<item.icon class="h-4 w-4" />
						{$t(item.labelKey)}
					</a>
				{/each}
			</nav>

		<div class="flex flex-1 items-center justify-end gap-3">
			{#if generations.count > 0}
				<!-- Background quiz generation in progress -->
				<a
					href="/quizzes"
					class="flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/20"
					aria-live="polite"
				>
					<LoaderCircle class="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
					{$t('ux.generation.navBadge')}
				</a>
			{/if}

			<!-- Credits Display -->
			<Tip content={$t('nav.credits.tooltip')}>
				<a
					href="/dashboard"
					class="flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium transition-colors hover:bg-muted"
				>
					<Coins class="h-4 w-4 text-amber-500" />
					<span class="tabular-nums">{credits.available}</span>
					<span class="hidden text-muted-foreground sm:inline">{$t('nav.credits.label')}</span>
				</a>
			</Tip>

			<Separator orientation="vertical" class="h-6" />

			<!-- Language Switcher -->
			<LanguageSwitcher />

			<!-- Theme Toggle -->
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button variant="ghost" size="icon" {...props}>
							<Sun class="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
							<Moon class="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
							<span class="sr-only">{$t('nav.toggleTheme')}</span>
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end">
					<DropdownMenu.Item onclick={() => setMode('light')} class="cursor-pointer">
						<Sun class="mr-2 h-4 w-4" />
						{$t('nav.theme.light')}
					</DropdownMenu.Item>
					<DropdownMenu.Item onclick={() => setMode('dark')} class="cursor-pointer">
						<Moon class="mr-2 h-4 w-4" />
						{$t('nav.theme.dark')}
					</DropdownMenu.Item>
					<DropdownMenu.Item onclick={() => setMode('system')} class="cursor-pointer">
						<Monitor class="mr-2 h-4 w-4" />
						{$t('nav.theme.system')}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>

		<!-- User Menu -->
		<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button variant="ghost" size="icon" {...props}>
							<div
								class="flex h-8 w-8 items-center justify-center rounded-full bg-muted"
							>
								<User class="h-4 w-4" />
							</div>
							<span class="sr-only">{$t('common.userMenu')}</span>
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
					<DropdownMenu.Content class="w-56" align="end">
						<DropdownMenu.Label class="font-normal">
							<div class="flex flex-col space-y-1">
								<p class="text-sm font-medium leading-none">
									{auth.user?.firstName}
									{auth.user?.lastName}
								</p>
								<p class="text-xs leading-none text-muted-foreground">
									{auth.user?.email}
								</p>
							</div>
						</DropdownMenu.Label>
						<DropdownMenu.Separator />
						<DropdownMenu.Item class="cursor-pointer">
							<a href="/settings" class="flex w-full items-center">
								<Settings class="mr-2 h-4 w-4" />
								{$t('nav.settings')}
							</a>
						</DropdownMenu.Item>
						<DropdownMenu.Item class="cursor-pointer">
							<a href="/contact" class="flex w-full items-center">
								<Mail class="mr-2 h-4 w-4" />
								{$t('nav.contact')}
							</a>
						</DropdownMenu.Item>
						{#if auth.isAdmin}
							<DropdownMenu.Item class="cursor-pointer">
								<a href="/admin" class="flex w-full items-center">
									<Shield class="mr-2 h-4 w-4" />
									{$t('admin.nav.title')}
								</a>
							</DropdownMenu.Item>
						{/if}
						<DropdownMenu.Separator />
						<DropdownMenu.Item onclick={handleLogout} class="text-destructive cursor-pointer">
							<LogOut class="mr-2 h-4 w-4" />
							{$t('nav.logOut')}
						</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>

				<!-- Mobile Menu -->
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							<Button variant="ghost" size="icon" class="md:hidden" {...props}>
								<Menu class="h-5 w-5" />
								<span class="sr-only">{$t('nav.toggleMenu')}</span>
							</Button>
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content class="w-56" align="end">
						{#each navItems as item}
							<DropdownMenu.Item>
								<a href={item.href} class="flex w-full items-center">
									<item.icon class="mr-2 h-4 w-4" />
									{$t(item.labelKey)}
								</a>
							</DropdownMenu.Item>
						{/each}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</div>
	{:else}
		<!-- Left-aligned public nav, mirrors the logged-in layout. -->
		<nav aria-label={$t('nav.mainNavigation')} class="hidden flex-1 items-center gap-6 md:flex">
			<a
				href="/explore"
				class="flex items-center gap-2 whitespace-nowrap text-sm font-medium transition-colors hover:text-primary {isActive(
					'/explore'
				)
					? 'text-primary'
					: 'text-muted-foreground'}"
			>
				<Compass class="h-4 w-4" />
				{$t('nav.explore')}
			</a>
			<a
				href="/quick-play"
				class="flex items-center gap-2 whitespace-nowrap text-sm font-medium transition-colors hover:text-primary {isActive(
					'/quick-play'
				)
					? 'text-primary'
					: 'text-muted-foreground'}"
			>
				<Zap class="h-4 w-4" />
				{$t('nav.quickPlay')}
			</a>
			<a
				href="/daily"
				class="flex items-center gap-2 whitespace-nowrap text-sm font-medium transition-colors hover:text-primary {isActive(
					'/daily'
				)
					? 'text-primary'
					: 'text-muted-foreground'}"
			>
				<CalendarDays class="h-4 w-4" />
				{$t('nav.daily')}
			</a>
			<a
				href="/contact"
				class="flex items-center gap-2 whitespace-nowrap text-sm font-medium transition-colors hover:text-primary {isActive(
					'/contact'
				)
					? 'text-primary'
					: 'text-muted-foreground'}"
			>
				{$t('nav.contact')}
			</a>
		</nav>

		<div class="flex flex-1 items-center justify-end gap-3 md:flex-none">
			<!-- Language Switcher -->
			<LanguageSwitcher />

			<!-- Theme Toggle -->
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button variant="ghost" size="icon" {...props}>
							<Sun class="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
							<Moon class="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
							<span class="sr-only">{$t('nav.toggleTheme')}</span>
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end">
					<DropdownMenu.Item onclick={() => setMode('light')} class="cursor-pointer">
						<Sun class="mr-2 h-4 w-4" />
						{$t('nav.theme.light')}
					</DropdownMenu.Item>
					<DropdownMenu.Item onclick={() => setMode('dark')} class="cursor-pointer">
						<Moon class="mr-2 h-4 w-4" />
						{$t('nav.theme.dark')}
					</DropdownMenu.Item>
					<DropdownMenu.Item onclick={() => setMode('system')} class="cursor-pointer">
						<Monitor class="mr-2 h-4 w-4" />
						{$t('nav.theme.system')}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
			<Button href="/login">{$t('nav.signIn')}</Button>

			<!-- Mobile menu for the left nav links -->
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button variant="ghost" size="icon" class="md:hidden" {...props}>
							<Menu class="h-5 w-5" />
							<span class="sr-only">{$t('nav.toggleMenu')}</span>
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content class="w-56" align="end">
					<DropdownMenu.Item>
						<a href="/explore" class="flex w-full items-center">
							<Compass class="mr-2 h-4 w-4" />
							{$t('nav.explore')}
						</a>
					</DropdownMenu.Item>
					<DropdownMenu.Item>
						<a href="/quick-play" class="flex w-full items-center">
							<Zap class="mr-2 h-4 w-4" />
							{$t('nav.quickPlay')}
						</a>
					</DropdownMenu.Item>
					<DropdownMenu.Item>
						<a href="/daily" class="flex w-full items-center">
							<CalendarDays class="mr-2 h-4 w-4" />
							{$t('nav.daily')}
						</a>
					</DropdownMenu.Item>
					<DropdownMenu.Item>
						<a href="/contact" class="flex w-full items-center">
							<Mail class="mr-2 h-4 w-4" />
							{$t('nav.contact')}
						</a>
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>
	{/if}
	</div>
</header>
