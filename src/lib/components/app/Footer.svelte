<script lang="ts">
	import { t } from 'svelte-i18n';
	import { auth } from '$lib/stores/auth.svelte';
	import { openCookieSettings } from '$lib/analytics';
</script>

<footer class="border-t bg-muted/30">
	<div class="container py-12">
		<div class="grid gap-8 md:grid-cols-4">
			<!-- Brand -->
			<div class="md:col-span-2">
				<a href="/" class="flex items-center gap-2 mb-4">
					<img src="/favicon.png" alt={$t('common.brand')} class="h-8 w-8" />
					<span class="font-bold text-lg">{$t('common.brand')}</span>
				</a>
				<p class="text-sm text-muted-foreground max-w-sm">
					{$t('landing.hero.description')}
				</p>
			</div>

			<!-- Navigation -->
			<div>
				<h4 class="font-semibold mb-4">{$t('footer.navigation')}</h4>
				<ul class="space-y-2 text-sm">
					<li>
						<a href="/explore" class="text-muted-foreground hover:text-primary transition-colors">
							{$t('footer.links.explore')}
						</a>
					</li>
					<li>
						<a href="/daily" class="text-muted-foreground hover:text-primary transition-colors">
							{$t('nav.daily')}
						</a>
					</li>
					<li>
						<a href="/quick-play" class="text-muted-foreground hover:text-primary transition-colors">
							{$t('nav.quickPlay')}
						</a>
					</li>
					<li>
						<a href="/foretag" class="text-muted-foreground hover:text-primary transition-colors">
							{$t('business.footerLink')}
						</a>
					</li>
					<li>
						<a href="/guide" class="text-muted-foreground hover:text-primary transition-colors">
							{$t('footer.links.guide')}
						</a>
					</li>
					<li>
						<a href="/contact" class="text-muted-foreground hover:text-primary transition-colors">
							{$t('footer.links.contact')}
						</a>
					</li>
					{#if !auth.isAuthenticated}
						<li>
							<a href="/login" class="text-muted-foreground hover:text-primary transition-colors">
								{$t('footer.links.login')}
							</a>
						</li>
						<li>
							<a href="/register" class="text-muted-foreground hover:text-primary transition-colors">
								{$t('footer.links.register')}
							</a>
						</li>
					{/if}
				</ul>
			</div>

			<!-- Legal -->
			<div>
				<h4 class="font-semibold mb-4">{$t('footer.legal')}</h4>
				<ul class="space-y-2 text-sm">
					<li>
						<a href="/privacy" class="text-muted-foreground hover:text-primary transition-colors">
							{$t('footer.links.privacy')}
						</a>
					</li>
					<li>
						<a href="/terms" class="text-muted-foreground hover:text-primary transition-colors">
							{$t('footer.links.terms')}
						</a>
					</li>
					<li>
						<button
							type="button"
							onclick={openCookieSettings}
							class="text-muted-foreground hover:text-primary transition-colors"
						>
							{$t('footer.links.cookieSettings')}
						</button>
					</li>
				</ul>
			</div>
		</div>

		<!-- Bottom bar -->
		<div class="mt-8 pt-8 border-t flex flex-col md:flex-row justify-between items-center gap-4">
			<p class="text-sm text-muted-foreground">
				{$t('footer.copyright', { values: { year: new Date().getFullYear() } })}
			</p>
			<p class="text-sm text-muted-foreground">
				{$t('footer.createdBy')}
			</p>
		</div>
	</div>
</footer>
