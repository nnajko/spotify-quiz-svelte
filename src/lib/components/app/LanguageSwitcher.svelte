<script lang="ts">
	import { locale, setLocale, t, enableLanguageSwitcher } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import { Languages, Check } from '@lucide/svelte';

	const languages = [
		{ code: 'en', label: 'English' },
		{ code: 'sv', label: 'Svenska' }
	];

	function handleLocaleChange(code: string) {
		setLocale(code);
	}
</script>

{#if enableLanguageSwitcher}
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant="ghost" size="icon">
					<Languages class="h-5 w-5" />
					<span class="sr-only">{$t('language.label')}</span>
				</Button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="end">
			{#each languages as lang}
				<DropdownMenu.Item onclick={() => handleLocaleChange(lang.code)}>
					<span class="flex items-center gap-2">
						{#if $locale === lang.code}
							<Check class="h-4 w-4" />
						{:else}
							<span class="w-4"></span>
						{/if}
						{lang.label}
					</span>
				</DropdownMenu.Item>
			{/each}
		</DropdownMenu.Content>
	</DropdownMenu.Root>
{/if}
