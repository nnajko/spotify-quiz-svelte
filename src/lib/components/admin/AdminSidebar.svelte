<script lang="ts">
	import { page } from '$app/state';
	import { t } from '$lib/i18n';
	import * as Sidebar from '$lib/components/ui/sidebar';
	import { useSidebar } from '$lib/components/ui/sidebar';
	import { adminNav } from './nav';
	import { adminBadges } from '$lib/stores/admin-badges.svelte';
	import { ArrowLeft, Music } from '@lucide/svelte';

	const sidebar = useSidebar();

	function closeOnMobile() {
		if (sidebar.isMobile) sidebar.setOpenMobile(false);
	}
</script>

<Sidebar.Root collapsible="icon">
	<Sidebar.Header>
		<Sidebar.Menu>
			<Sidebar.MenuItem>
				<Sidebar.MenuButton size="lg" tooltipContent="Quizlas Admin">
					{#snippet child({ props })}
						<a href="/admin" {...props} onclick={closeOnMobile}>
							<span
								class="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"
							>
								<Music class="size-4" aria-hidden="true" />
							</span>
							<span class="grid flex-1 text-left leading-tight">
								<span class="truncate font-semibold">Quizlas</span>
								<span class="truncate text-xs text-muted-foreground">{$t('admin.shell.subtitle')}</span>
							</span>
						</a>
					{/snippet}
				</Sidebar.MenuButton>
			</Sidebar.MenuItem>
		</Sidebar.Menu>
	</Sidebar.Header>

	<Sidebar.Content>
		{#each adminNav as group (group.labelKey)}
			<Sidebar.Group>
				<Sidebar.GroupLabel>{$t(group.labelKey)}</Sidebar.GroupLabel>
				<Sidebar.GroupContent>
					<Sidebar.Menu>
						{#each group.items as item (item.href)}
							{@const count = item.badge ? adminBadges.counts[item.badge] : 0}
							{@const active = item.isActive(page.url)}
							<Sidebar.MenuItem>
								<Sidebar.MenuButton isActive={active} tooltipContent={$t(item.labelKey)}>
									{#snippet child({ props })}
										<a
											href={item.href}
											{...props}
											aria-current={active ? 'page' : undefined}
											onclick={closeOnMobile}
										>
											<item.icon aria-hidden="true" />
											<span>{$t(item.labelKey)}</span>
										</a>
									{/snippet}
								</Sidebar.MenuButton>
								{#if count > 0}
									<Sidebar.MenuBadge
										class="rounded-full bg-primary/15 text-primary peer-data-active/menu-button:text-primary"
										aria-label={$t('admin.shell.badgeLabel', { values: { count } })}
									>
										{count > 99 ? '99+' : count}
									</Sidebar.MenuBadge>
								{/if}
							</Sidebar.MenuItem>
						{/each}
					</Sidebar.Menu>
				</Sidebar.GroupContent>
			</Sidebar.Group>
		{/each}
	</Sidebar.Content>

	<Sidebar.Footer>
		<Sidebar.Menu>
			<Sidebar.MenuItem>
				<Sidebar.MenuButton tooltipContent={$t('admin.shell.toSite')}>
					{#snippet child({ props })}
						<a href="/dashboard" {...props}>
							<ArrowLeft aria-hidden="true" />
							<span>{$t('admin.shell.toSite')}</span>
						</a>
					{/snippet}
				</Sidebar.MenuButton>
			</Sidebar.MenuItem>
		</Sidebar.Menu>
	</Sidebar.Footer>
	<Sidebar.Rail />
</Sidebar.Root>
