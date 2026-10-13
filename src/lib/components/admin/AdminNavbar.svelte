<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { auth } from '$lib/stores/auth.svelte';
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import { Separator } from '$lib/components/ui/separator';
	import LanguageSwitcher from '$lib/components/app/LanguageSwitcher.svelte';
	import {
		Shield,
		LayoutDashboard,
		ArrowLeft,
		LogOut,
		User,
		Menu,
		Sun,
		Moon,
		Monitor,
		MailCheck,
		CalendarDays,
		Flag
	} from '@lucide/svelte';
	import { setMode } from 'mode-watcher';
	import { getUnreadContactMessagesCount } from '$lib/api/admin';
	import { getOpenQuizReportCount } from '$lib/api/reports';

	let unreadCount = $state(0);
	let openReportCount = $state(0);

	// Dashboard plus time-sensitive tools; other links are on the dashboard page itself
	const navItems = [
		{ href: '/admin', labelKey: 'admin.nav.dashboard', icon: LayoutDashboard },
		{ href: '/admin/reengagement', labelKey: 'admin.nav.reengagement', icon: MailCheck },
		{ href: '/admin/daily', labelKey: 'admin.nav.daily', icon: CalendarDays },
		{ href: '/admin/reports', labelKey: 'admin.nav.reports', icon: Flag }
	];

	function badgeCount(href: string): number {
		if (href === '/admin') return unreadCount;
		if (href === '/admin/reports') return openReportCount;
		return 0;
	}

	async function fetchUnreadCount() {
		const result = await getUnreadContactMessagesCount();
		if (result.success) {
			unreadCount = result.data.count;
		}
		const reports = await getOpenQuizReportCount();
		if (reports.success) {
			openReportCount = reports.data.count;
		}
	}

	onMount(() => {
		fetchUnreadCount();
		// Poll every 60 seconds for new messages
		const interval = setInterval(fetchUnreadCount, 60000);
		return () => clearInterval(interval);
	});

	async function handleLogout() {
		await auth.logout();
		goto('/login');
	}

	function isActive(href: string): boolean {
		const pathname = page.url.pathname as string;
		if (href === '/admin') {
			return pathname === '/admin';
		}
		return pathname.startsWith(href);
	}
</script>

<header
	class="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60"
>
	<div class="container flex h-14 items-center">
		<!-- Logo -->
		<a href="/admin" class="mr-6 flex items-center space-x-2">
			<div class="flex h-8 w-8 items-center justify-center rounded-md bg-destructive">
				<Shield class="h-4 w-4 text-destructive-foreground" />
			</div>
			<span class="hidden font-bold sm:inline-block">{$t('admin.nav.title')}</span>
		</a>

		<!-- Desktop Navigation -->
		<nav aria-label={$t('nav.mainNavigation')} class="hidden md:flex md:flex-1 md:items-center md:gap-6">
			{#each navItems as item}
				<a
					href={item.href}
					class="flex items-center gap-2 text-sm font-medium transition-colors hover:text-primary {isActive(
						item.href
					)
						? 'text-primary'
						: 'text-muted-foreground'}"
				>
					<item.icon class="h-4 w-4" />
					{$t(item.labelKey)}
				<!-- Unread messages on the dashboard, open player reports on Rapporter -->
				{#if badgeCount(item.href) > 0}
					<span
						class="flex h-5 min-w-5 items-center justify-center rounded-full bg-yellow-500 px-1.5 text-xs font-medium text-yellow-950"
						aria-label={item.href === '/admin'
							? $t('common.unreadMessages', { values: { count: unreadCount } })
							: $t('admin.reports.openBadge', { values: { count: openReportCount } })}
					>
						<span aria-hidden="true">{badgeCount(item.href)}</span>
					</span>
				{/if}
			</a>
		{/each}
	</nav>

		<div class="flex flex-1 items-center justify-end gap-2">
			<!-- Back to App -->
			<Button variant="outline" size="sm" href="/dashboard" class="hidden sm:flex">
				<ArrowLeft class="mr-2 h-4 w-4" />
				{$t('admin.nav.backToApp')}
			</Button>

			<Separator orientation="vertical" class="h-6" />

			<!-- Language Switcher -->
			<LanguageSwitcher />

			<!-- Theme Toggle -->
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button variant="ghost" size="icon" {...props}>
							<Sun
								class="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0"
							/>
							<Moon
								class="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100"
							/>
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
						<div class="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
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
						<a href="/dashboard" class="flex w-full items-center">
							<ArrowLeft class="mr-2 h-4 w-4" />
							{$t('admin.nav.backToApp')}
						</a>
					</DropdownMenu.Item>
					<DropdownMenu.Item onclick={handleLogout} class="cursor-pointer text-destructive">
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
							<a href={item.href} class="flex w-full items-center justify-between">
								<span class="flex items-center">
									<item.icon class="mr-2 h-4 w-4" />
									{$t(item.labelKey)}
								</span>
								{#if badgeCount(item.href) > 0}
									<span class="flex h-5 min-w-5 items-center justify-center rounded-full bg-yellow-500 px-1.5 text-xs font-medium text-yellow-950">
										{badgeCount(item.href)}
									</span>
								{/if}
							</a>
						</DropdownMenu.Item>
					{/each}
					<DropdownMenu.Separator />
					<DropdownMenu.Item>
						<a href="/dashboard" class="flex w-full items-center">
							<ArrowLeft class="mr-2 h-4 w-4" />
							{$t('admin.nav.backToApp')}
						</a>
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>
	</div>
</header>
