<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { t } from '$lib/i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import * as Sidebar from '$lib/components/ui/sidebar';
	import * as Breadcrumb from '$lib/components/ui/breadcrumb';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import * as Avatar from '$lib/components/ui/avatar';
	import { Button } from '$lib/components/ui/button';
	import { Separator } from '$lib/components/ui/separator';
	import { Kbd } from '$lib/components/ui/kbd';
	import { findAdminNav } from './nav';
	import { mode, setMode } from 'mode-watcher';
	import { ExternalLink, LogOut, Monitor, Moon, Search, Sun } from '@lucide/svelte';

	let { onOpenCommand }: { onOpenCommand: () => void } = $props();

	const current = $derived(findAdminNav(page.url));
	const isMac = $derived(typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform));

	const initials = $derived(
		`${auth.user?.firstName?.[0] ?? ''}${auth.user?.lastName?.[0] ?? ''}`.toUpperCase() || 'A'
	);

	async function logout() {
		await auth.logout();
		goto('/login');
	}
</script>

<header
	class="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/70 sm:px-4"
>
	<Sidebar.Trigger class="-ml-1" aria-label={$t('admin.shell.toggleSidebar')} />
	<Separator orientation="vertical" class="mr-1 h-4! hidden sm:block" />

	<Breadcrumb.Root class="min-w-0">
		<Breadcrumb.List class="flex-nowrap">
			<Breadcrumb.Item class="hidden md:inline-flex">
				<Breadcrumb.Link href="/admin">Admin</Breadcrumb.Link>
			</Breadcrumb.Item>
			{#if current && current.item.href !== '/admin' && $t(current.group.labelKey) !== $t(current.item.labelKey)}
				<Breadcrumb.Separator class="hidden md:block" />
				<Breadcrumb.Item class="hidden md:inline-flex">
					<span class="text-muted-foreground">{$t(current.group.labelKey)}</span>
				</Breadcrumb.Item>
				<Breadcrumb.Separator class="hidden md:block" />
				<Breadcrumb.Item class="min-w-0">
					<Breadcrumb.Page class="truncate">{$t(current.item.labelKey)}</Breadcrumb.Page>
				</Breadcrumb.Item>
			{:else if current}
				<Breadcrumb.Separator class="hidden md:block" />
				<Breadcrumb.Item class="min-w-0">
					<Breadcrumb.Page>{$t(current.item.labelKey)}</Breadcrumb.Page>
				</Breadcrumb.Item>
			{/if}
		</Breadcrumb.List>
	</Breadcrumb.Root>

	<div class="ml-auto flex items-center gap-1.5">
		<Button
			variant="outline"
			size="sm"
			class="h-8 w-9 justify-center px-0 text-muted-foreground sm:w-56 sm:justify-start sm:px-3"
			onclick={onOpenCommand}
			aria-label={$t('admin.shell.command.open')}
		>
			<Search class="size-4" aria-hidden="true" />
			<span class="hidden sm:inline">{$t('admin.shell.command.button')}</span>
			<Kbd class="ml-auto hidden sm:inline-flex">{isMac ? '⌘' : 'Ctrl'} K</Kbd>
		</Button>

		<DropdownMenu.Root>
			<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="ghost" size="icon" class="size-8" aria-label={$t('admin.shell.theme')}>
							{#if mode.current === 'dark'}
								<Moon class="size-4" aria-hidden="true" />
							{:else}
								<Sun class="size-4" aria-hidden="true" />
							{/if}
						</Button>
					{/snippet}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content align="end">
				<DropdownMenu.Item onclick={() => setMode('light')}>
					<Sun class="mr-2 size-4" aria-hidden="true" />{$t('nav.theme.light')}
				</DropdownMenu.Item>
				<DropdownMenu.Item onclick={() => setMode('dark')}>
					<Moon class="mr-2 size-4" aria-hidden="true" />{$t('nav.theme.dark')}
				</DropdownMenu.Item>
				<DropdownMenu.Item onclick={() => setMode('system')}>
					<Monitor class="mr-2 size-4" aria-hidden="true" />{$t('nav.theme.system')}
				</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>

		<DropdownMenu.Root>
			<DropdownMenu.Trigger>
				{#snippet child({ props })}
					<button
						{...props}
						class="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
						aria-label={$t('admin.shell.account')}
					>
						<Avatar.Root class="size-8">
							<Avatar.Fallback class="bg-primary/15 text-xs font-medium text-primary">{initials}</Avatar.Fallback>
						</Avatar.Root>
					</button>
				{/snippet}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content align="end" class="w-56">
				<DropdownMenu.Label class="font-normal">
					<p class="truncate text-sm font-medium">{auth.user?.firstName} {auth.user?.lastName}</p>
					<p class="truncate text-xs text-muted-foreground">{auth.user?.email}</p>
				</DropdownMenu.Label>
				<DropdownMenu.Separator />
				<DropdownMenu.Item onclick={() => goto('/dashboard')}>
					<ExternalLink class="mr-2 size-4" aria-hidden="true" />{$t('admin.shell.toSite')}
				</DropdownMenu.Item>
				<DropdownMenu.Separator />
				<DropdownMenu.Item onclick={logout}>
					<LogOut class="mr-2 size-4" aria-hidden="true" />{$t('nav.logOut')}
				</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</div>
</header>
