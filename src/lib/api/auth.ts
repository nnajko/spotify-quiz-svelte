import { api } from './client';
import type {
	LoginRequest,
	LoginResponse,
	RegisterRequest,
	User,
	LogoutRequest,
	ChangePasswordRequest,
	ForgotPasswordRequest,
	ResetPasswordRequest,
	VerifyEmailRequest,
	ResendVerificationEmailRequest,
	UpdateLanguagePreferenceRequest,
	GoogleSignInConfig,
	Result
} from '$lib/types/api';

export async function login(credentials: LoginRequest): Promise<Result<LoginResponse>> {
	return api.post<LoginResponse>('/api/users/login', credentials, { requiresAuth: false });
}

export async function register(data: RegisterRequest): Promise<Result<User>> {
	// Note: Registration requires auth in your API - this might need adjustment
	// If registration should be public, backend needs to allow it
	return api.post<User>('/api/users', data, { requiresAuth: false });
}

export async function logout(data: LogoutRequest): Promise<Result<void>> {
	return api.post<void>('/api/users/logout', data, { requiresAuth: false });
}

export async function changePassword(data: ChangePasswordRequest): Promise<Result<void>> {
	return api.put<void>('/api/users/change-password', data);
}

export async function getCurrentUser(userId: string): Promise<Result<User>> {
	return api.get<User>(`/api/users/${userId}`);
}

export async function deleteAccount(): Promise<Result<void>> {
	return api.delete<void>('/api/users/me');
}

export async function forgotPassword(data: ForgotPasswordRequest): Promise<Result<void>> {
	return api.post<void>('/api/users/forgot-password', data, { requiresAuth: false });
}

export async function resetPassword(data: ResetPasswordRequest): Promise<Result<void>> {
	return api.post<void>('/api/users/reset-password', data, { requiresAuth: false });
}

export async function verifyEmail(data: VerifyEmailRequest): Promise<Result<void>> {
	return api.post<void>('/api/users/verify-email', data, { requiresAuth: false });
}

export async function resendVerificationEmail(
	data: ResendVerificationEmailRequest
): Promise<Result<void>> {
	return api.post<void>('/api/users/resend-verification', data, { requiresAuth: false });
}

export async function updateLanguagePreference(
	data: UpdateLanguagePreferenceRequest
): Promise<Result<void>> {
	return api.patch<void>('/api/users/me/language', data);
}

export async function getGoogleSignInConfig(): Promise<Result<GoogleSignInConfig>> {
	return api.get<GoogleSignInConfig>('/api/users/google/config', { requiresAuth: false });
}

export async function googleLogin(credential: string): Promise<Result<LoginResponse>> {
	return api.post<LoginResponse>('/api/users/google-login', { credential }, { requiresAuth: false });
}
