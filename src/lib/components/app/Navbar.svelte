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
	import Logo from '$lib/components/brand/Logo.svelte';
	import { feedback } from '$lib/stores/feedback.svelte';
	import {
		LayoutDashboard,
		Trophy,
		LogOut,
		User,
		Coins,
		Shield,
		Mail,
		MessageSquareHeart,
		Settings,
		Bookmark,
		Plus,
		Play,
		LoaderCircle
	} from '@lucide/svelte';
	import { setMode, userPrefersMode } from 'mode-watcher';

	interface NavLink {
		href: string;
		labelKey: string;
		icon: Component;
	}

	const languages = [
		{ code: 'sv', label: 'Svenska' },
		{ code: 'en', label: 'English' }
	];

	/** The one main item: the play page (/spela and its steps). */
	const isPlayActive = $derived(page.url.pathname.startsWith('/spela'));

	async function handleLogout() {
		await auth.logout();
		goto('/login');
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
		<!-- Logo: the Q mark on small screens, the full logo from sm -->
		<a href="/" class="mr-1 flex shrink-0 items-center sm:mr-3" aria-label={$t('common.brand')}>
			<Logo variant="mark" label="" class="h-8 w-8 sm:hidden" />
			<Logo label="" class="hidden h-8 w-auto sm:block" />
		</a>

		<!-- The one main item, for everyone: the play page. Creating and the rest live in the profile menu. -->
		<nav aria-label={$t('nav.mainNavigation')}>
			<Button
				href="/spela"
				variant={isPlayActive ? 'secondary' : 'ghost'}
				size="sm"
				class="gap-1.5 {isPlayActive ? 'text-primary' : ''}"
				aria-current={isPlayActive ? 'page' : undefined}
			>
				<Play class="h-4 w-4" aria-hidden="true" />
				{$t('nav.play')}
			</Button>
		</nav>

		{#if auth.isAuthenticated}
			<div class="flex flex-1 items-center justify-end gap-1.5 sm:gap-2">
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
						class="flex h-10 items-center gap-1 rounded-md px-2 text-sm font-medium transition-colors hover:bg-muted"
					>
						<Coins class="h-4 w-4 text-amber-500" aria-hidden="true" />
						<span class="tabular-nums">{credits.available}</span>
						<span class="sr-only">{$t('nav.credits.label')}</span>
					</a>
				</Tip>

				<!-- Profile menu: creating, your quizzes and everything else (the same menu on every screen size) -->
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
					<DropdownMenu.Content preventScroll={false} class="w-60" align="end">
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
						{@render menuLink({ href: '/skapa', labelKey: 'nav.createQuiz', icon: Plus })}
						{@render menuLink({ href: '/quizzes', labelKey: 'nav.myQuizzes', icon: Trophy })}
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
						<DropdownMenu.Separator />
						{@render menuLink({ href: '/settings', labelKey: 'nav.settings', icon: Settings })}
						{@render menuLink({ href: '/contact', labelKey: 'nav.contact', icon: Mail })}
						<DropdownMenu.Item onclick={() => feedback.show('menu')} class="cursor-pointer">
							<MessageSquareHeart class="h-4 w-4" aria-hidden="true" />
							{$t('feedback.footerLink')}
						</DropdownMenu.Item>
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
			</div>
		{:else}
			<!-- Logged out: play, sign in and one way in. Everything else lives in the footer. -->
			<div class="flex flex-1 items-center justify-end gap-1 sm:gap-2">
				<LanguageSwitcher />
				<a
					href="/login"
					class="inline-flex h-10 items-center whitespace-nowrap rounded-md px-2 text-sm font-medium text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					{$t('nav.signIn')}
				</a>
				<Button href="/register" size="sm" class="whitespace-nowrap">{$t('nav.getStarted')}</Button>
			</div>
		{/if}
	</div>
</header>
