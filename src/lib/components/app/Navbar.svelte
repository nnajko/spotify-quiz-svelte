<script lang="ts">
	import Tip from '$lib/components/app/Tip.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { untrack, type Component } from 'svelte';
	import { auth } from '$lib/stores/auth.svelte';
	import { credits } from '$lib/stores/credits.svelte';
	import { generations } from '$lib/stores/generations.svelte';
	import { t, locale, setLocale, enableLanguageSwitcher } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import LanguageSwitcher from './LanguageSwitcher.svelte';
	import {
		Music,
		LayoutDashboard,
		Trophy,
		LogOut,
		User,
		Menu,
		Sun,
		Moon,
		Coins,
		Shield,
		Mail,
		Compass,
		Settings,
		Bookmark,
		Zap,
		CalendarDays,
		Plus,
		Play,
		ChevronDown,
		CircleHelp,
		LoaderCircle
	} from '@lucide/svelte';
	import { setMode, userPrefersMode } from 'mode-watcher';
	import { activeSeasons } from '$lib/seasons';

	interface NavLink {
		href: string;
		labelKey: string;
		icon: Component;
	}

	/** The season page that's running (julquiz in Nov–Dec …). Menus only render when opened, so no SSR mismatch. */
	const seasonLinks: NavLink[] = activeSeasons().map((season) => ({
		href: `/${season.slug}`,
		labelKey: `seasons.${season.slug}.name`,
		icon: season.icon
	}));

	/** Everything under "Spela": ready-made quizzes that need no account. */
	const playLinks: NavLink[] = [
		...seasonLinks,
		{ href: '/explore', labelKey: 'nav.explore', icon: Compass },
		{ href: '/daily', labelKey: 'nav.daily', icon: CalendarDays },
		{ href: '/quick-play', labelKey: 'nav.quickPlay', icon: Zap }
	];

	const publicLinks: NavLink[] = [
		{ href: '/explore', labelKey: 'nav.explore', icon: Compass },
		{ href: '/daily', labelKey: 'nav.daily', icon: CalendarDays },
		{ href: '/guide', labelKey: 'nav.howItWorks', icon: CircleHelp }
	];

	const languages = [
		{ code: 'sv', label: 'Svenska' },
		{ code: 'en', label: 'English' }
	];

	const isPlayActive = $derived(playLinks.some((l) => isActive(l.href)));

	async function handleLogout() {
		await auth.logout();
		goto('/login');
	}

	function isActive(href: string): boolean {
		return page.url.pathname.startsWith(href);
	}

	function linkClass(active: boolean): string {
		return `flex items-center gap-2 whitespace-nowrap text-sm font-medium transition-colors hover:text-primary ${
			active ? 'text-primary' : 'text-muted-foreground'
		}`;
	}

	// Credits for the badge: fetched once and then only when older than a minute, so moving between
	// pages (the navbar is rendered per page) doesn't refetch every time.
	$effect(() => {
		if (auth.isAuthenticated) {
			untrack(() => credits.refreshIfStale());
		}
	});

	// Track background quiz generations on every app page (badge + "quiz ready" toast)
	$effect(() => {
		if (auth.isAuthenticated) {
			untrack(() => generations.start());
		} else {
			generations.stop();
		}
	});
</script>

{#snippet menuLink(link: NavLink)}
	<DropdownMenu.Item>
		{#snippet child({ props })}
			<a href={link.href} {...props} class="{props.class} cursor-pointer">
				<link.icon class="h-4 w-4" aria-hidden="true" />
				{$t(link.labelKey)}
			</a>
		{/snippet}
	</DropdownMenu.Item>
{/snippet}

{#snippet preferenceItems()}
	<DropdownMenu.Label class="text-xs font-normal text-muted-foreground">{$t('nav.themeLabel')}</DropdownMenu.Label>
	<DropdownMenu.RadioGroup
		value={userPrefersMode.current}
		onValueChange={(v) => setMode(v as 'light' | 'dark' | 'system')}
	>
		<DropdownMenu.RadioItem value="light" class="cursor-pointer">{$t('nav.theme.light')}</DropdownMenu.RadioItem>
		<DropdownMenu.RadioItem value="dark" class="cursor-pointer">{$t('nav.theme.dark')}</DropdownMenu.RadioItem>
		<DropdownMenu.RadioItem value="system" class="cursor-pointer">{$t('nav.theme.system')}</DropdownMenu.RadioItem>
	</DropdownMenu.RadioGroup>
	{#if enableLanguageSwitcher}
		<DropdownMenu.Separator />
		<DropdownMenu.Label class="text-xs font-normal text-muted-foreground">{$t('language.label')}</DropdownMenu.Label>
		<DropdownMenu.RadioGroup value={$locale ?? 'sv'} onValueChange={(v) => setLocale(v)}>
			{#each languages as lang (lang.code)}
				<DropdownMenu.RadioItem value={lang.code} class="cursor-pointer">{lang.label}</DropdownMenu.RadioItem>
			{/each}
		</DropdownMenu.RadioGroup>
	{/if}
{/snippet}

<header class="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
	<div class="container flex h-14 items-center gap-2">
		<!-- Logo -->
		<a href="/" class="mr-2 flex shrink-0 items-center space-x-2 lg:mr-4">
			<div class="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
				<Music class="h-4 w-4 text-primary-foreground" />
			</div>
			<span class="hidden font-bold sm:inline-block">{$t('common.brand')}</span>
		</a>

		{#if auth.isAuthenticated}
			<!-- Desktop: the three main intents – play, my quizzes and create (the button on the right) -->
			<nav aria-label={$t('nav.mainNavigation')} class="hidden md:flex md:flex-1 md:items-center md:gap-6">
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							<button type="button" {...props} class={linkClass(isPlayActive)}>
								<Play class="h-4 w-4" aria-hidden="true" />
								{$t('nav.play')}
								<ChevronDown class="h-3.5 w-3.5" aria-hidden="true" />
							</button>
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content align="start" class="w-52">
						{#each playLinks as link (link.href)}
							{@render menuLink(link)}
						{/each}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
				<a href="/quizzes" class={linkClass(page.url.pathname === '/quizzes')}>
					<Trophy class="h-4 w-4" aria-hidden="true" />
					{$t('nav.myQuizzes')}
				</a>
			</nav>

			<div class="flex flex-1 items-center justify-end gap-1.5 sm:gap-2 md:flex-none">
				{#if generations.count > 0}
					<!-- Background quiz generation in progress -->
					<a
						href="/quizzes"
						class="flex items-center gap-1.5 rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/20"
						aria-live="polite"
					>
						<LoaderCircle class="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
						<span class="sr-only lg:not-sr-only">{$t('ux.generation.navBadge')}</span>
					</a>
				{/if}

				<!-- Credits: compact; the profile menu has the label and the link to buy more -->
				<Tip content={$t('nav.credits.tooltip')}>
					<a
						href="/credits"
						class="flex items-center gap-1 rounded-md px-2 py-1 text-sm font-medium transition-colors hover:bg-muted"
					>
						<Coins class="h-4 w-4 text-amber-500" aria-hidden="true" />
						<span class="tabular-nums">{credits.available}</span>
						<span class="sr-only">{$t('nav.credits.label')}</span>
					</a>
				</Tip>

				<Button href="/quizzes/new" size="sm" class="gap-1.5">
					<Plus class="h-4 w-4" aria-hidden="true" />
					<span class="sr-only sm:not-sr-only">{$t('nav.createQuiz')}</span>
				</Button>

				<!-- Profile menu: everything that isn't one of the three main intents -->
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
					<DropdownMenu.Content class="w-60" align="end">
						<DropdownMenu.Label class="font-normal">
							<div class="flex flex-col space-y-1">
								<p class="text-sm font-medium leading-none">
									{auth.user?.firstName}
									{auth.user?.lastName}
								</p>
								<p class="truncate text-xs leading-none text-muted-foreground">
									{auth.user?.email}
								</p>
							</div>
						</DropdownMenu.Label>
						<DropdownMenu.Separator />
						{@render menuLink({ href: '/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard })}
						{@render menuLink({ href: '/favorites', labelKey: 'nav.favorites', icon: Bookmark })}
						<DropdownMenu.Item>
							{#snippet child({ props })}
								<a href="/credits" {...props} class="{props.class} cursor-pointer">
									<Coins class="h-4 w-4 text-amber-500" aria-hidden="true" />
									{$t('nav.creditsMenu')}
									<span class="ml-auto tabular-nums text-muted-foreground">{credits.available}</span>
								</a>
							{/snippet}
						</DropdownMenu.Item>
						{@render menuLink({ href: '/settings', labelKey: 'nav.settings', icon: Settings })}
						{@render menuLink({ href: '/contact', labelKey: 'nav.contact', icon: Mail })}
						{#if auth.isAdmin}
							{@render menuLink({ href: '/admin', labelKey: 'admin.nav.title', icon: Shield })}
						{/if}
						<DropdownMenu.Separator />
						{@render preferenceItems()}
						<DropdownMenu.Separator />
						<DropdownMenu.Item onclick={handleLogout} class="cursor-pointer text-destructive">
							<LogOut class="h-4 w-4" />
							{$t('nav.logOut')}
						</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>

				<!-- Mobile menu: the same three intents as the desktop bar -->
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
						{@render menuLink({ href: '/quizzes/new', labelKey: 'nav.createQuiz', icon: Plus })}
						{@render menuLink({ href: '/quizzes', labelKey: 'nav.myQuizzes', icon: Trophy })}
						<DropdownMenu.Separator />
						<DropdownMenu.Label class="text-xs font-normal text-muted-foreground">{$t('nav.play')}</DropdownMenu.Label>
						{#each playLinks as link (link.href)}
							{@render menuLink(link)}
						{/each}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</div>
		{:else}
			<nav aria-label={$t('nav.mainNavigation')} class="hidden flex-1 items-center gap-6 md:flex">
				{#each publicLinks as link (link.href)}
					<a href={link.href} class={linkClass(isActive(link.href))}>
						<link.icon class="h-4 w-4" aria-hidden="true" />
						{$t(link.labelKey)}
					</a>
				{/each}
			</nav>

			<div class="flex flex-1 items-center justify-end gap-1.5 sm:gap-2 md:flex-none">
				<LanguageSwitcher />

				<!-- Theme -->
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
					<DropdownMenu.Content align="end" class="w-44">
						{@render preferenceItems()}
					</DropdownMenu.Content>
				</DropdownMenu.Root>

				<a
					href="/login"
					class="hidden whitespace-nowrap px-2 text-sm font-medium text-muted-foreground transition-colors hover:text-primary sm:inline"
				>
					{$t('nav.signIn')}
				</a>
				<Button href="/register" size="sm" class="whitespace-nowrap">{$t('nav.getStartedFree')}</Button>

				<!-- Mobile menu -->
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
						{#each seasonLinks as link (link.href)}
							{@render menuLink(link)}
						{/each}
						{#each publicLinks as link (link.href)}
							{@render menuLink(link)}
						{/each}
						{@render menuLink({ href: '/quick-play', labelKey: 'nav.quickPlay', icon: Zap })}
						<DropdownMenu.Separator />
						{@render menuLink({ href: '/login', labelKey: 'nav.signIn', icon: User })}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</div>
		{/if}
	</div>
</header>
