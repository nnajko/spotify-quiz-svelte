import type { Component } from 'svelte';
import type { AdminBadges } from '$lib/types/admin';
import {
	Bot,
	CalendarDays,
	FileText,
	Flag,
	LayoutDashboard,
	ListFilter,
	Mail,
	MailCheck,
	Megaphone,
	VolumeOff,
	Send,
	ShieldCheck,
	Sparkles,
	Users,
	Wrench
} from '@lucide/svelte';

export interface AdminNavItem {
	href: string;
	/** i18n key for the label */
	labelKey: string;
	icon: Component;
	badge?: keyof AdminBadges;
	/** Extra words the command palette should match on */
	keywords?: string[];
	isActive: (url: URL) => boolean;
}

export interface AdminNavGroup {
	labelKey: string;
	items: AdminNavItem[];
}

const PENDING = 'PendingApproval';

const exact = (path: string) => (url: URL) => url.pathname === path;

export const adminNav: AdminNavGroup[] = [
	{
		labelKey: 'admin.shell.groups.overview',
		items: [
			{
				href: '/admin',
				labelKey: 'admin.shell.nav.dashboard',
				icon: LayoutDashboard,
				keywords: ['dashboard', 'statistik'],
				isActive: exact('/admin')
			}
		]
	},
	{
		labelKey: 'admin.shell.groups.content',
		items: [
			{
				href: '/admin/quizzes',
				labelKey: 'admin.shell.nav.quizzes',
				icon: FileText,
				isActive: (url) =>
					url.pathname === '/admin/quizzes' && url.searchParams.get('status') !== PENDING
			},
			{
				href: `/admin/quizzes?status=${PENDING}`,
				labelKey: 'admin.shell.nav.review',
				icon: ShieldCheck,
				badge: 'pendingReview',
				keywords: ['godkänn', 'approve'],
				isActive: (url) =>
					url.pathname === '/admin/quizzes' && url.searchParams.get('status') === PENDING
			},
			{
				href: '/admin/reports',
				labelKey: 'admin.shell.nav.reports',
				icon: Flag,
				badge: 'openReports',
				isActive: exact('/admin/reports')
			},
			{
				href: '/admin/seasons',
				labelKey: 'admin.shell.nav.seasons',
				icon: Sparkles,
				keywords: ['julquiz', 'säsong', 'tema', 'midsommar'],
				isActive: exact('/admin/seasons')
			},
			{
				href: '/admin/daily',
				labelKey: 'admin.shell.nav.daily',
				icon: CalendarDays,
				isActive: exact('/admin/daily')
			},
			{
				href: '/admin/banners',
				labelKey: 'admin.shell.nav.banners',
				icon: Megaphone,
				isActive: exact('/admin/banners')
			}
		]
	},
	{
		labelKey: 'admin.shell.groups.people',
		items: [
			{
				href: '/admin/users',
				labelKey: 'admin.shell.nav.users',
				icon: Users,
				keywords: ['krediter', 'roller'],
				isActive: exact('/admin/users')
			}
		]
	},
	{
		labelKey: 'admin.shell.groups.communication',
		items: [
			{
				href: '/admin/messages',
				labelKey: 'admin.shell.nav.messages',
				icon: Mail,
				badge: 'unreadMessages',
				keywords: ['kontakt'],
				isActive: exact('/admin/messages')
			},
			{
				href: '/admin/mailings',
				labelKey: 'admin.shell.nav.mailings',
				icon: Send,
				keywords: ['utskick', 'nyhetsbrev', 'mejl', 'e-post'],
				isActive: exact('/admin/mailings')
			},
			{
				href: '/admin/reengagement',
				labelKey: 'admin.shell.nav.reengagement',
				icon: MailCheck,
				keywords: ['mejl', 'e-post'],
				isActive: exact('/admin/reengagement')
			}
		]
	},
	{
		labelKey: 'admin.shell.groups.system',
		items: [
			{
				href: '/admin/moderation',
				labelKey: 'admin.shell.nav.moderation',
				icon: Bot,
				badge: 'moderationFlagged',
				keywords: ['ai'],
				isActive: exact('/admin/moderation')
			},
			{
				href: '/admin/moderation/terms',
				labelKey: 'admin.shell.nav.terms',
				icon: ListFilter,
				keywords: ['ordlista', 'ord'],
				isActive: exact('/admin/moderation/terms')
			},
			{
				href: '/admin/song-failures',
				labelKey: 'admin.shell.nav.songFailures',
				icon: VolumeOff,
				badge: 'songPlaybackFailures',
				keywords: ['ljudklipp', 'smakprov', 'låtar', 'fel'],
				isActive: exact('/admin/song-failures')
			},
			{
				href: '/admin/tools',
				labelKey: 'admin.shell.nav.tools',
				icon: Wrench,
				keywords: ['ljudklipp', 'backfill'],
				isActive: exact('/admin/tools')
			}
		]
	}
];

/** The nav group and item for the current page, for breadcrumbs and titles. */
export function findAdminNav(url: URL): { group: AdminNavGroup; item: AdminNavItem } | null {
	for (const group of adminNav) {
		const item = group.items.find((i) => i.isActive(url));
		if (item) return { group, item };
	}
	return null;
}
