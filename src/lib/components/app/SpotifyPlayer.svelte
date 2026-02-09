<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { spotifyPlayer } from '$lib/stores/spotify-player.svelte';
	import {
		isSpotifyConnected,
		initiateSpotifyAuth,
		getSpotifyToken
	} from '$lib/api/spotify';
	import { t } from '$lib/i18n';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import { Badge } from '$lib/components/ui/badge';
	import { Separator } from '$lib/components/ui/separator';
	import {
		Play,
		Pause,
		Volume2,
		VolumeX,
		Wifi,
		WifiOff,
		Music,
		Loader2,
		Monitor,
		Smartphone,
		Speaker,
		Tv,
		ChevronDown,
		RefreshCw,
		Check
	} from '@lucide/svelte';

	interface Props {
		spotifyTrackId?: string;
		songTitle?: string;
		songArtist?: string;
		showConnectButton?: boolean;
		compact?: boolean;
		hostMode?: boolean;
		hideTrackInfo?: boolean;
		hideConnectionStatus?: boolean;
		onPlay?: () => void;
	}

	let {
		spotifyTrackId,
		songTitle,
		songArtist,
		showConnectButton = true,
		compact = false,
		hostMode = false,
		hideTrackInfo = false,
		hideConnectionStatus = false,
		onPlay
	}: Props = $props();

	let isInitializing = $state(false);
	let hasSpotifyToken = $state(false);
	let deviceMenuOpen = $state(false);

	onMount(() => {
		hasSpotifyToken = isSpotifyConnected();
	});

	// Get the appropriate icon component for a device type
	function getDeviceIcon(type: string) {
		switch (type.toLowerCase()) {
			case 'computer':
				return Monitor;
			case 'smartphone':
				return Smartphone;
			case 'speaker':
				return Speaker;
			case 'tv':
				return Tv;
			default:
				return Music;
		}
	}

	// Get the current device name for display
	const currentDeviceName = $derived(() => {
		if (spotifyPlayer.selectedDeviceId === null) {
			return $t('spotify.player.devices.thisDevice');
		}
		const device = spotifyPlayer.availableDevices.find(d => d.id === spotifyPlayer.selectedDeviceId);
		return device?.name ?? $t('spotify.player.devices.thisDevice');
	});

	// Handle device selection
	async function handleDeviceSelect(deviceId: string | null) {
		const success = await spotifyPlayer.selectDevice(deviceId);
		if (success) {
			deviceMenuOpen = false;
		}
	}

	// Fetch devices when dropdown opens
	function handleDeviceMenuOpen(open: boolean) {
		deviceMenuOpen = open;
		if (open) {
			spotifyPlayer.fetchDevices();
		}
	}

	onDestroy(() => {
		// Don't disconnect on destroy - let the user keep their session
	});

	async function connectSpotify() {
		if (!isSpotifyConnected()) {
			// Store the current URL to return to after auth
			sessionStorage.setItem('spotify_return_url', window.location.href);
			await initiateSpotifyAuth();
		} else {
			await initializePlayer();
		}
	}

	async function initializePlayer() {
		if (spotifyPlayer.isReady || spotifyPlayer.isConnecting) return;

		isInitializing = true;
		const success = await spotifyPlayer.initialize();
		isInitializing = false;

		if (!success && spotifyPlayer.error?.includes('Premium')) {
			// Handle premium requirement gracefully
		}
	}

	async function handlePlay() {
		if (!spotifyTrackId) return;

		if (!spotifyPlayer.isReady) {
			await initializePlayer();
			// Wait a bit for the player to be ready
			await new Promise((resolve) => setTimeout(resolve, 500));
		}

		if (spotifyPlayer.isReady) {
			const success = await spotifyPlayer.playTrack(spotifyTrackId);
			if (success && onPlay) {
				onPlay();
			}
		}
	}

	async function handleTogglePlay() {
		if (spotifyPlayer.isPlaying) {
			await spotifyPlayer.pause();
		} else if (spotifyTrackId) {
			await handlePlay();
		} else {
			await spotifyPlayer.resume();
		}
	}

	function handleVolumeToggle() {
		if (spotifyPlayer.volume > 0) {
			spotifyPlayer.setVolume(0);
		} else {
			spotifyPlayer.setVolume(0.5);
		}
	}

	// Check if we just returned from Spotify auth
	onMount(async () => {
		hasSpotifyToken = isSpotifyConnected();
		
		// If we have a token but player isn't ready, auto-initialize
		if (hasSpotifyToken && !spotifyPlayer.isReady && !spotifyPlayer.isConnecting) {
			await initializePlayer();
		}
	});

	const isCurrentTrack = $derived(
		spotifyPlayer.currentTrack?.id === spotifyTrackId
	);
	const isPlayingThisTrack = $derived(isCurrentTrack && spotifyPlayer.isPlaying);
</script>

{#if hostMode}
	<!-- Host mode: minimal inline controls with play button and device selector -->
	<div class="flex items-center justify-center gap-3">
		{#if !hasSpotifyToken && showConnectButton}
			<Button variant="outline" size="sm" onclick={connectSpotify}>
				<Music class="mr-2 h-4 w-4" />
				{$t('spotify.player.connect')}
			</Button>
		{:else if spotifyPlayer.isConnecting || isInitializing}
			<Button variant="outline" size="sm" disabled>
				<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{$t('spotify.player.connecting')}
			</Button>
		{:else if !spotifyPlayer.isReady}
			<Button variant="outline" size="sm" onclick={initializePlayer}>
				<Music class="mr-2 h-4 w-4" />
				{$t('spotify.player.enablePlayer')}
			</Button>
		{:else}
			<!-- Play/Pause button -->
			<Button
				size="icon"
				onclick={handleTogglePlay}
				disabled={!spotifyTrackId && !spotifyPlayer.isPlaying}
				aria-label={spotifyPlayer.isPlaying ? $t('spotify.player.pause') : $t('spotify.player.playSong')}
			>
				{#if spotifyPlayer.isPlaying}
					<Pause class="h-5 w-5" />
				{:else}
					<Play class="h-5 w-5" />
				{/if}
			</Button>

			<!-- Device selector dropdown -->
			<DropdownMenu.Root bind:open={deviceMenuOpen} onOpenChange={handleDeviceMenuOpen}>
				<DropdownMenu.Trigger>
					{@const DeviceIcon = spotifyPlayer.selectedDeviceId === null ? Monitor : getDeviceIcon(
						spotifyPlayer.availableDevices.find(d => d.id === spotifyPlayer.selectedDeviceId)?.type ?? ''
					)}
					<Button variant="outline" size="sm" class="gap-2 h-10">
						<DeviceIcon class="h-4 w-4" />
						<span class="max-w-[120px] truncate text-xs">{currentDeviceName()}</span>
						<ChevronDown class="h-3 w-3" />
					</Button>
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="center" class="w-56">
					<DropdownMenu.Label class="text-xs">{$t('spotify.player.devices.select')}</DropdownMenu.Label>
					<DropdownMenu.Separator />
					
					{#if spotifyPlayer.isFetchingDevices}
						<div class="flex items-center justify-center py-3 text-xs text-muted-foreground">
							<Loader2 class="mr-2 h-3 w-3 animate-spin" />
							{$t('spotify.player.devices.loading')}
						</div>
					{:else}
						<!-- This browser (SDK device) -->
						<DropdownMenu.Item 
							class="flex items-center gap-2 cursor-pointer text-sm"
							onclick={() => handleDeviceSelect(null)}
						>
							<Monitor class="h-3 w-3" />
							<span class="flex-1">{$t('spotify.player.devices.thisDevice')}</span>
							{#if spotifyPlayer.selectedDeviceId === null}
								<Check class="h-3 w-3 text-primary" />
							{/if}
						</DropdownMenu.Item>
						
						{#if spotifyPlayer.availableDevices.length > 0}
							<DropdownMenu.Separator />
							
							{#each spotifyPlayer.availableDevices as device (device.id)}
								{@const DeviceTypeIcon = getDeviceIcon(device.type)}
								{@const isSelected = spotifyPlayer.selectedDeviceId === device.id}
								{@const isSdkDevice = device.id === spotifyPlayer.deviceId}
								
								{#if !isSdkDevice}
									<DropdownMenu.Item 
										class="flex items-center gap-2 cursor-pointer text-sm"
										disabled={device.is_restricted}
										onclick={() => handleDeviceSelect(device.id)}
									>
										<DeviceTypeIcon class="h-3 w-3" />
										<span class="flex-1 truncate">{device.name}</span>
										{#if device.is_active}
											<Badge variant="secondary" class="text-xs py-0 px-1">{$t('spotify.player.devices.active')}</Badge>
										{/if}
										{#if isSelected}
											<Check class="h-3 w-3 text-primary" />
										{/if}
									</DropdownMenu.Item>
								{/if}
							{/each}
						{/if}
					{/if}
					
					<DropdownMenu.Separator />
					<DropdownMenu.Item 
						class="flex items-center gap-2 cursor-pointer text-sm"
						onclick={() => spotifyPlayer.fetchDevices()}
					>
						<RefreshCw class="h-3 w-3" />
						{$t('spotify.player.devices.refresh')}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		{/if}

		{#if spotifyPlayer.error}
			<span class="text-xs text-destructive">{spotifyPlayer.error}</span>
		{/if}
	</div>
{:else if compact}
	<!-- Compact inline player for quiz questions -->
	<div class="flex items-center gap-2">
		{#if !hasSpotifyToken && showConnectButton}
			<Button variant="outline" size="sm" onclick={connectSpotify}>
				<Music class="mr-2 h-4 w-4" />
				{$t('spotify.player.connect')}
			</Button>
		{:else if spotifyPlayer.isConnecting || isInitializing}
			<Button variant="outline" size="sm" disabled>
				<Loader2 class="mr-2 h-4 w-4 animate-spin" />
				{$t('spotify.player.connecting')}
			</Button>
		{:else if !spotifyPlayer.isReady}
			<Button variant="outline" size="sm" onclick={initializePlayer}>
				<Music class="mr-2 h-4 w-4" />
				{$t('spotify.player.enablePlayer')}
			</Button>
		{:else if spotifyTrackId}
			<Button
				variant={isPlayingThisTrack ? 'default' : 'outline'}
				size="sm"
				onclick={handleTogglePlay}
			>
				{#if isPlayingThisTrack}
					<Pause class="mr-2 h-4 w-4" />
					{$t('spotify.player.pause')}
				{:else}
					<Play class="mr-2 h-4 w-4" />
					{$t('spotify.player.playSong')}
				{/if}
			</Button>
		{/if}

		{#if spotifyPlayer.error}
			<span class="text-xs text-destructive">{spotifyPlayer.error}</span>
		{/if}
	</div>
{:else}
	<!-- Full player card -->
	<Card.Root>
		<Card.Content class="p-4">
			<div class="flex items-center justify-between gap-4">
				<!-- Connection Status -->
				{#if !hideConnectionStatus}
					<div class="flex items-center gap-2">
						{#if spotifyPlayer.isReady}
							<Badge variant="default" class="gap-1">
								<Wifi class="h-3 w-3" />
								{$t('spotify.player.status.connected')}
							</Badge>
						{:else if spotifyPlayer.isConnecting || isInitializing}
							<Badge variant="secondary" class="gap-1">
								<Loader2 class="h-3 w-3 animate-spin" />
								{$t('spotify.player.status.connecting')}
							</Badge>
						{:else if hasSpotifyToken}
							<Badge variant="outline" class="gap-1">
								<WifiOff class="h-3 w-3" />
								{$t('spotify.player.status.disconnected')}
							</Badge>
						{:else}
							<Badge variant="outline" class="gap-1">
								<Music class="h-3 w-3" />
								{$t('spotify.player.status.notConnected')}
							</Badge>
						{/if}
					</div>
				{/if}

				<!-- Track Info -->
				{#if !hideTrackInfo}
					{#if spotifyPlayer.currentTrack}
						<div class="flex-1 min-w-0 text-center">
							<p class="font-medium truncate">{spotifyPlayer.currentTrack.name}</p>
							<p class="text-sm text-muted-foreground truncate">
								{spotifyPlayer.currentTrack.artists.map((a) => a.name).join(', ')}
							</p>
						</div>
					{:else if songTitle && songArtist}
						<div class="flex-1 min-w-0 text-center">
							<p class="font-medium truncate">{songTitle}</p>
							<p class="text-sm text-muted-foreground truncate">{songArtist}</p>
						</div>
					{:else}
						<div class="flex-1 text-center text-muted-foreground">
							{$t('spotify.player.noTrack')}
						</div>
					{/if}
				{/if}

				<!-- Controls -->
				<div class="flex items-center gap-2">
					{#if !hasSpotifyToken && showConnectButton}
						<Button size="sm" onclick={connectSpotify}>
							<Music class="mr-2 h-4 w-4" />
							{$t('spotify.player.connect')}
						</Button>
					{:else if !spotifyPlayer.isReady}
						<Button
							size="sm"
							variant="outline"
							onclick={initializePlayer}
							disabled={spotifyPlayer.isConnecting || isInitializing}
						>
							{#if spotifyPlayer.isConnecting || isInitializing}
								<Loader2 class="mr-2 h-4 w-4 animate-spin" />
							{:else}
								<Music class="mr-2 h-4 w-4" />
							{/if}
							{$t('spotify.player.enablePlayer')}
						</Button>
					{:else}
						<Button
							variant="ghost"
							size="icon"
							onclick={handleVolumeToggle}
							title={spotifyPlayer.volume > 0 ? $t('spotify.player.mute') : $t('spotify.player.unmute')}
						>
							{#if spotifyPlayer.volume > 0}
								<Volume2 class="h-4 w-4" />
							{:else}
								<VolumeX class="h-4 w-4" />
							{/if}
						</Button>

					<Button
						size="icon"
						onclick={handleTogglePlay}
						disabled={!spotifyTrackId && !spotifyPlayer.isPlaying}
						aria-label={spotifyPlayer.isPlaying ? $t('spotify.player.pause') : $t('spotify.player.playSong')}
					>
						{#if spotifyPlayer.isPlaying}
							<Pause class="h-4 w-4" />
						{:else}
							<Play class="h-4 w-4" />
						{/if}
					</Button>
					{/if}
				</div>
			</div>

			<!-- Device Selector (only show when player is ready) -->
			{#if spotifyPlayer.isReady}
				<Separator class="my-3" />
				<div class="flex items-center justify-between">
					<span class="text-sm text-muted-foreground">{$t('spotify.player.devices.label')}</span>
					<div class="flex items-center gap-2">
						<DropdownMenu.Root bind:open={deviceMenuOpen} onOpenChange={handleDeviceMenuOpen}>
							<DropdownMenu.Trigger>
								{@const DeviceIcon = spotifyPlayer.selectedDeviceId === null ? Monitor : getDeviceIcon(
									spotifyPlayer.availableDevices.find(d => d.id === spotifyPlayer.selectedDeviceId)?.type ?? ''
								)}
								<Button variant="outline" size="sm" class="gap-2">
									<DeviceIcon class="h-4 w-4" />
									<span class="max-w-[150px] truncate">{currentDeviceName()}</span>
									<ChevronDown class="h-3 w-3" />
								</Button>
							</DropdownMenu.Trigger>
							<DropdownMenu.Content align="end" class="w-64">
								<DropdownMenu.Label>{$t('spotify.player.devices.select')}</DropdownMenu.Label>
								<DropdownMenu.Separator />
								
								{#if spotifyPlayer.isFetchingDevices}
									<div class="flex items-center justify-center py-4 text-sm text-muted-foreground">
										<Loader2 class="mr-2 h-4 w-4 animate-spin" />
										{$t('spotify.player.devices.loading')}
									</div>
								{:else}
									<!-- This browser (SDK device) -->
									<DropdownMenu.Item 
										class="flex items-center gap-3 cursor-pointer"
										onclick={() => handleDeviceSelect(null)}
									>
										<Monitor class="h-4 w-4" />
										<span class="flex-1">{$t('spotify.player.devices.thisDevice')}</span>
										{#if spotifyPlayer.selectedDeviceId === null}
											<Check class="h-4 w-4 text-primary" />
										{/if}
									</DropdownMenu.Item>
									
									{#if spotifyPlayer.availableDevices.length > 0}
										<DropdownMenu.Separator />
										
										{#each spotifyPlayer.availableDevices as device (device.id)}
											{@const DeviceTypeIcon = getDeviceIcon(device.type)}
											{@const isSelected = spotifyPlayer.selectedDeviceId === device.id}
											{@const isSdkDevice = device.id === spotifyPlayer.deviceId}
											
											{#if !isSdkDevice}
												<DropdownMenu.Item 
													class="flex items-center gap-3 cursor-pointer"
													disabled={device.is_restricted}
													onclick={() => handleDeviceSelect(device.id)}
												>
													<DeviceTypeIcon class="h-4 w-4" />
													<span class="flex-1 truncate">{device.name}</span>
													{#if device.is_active}
														<Badge variant="secondary" class="text-xs">{$t('spotify.player.devices.active')}</Badge>
													{/if}
													{#if device.is_restricted}
														<span class="text-xs text-muted-foreground">{$t('spotify.player.devices.restricted')}</span>
													{/if}
													{#if isSelected}
														<Check class="h-4 w-4 text-primary" />
													{/if}
												</DropdownMenu.Item>
											{/if}
										{/each}
									{:else}
										<div class="px-2 py-3 text-sm text-muted-foreground text-center">
											{$t('spotify.player.devices.noDevices')}
										</div>
									{/if}
								{/if}
								
								<DropdownMenu.Separator />
								<DropdownMenu.Item 
									class="flex items-center gap-2 cursor-pointer"
									onclick={() => spotifyPlayer.fetchDevices()}
								>
									<RefreshCw class="h-4 w-4" />
									{$t('spotify.player.devices.refresh')}
								</DropdownMenu.Item>
							</DropdownMenu.Content>
						</DropdownMenu.Root>
					</div>
				</div>
			{/if}

			{#if spotifyPlayer.error}
				<p class="text-sm text-destructive mt-2">{spotifyPlayer.error}</p>
			{/if}
		</Card.Content>
	</Card.Root>
{/if}
