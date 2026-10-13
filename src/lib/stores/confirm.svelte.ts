/**
 * Promise-based replacement for window.confirm(), rendered as a themed AlertDialog by
 * ConfirmDialogHost (mounted once in the root layout).
 */
export interface ConfirmOptions {
	title: string;
	description?: string;
	confirmLabel?: string;
	cancelLabel?: string;
	/** Styles the confirm button as destructive (e.g. delete, remove a player). */
	destructive?: boolean;
}

interface PendingConfirm extends ConfirmOptions {
	resolve: (confirmed: boolean) => void;
}

let pending = $state<PendingConfirm | null>(null);

export function askConfirm(options: ConfirmOptions): Promise<boolean> {
	// A new request supersedes an unanswered one (treated as cancelled).
	pending?.resolve(false);
	return new Promise((resolve) => {
		pending = { ...options, resolve };
	});
}

export const confirmState = {
	get current() {
		return pending;
	},
	settle(confirmed: boolean) {
		const current = pending;
		pending = null;
		current?.resolve(confirmed);
	}
};
