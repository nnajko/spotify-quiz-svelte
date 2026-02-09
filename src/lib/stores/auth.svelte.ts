import { setTokens, setAuthCallbacks } from '$lib/api/client';
import { login as apiLogin, logout as apiLogout, register as apiRegister, deleteAccount as apiDeleteAccount, updateLanguagePreference as apiUpdateLanguagePreference } from '$lib/api/auth';
import type { User, LoginRequest, RegisterRequest, UserRole } from '$lib/types/api';
import { translateError } from '$lib/utils/translate-error';

// JWT claim types - role claim uses the full URI
const ROLE_CLAIM = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';

// Parse JWT to get user info (without verification - that's backend's job)
function parseJwt(token: string): { sub: string; email: string; name: string; exp: number; language_preference?: string; [ROLE_CLAIM]?: string } | null {
	try {
		const base64Url = token.split('.')[1];
		const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
		const jsonPayload = decodeURIComponent(
			atob(base64)
				.split('')
				.map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
				.join('')
		);
		return JSON.parse(jsonPayload);
	} catch {
		return null;
	}
}

// Storage keys
const ACCESS_TOKEN_KEY = 'spotify_quiz_access_token';
const REFRESH_TOKEN_KEY = 'spotify_quiz_refresh_token';

// Reactive state using Svelte 5 runes
let user = $state<User | null>(null);
let accessToken = $state<string | null>(null);
let refreshToken = $state<string | null>(null);
let isLoading = $state(true);
let error = $state<string | null>(null);
let errorCode = $state<string | null>(null);

// Derived state
const isAuthenticated = $derived(!!user && !!accessToken);
const isAdmin = $derived(user?.role === 'Admin');

// Initialize from localStorage (client-side only)
function initializeFromStorage() {
	if (typeof window === 'undefined') {
		isLoading = false;
		return;
	}

	const storedAccess = localStorage.getItem(ACCESS_TOKEN_KEY);
	const storedRefresh = localStorage.getItem(REFRESH_TOKEN_KEY);

	if (storedAccess && storedRefresh) {
		const payload = parseJwt(storedAccess);
		if (payload && payload.exp * 1000 > Date.now()) {
			// Token not expired
			accessToken = storedAccess;
			refreshToken = storedRefresh;
			const [firstName, ...lastNameParts] = payload.name.split(' ');
			const role = (payload[ROLE_CLAIM] as UserRole) || 'User';
			user = {
				id: payload.sub,
				email: payload.email,
				firstName,
				lastName: lastNameParts.join(' '),
				role,
				languagePreference: payload.language_preference || 'sv'
			};
			setTokens(storedAccess, storedRefresh);
		} else {
			// Token expired - clear storage
			localStorage.removeItem(ACCESS_TOKEN_KEY);
			localStorage.removeItem(REFRESH_TOKEN_KEY);
		}
	}

	isLoading = false;
}

// Save tokens to storage
function saveTokens(access: string, refresh: string) {
	accessToken = access;
	refreshToken = refresh;
	setTokens(access, refresh);

	if (typeof window !== 'undefined') {
		localStorage.setItem(ACCESS_TOKEN_KEY, access);
		localStorage.setItem(REFRESH_TOKEN_KEY, refresh);
	}

	// Update user from token
	const payload = parseJwt(access);
	if (payload) {
		const [firstName, ...lastNameParts] = payload.name.split(' ');
		const role = (payload[ROLE_CLAIM] as UserRole) || 'User';
		user = {
			id: payload.sub,
			email: payload.email,
			firstName,
			lastName: lastNameParts.join(' '),
			role,
			languagePreference: payload.language_preference || 'sv'
		};
	}
}

// Clear auth state
function clearAuth() {
	user = null;
	accessToken = null;
	refreshToken = null;
	setTokens(null, null);

	if (typeof window !== 'undefined') {
		localStorage.removeItem(ACCESS_TOKEN_KEY);
		localStorage.removeItem(REFRESH_TOKEN_KEY);
	}
}

// Set up callbacks for the API client
setAuthCallbacks(
	(tokens) => saveTokens(tokens.accessToken, tokens.refreshToken),
	() => clearAuth()
);

// Auth actions
async function login(credentials: LoginRequest): Promise<boolean> {
	error = null;
	errorCode = null;
	isLoading = true;

	const result = await apiLogin(credentials);

	if (result.success) {
		saveTokens(result.data.accessToken, result.data.refreshToken);
		isLoading = false;
		return true;
	} else {
		error = translateError(result.error);
		errorCode = result.error.code;
		isLoading = false;
		return false;
	}
}

async function register(data: RegisterRequest): Promise<boolean> {
	error = null;
	errorCode = null;
	isLoading = true;

	const result = await apiRegister(data);

	if (result.success) {
		// Don't auto-login — user needs to verify email first
		isLoading = false;
		return true;
	} else {
		error = translateError(result.error);
		errorCode = result.error.code;
		isLoading = false;
		return false;
	}
}

async function logout(): Promise<void> {
	if (refreshToken) {
		await apiLogout({ refreshToken });
	}
	clearAuth();
}

async function deleteAccount(): Promise<boolean> {
	const result = await apiDeleteAccount();
	
	if (result.success) {
		clearAuth();
		return true;
	}
	return false;
}

async function updateLanguagePreference(language: string): Promise<boolean> {
	const result = await apiUpdateLanguagePreference({ language });
	
	if (result.success) {
		// Immediately update the local user state so the UI reflects the change
		if (user) {
			user = { ...user, languagePreference: language };
		}
		return true;
	}
	return false;
}

// Export as a single auth object for cleaner imports
export const auth = {
	get user() {
		return user;
	},
	get accessToken() {
		return accessToken;
	},
	get isAuthenticated() {
		return isAuthenticated;
	},
	get isAdmin() {
		return isAdmin;
	},
	get isLoading() {
		return isLoading;
	},
	get error() {
		return error;
	},
	get errorCode() {
		return errorCode;
	},
	initialize: initializeFromStorage,
	login,
	register,
	logout,
	deleteAccount,
	updateLanguagePreference,
	clearError: () => {
		error = null;
		errorCode = null;
	}
};
