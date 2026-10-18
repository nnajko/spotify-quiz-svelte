import type { HubConnection } from '@microsoft/signalr';
import { createGameConnection, ensureStarted } from './game-connection';

/** Commands a paired phone can send to the host screen (mirrors RemoteCommands on the server). */
export type RemoteCommand = 'next' | 'previous' | 'reveal' | 'togglePlay' | 'scoreboard' | 'start' | 'volumeUp' | 'volumeDown' | 'pause' | 'resume';

/** What the host screen shows, relayed to the paired phone. Includes host-only info (song, answer). */
export interface RemoteStatus {
	quizTitle: string | null;
	mode: 'single' | 'phone';
	stage: string | null;
	sectionTitle: string | null;
	questionNumber: number | null;
	totalQuestions: number | null;
	isPlaying: boolean;
	revealed: boolean;
	songTitle: string | null;
	songArtist: string | null;
	answer: string | null;
	canGoPrevious: boolean;
	canGoNext: boolean;
	/** Phone mode: players' time away from the game page (host-only info). */
	away?: RemoteAwayEntry[] | null;
	/** Song volume on the host screen or its paired TV, 0..1. */
	volume?: number | null;
	/** The game is paused ("Pausa"); the remote shows "Fortsätt". */
	paused?: boolean;
}

export interface RemoteAwayEntry {
	nickname: string;
	totalSeconds: number;
	questionSeconds: number;
	isAwayNow: boolean;
}

export interface RemoteSessionInfo {
	sessionId: string;
	pairingToken: string;
	expiresAt: string;
	screenKey: string;
	remoteCount: number;
}

export interface RemotePairResult {
	sessionId: string;
	remoteKey: string;
	status: RemoteStatus | null;
	screenConnected: boolean;
}

/** Keeps texts under the server's 300-character limit so a long title never breaks the relay. */
const MAX_TEXT = 300;
const clip = (value: string | null | undefined) => (value ? value.slice(0, MAX_TEXT) : null);
/** Server limit on away entries (RemoteStatus.MaxAwayEntries). */
const MAX_AWAY_ENTRIES = 50;

export function clipStatus(status: RemoteStatus): RemoteStatus {
	return {
		...status,
		quizTitle: clip(status.quizTitle),
		stage: clip(status.stage),
		sectionTitle: clip(status.sectionTitle),
		songTitle: clip(status.songTitle),
		songArtist: clip(status.songArtist),
		answer: clip(status.answer),
		away: status.away?.slice(0, MAX_AWAY_ENTRIES)
	};
}

interface ScreenHandlers {
	onCommand: (command: RemoteCommand) => void;
	onRemoteCount: (count: number) => void;
}

/**
 * The host screen's side of the remote control relay. Uses its own hub connection so the
 * remote works the same in one-screen and phone mode, and survives a phone game being
 * restarted (which replaces the game connection).
 */
export class RemoteScreen {
	private connection: HubConnection | null = null;
	private session: RemoteSessionInfo | null = null;
	private pendingStatus: RemoteStatus | null = null;
	private statusTimer: ReturnType<typeof setTimeout> | null = null;

	constructor(private readonly handlers: ScreenHandlers) {}

	private getConnection(): HubConnection {
		if (this.connection) return this.connection;
		const connection = createGameConnection();
		connection.on('RemoteCommand', (command: RemoteCommand) => {
			this.handlers.onCommand(command);
		});
		connection.on('RemoteConnected', (count: number) => {
			this.handlers.onRemoteCount(count);
		});
		connection.on('RemoteDisconnected', (count: number) => {
			this.handlers.onRemoteCount(count);
		});
		connection.onreconnected(async () => {
			if (!this.session) return;
			try {
				const count = await connection.invoke<number>('ScreenResume', this.session.sessionId, this.session.screenKey);
				this.handlers.onRemoteCount(count);
				if (this.pendingStatus) this.flushStatus();
			} catch {
				this.session = null;
				this.handlers.onRemoteCount(0);
			}
		});
		this.connection = connection;
		return connection;
	}

	/** Opens (or reuses) the session and returns a fresh pairing token for the QR code. */
	async open(): Promise<RemoteSessionInfo> {
		const connection = this.getConnection();
		await ensureStarted(connection);
		this.session = await connection.invoke<RemoteSessionInfo>('ScreenOpenRemote');
		if (this.pendingStatus) this.flushStatus();
		return this.session;
	}

	async refreshToken(): Promise<RemoteSessionInfo> {
		if (!this.connection || !this.session) return this.open();
		this.session = await this.connection.invoke<RemoteSessionInfo>('ScreenRefreshPairingToken');
		return this.session;
	}

	async disconnectRemotes(): Promise<void> {
		if (!this.connection || !this.session) return;
		await this.connection.invoke('ScreenDisconnectRemotes');
	}

	/** Sends the screen status to paired remotes, debounced so rapid changes coalesce. */
	updateStatus(status: RemoteStatus) {
		this.pendingStatus = clipStatus(status);
		if (!this.session) return;
		if (this.statusTimer) clearTimeout(this.statusTimer);
		this.statusTimer = setTimeout(() => this.flushStatus(), 150);
	}

	private flushStatus() {
		this.statusTimer = null;
		if (!this.connection || !this.session || !this.pendingStatus) return;
		this.connection.invoke('ScreenStatus', this.pendingStatus).catch(() => {
			// The remote just misses one update; the next state change resends everything
		});
	}

	get isOpen(): boolean {
		return this.session !== null;
	}

	async stop(): Promise<void> {
		if (this.statusTimer) clearTimeout(this.statusTimer);
		this.session = null;
		const connection = this.connection;
		this.connection = null;
		await connection?.stop();
	}
}
