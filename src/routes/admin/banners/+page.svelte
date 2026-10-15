<script lang="ts">
	import { onMount } from 'svelte';
	import { t, locale } from '$lib/i18n';
	import { getAllBanners, createBanner, updateBanner, deleteBanner, activateBanner } from '$lib/api/banners';
	import type { Banner } from '$lib/types/api';
	import { askConfirm } from '$lib/stores/confirm.svelte';
	import { translateError } from '$lib/utils/translate-error';
	import { formatDateTime } from '$lib/utils/date-format';
	import PageHeader from '$lib/components/admin/PageHeader.svelte';
	import StatusDot from '$lib/components/admin/StatusDot.svelte';
	import ResponsiveDialog from '$lib/components/app/ResponsiveDialog.svelte';
	import * as Card from '$lib/components/ui/card';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import * as Empty from '$lib/components/ui/empty';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Switch } from '$lib/components/ui/switch';
	import { Skeleton } from '$lib/components/ui/skeleton';
	import { toast } from 'svelte-sonner';
	import { Ellipsis, ExternalLink, Loader2, Megaphone, Pencil, Plus, Trash2 } from '@lucide/svelte';

	let banners = $state<Banner[]>([]);
	let isLoading = $state(true);

	// One dialog for create and edit
	let dialogOpen = $state(false);
	let editing = $state<Banner | null>(null);
	let form = $state({ text: '', linkUrl: '', linkLabel: '', activate: false });
	let saving = $state(false);
	let togglingId = $state<string | null>(null);

	const lang = $derived($locale ?? 'sv');
	const active = $derived(banners.find((b) => b.isActive) ?? null);

	async function load() {
		isLoading = true;
		const result = await getAllBanners();
		if (result.success) banners = result.data;
		else toast.error(translateError(result.error));
		isLoading = false;
	}

	function openCreate() {
		editing = null;
		form = { text: '', linkUrl: '', linkLabel: '', activate: false };
		dialogOpen = true;
	}

	function openEdit(banner: Banner) {
		editing = banner;
		form = { text: banner.text, linkUrl: banner.linkUrl ?? '', linkLabel: banner.linkLabel ?? '', activate: banner.isActive };
		dialogOpen = true;
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (!form.text.trim()) return;
		saving = true;
		const payload = {
			text: form.text.trim(),
			linkUrl: form.linkUrl.trim() || null,
			linkLabel: form.linkUrl.trim() ? form.linkLabel.trim() || null : null
		};
		const result = editing
			? await updateBanner(editing.id, payload)
			: await createBanner({ ...payload, activate: form.activate });
		saving = false;
		if (result.success) {
			toast.success(editing ? $t('admin.banners.toast.updated') : $t('admin.banners.toast.created'));
			dialogOpen = false;
			await load();
		} else {
			toast.error(editing ? $t('admin.banners.toast.updateError') : $t('admin.banners.toast.createError'), {
				description: translateError(result.error)
			});
		}
	}

	async function remove(banner: Banner) {
		const ok = await askConfirm({
			title: $t('admin.banners.deleteDialog.title'),
			description: $t('admin.banners.deleteDialog.description'),
			confirmLabel: $t('common.delete'),
			destructive: true
		});
		if (!ok) return;
		const result = await deleteBanner(banner.id);
		if (result.success) {
			toast.success($t('admin.banners.toast.deleted'));
			await load();
		} else {
			toast.error($t('admin.banners.toast.deleteError'), { description: translateError(result.error) });
		}
	}

	async function toggleActive(banner: Banner, on: boolean) {
		togglingId = banner.id;
		const result = await activateBanner(on ? banner.id : null);
		togglingId = null;
		if (result.success) {
			toast.success(on ? $t('admin.banners.toast.activated') : $t('admin.banners.toast.deactivated'));
			await load();
		} else {
			toast.error(translateError(result.error));
		}
	}

	onMount(load);
</script>

<PageHeader title={$t('admin.banners.title')} description={$t('admin.banners.description')}>
	{#snippet actions()}
		<Button onclick={openCreate}><Plus class="size-4" aria-hidden="true" />{$t('admin.banners.create')}</Button>
	{/snippet}
</PageHeader>

<!-- Live preview of what visitors see -->
<Card.Root class="mb-4 gap-3">
	<Card.Header>
		<Card.Title class="text-sm">{$t('admin.banners.livePreview')}</Card.Title>
	</Card.Header>
	<Card.Content>
		{#if active}
			<div class="flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-center text-sm text-primary-foreground">
				<Megaphone class="size-4 shrink-0" aria-hidden="true" />
				<span>{active.text}</span>
				{#if active.linkUrl}<span class="font-semibold underline">{active.linkLabel || active.linkUrl}</span>{/if}
			</div>
		{:else}
			<p class="text-sm text-muted-foreground">{$t('admin.banners.noneActive')}</p>
		{/if}
	</Card.Content>
</Card.Root>

{#if isLoading && banners.length === 0}
	<div class="space-y-2">
		{#each Array(3) as _, i (i)}<Skeleton class="h-20 w-full rounded-xl" />{/each}
	</div>
{:else if banners.length === 0}
	<Card.Root>
		<Card.Content>
			<Empty.Root>
				<Empty.Header>
					<Empty.Media variant="icon"><Megaphone aria-hidden="true" /></Empty.Media>
					<Empty.Title>{$t('admin.banners.empty')}</Empty.Title>
					<Empty.Description>{$t('admin.banners.emptyDescription')}</Empty.Description>
				</Empty.Header>
				<Empty.Content>
					<Button onclick={openCreate}><Plus class="size-4" aria-hidden="true" />{$t('admin.banners.create')}</Button>
				</Empty.Content>
			</Empty.Root>
		</Card.Content>
	</Card.Root>
{:else}
	<ul class="divide-y overflow-hidden rounded-xl border bg-card">
		{#each banners as banner (banner.id)}
			<li class="flex items-start gap-4 p-4 {banner.isActive ? 'bg-primary/5' : ''}">
				<Switch
					class="mt-0.5"
					checked={banner.isActive}
					disabled={togglingId !== null}
					onCheckedChange={(on) => toggleActive(banner, on)}
					aria-label={banner.isActive ? $t('admin.banners.deactivate') : $t('admin.banners.activate')}
				/>
				<div class="min-w-0 flex-1 space-y-1">
					<p class="text-sm">{banner.text}</p>
					{#if banner.linkUrl}
						<p class="flex items-center gap-1 truncate text-xs text-muted-foreground">
							<ExternalLink class="size-3 shrink-0" aria-hidden="true" />
							<span class="font-medium">{banner.linkLabel || banner.linkUrl}</span>
							<span class="truncate font-mono">{banner.linkUrl}</span>
						</p>
					{/if}
					<div class="flex items-center gap-2">
						{#if banner.isActive}<StatusDot tone="success">{$t('admin.banners.active')}</StatusDot>{/if}
						<span class="text-xs text-muted-foreground">{formatDateTime(banner.created, lang)}</span>
					</div>
				</div>
				{#if togglingId === banner.id}
					<Loader2 class="size-4 animate-spin text-muted-foreground" aria-hidden="true" />
				{/if}
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							<Button {...props} variant="ghost" size="icon" class="size-8" aria-label={$t('admin.table.rowActions', { values: { name: banner.text } })}>
								<Ellipsis class="size-4" aria-hidden="true" />
							</Button>
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content align="end">
						<DropdownMenu.Item onclick={() => openEdit(banner)}>
							<Pencil class="mr-2 size-4" aria-hidden="true" />{$t('admin.banners.editDialog.title')}
						</DropdownMenu.Item>
						<DropdownMenu.Separator />
						<DropdownMenu.Item class="text-destructive focus:text-destructive" onclick={() => remove(banner)}>
							<Trash2 class="mr-2 size-4" aria-hidden="true" />{$t('common.delete')}
						</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</li>
		{/each}
	</ul>
{/if}

<ResponsiveDialog
	bind:open={dialogOpen}
	title={editing ? $t('admin.banners.editDialog.title') : $t('admin.banners.createDialog.title')}
	description={editing ? undefined : $t('admin.banners.createDialog.description')}
>
	<form class="space-y-4" onsubmit={save}>
		<div class="space-y-2">
			<Label for="banner-text">{$t('admin.banners.field.text')}</Label>
			<Input id="banner-text" bind:value={form.text} maxlength={500} />
		</div>
		<div class="grid gap-3 sm:grid-cols-2">
			<div class="space-y-2">
				<Label for="banner-link-url">{$t('admin.banners.field.linkUrl')}</Label>
				<Input id="banner-link-url" type="url" placeholder={$t('admin.banners.field.linkUrlPlaceholder')} bind:value={form.linkUrl} maxlength={500} />
			</div>
			<div class="space-y-2">
				<Label for="banner-link-label">{$t('admin.banners.field.linkLabel')}</Label>
				<Input
					id="banner-link-label"
					placeholder={$t('admin.banners.field.linkLabelPlaceholder')}
					bind:value={form.linkLabel}
					maxlength={100}
					disabled={!form.linkUrl.trim()}
				/>
			</div>
		</div>
		{#if !editing}
			<div class="flex items-center gap-3">
				<Switch id="banner-activate" bind:checked={form.activate} />
				<Label for="banner-activate">{$t('admin.banners.field.activate')}</Label>
			</div>
		{/if}
		<div class="flex justify-end gap-2 pt-2">
			<Button type="button" variant="outline" onclick={() => (dialogOpen = false)}>{$t('common.cancel')}</Button>
			<Button type="submit" disabled={saving || !form.text.trim()}>
				{#if saving}<Loader2 class="size-4 animate-spin" aria-hidden="true" />{/if}
				{editing ? $t('common.save') : $t('admin.banners.create')}
			</Button>
		</div>
	</form>
</ResponsiveDialog>
