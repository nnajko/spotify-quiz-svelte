import { api } from './client';
import type { Result, Banner, CreateBannerRequest, UpdateBannerRequest } from '$lib/types/api';

/**
 * Public: returns the currently active banner, or null if none is active.
 */
export async function getActiveBanner(): Promise<Result<Banner | null>> {
	return api.get<Banner | null>('/api/banners/active');
}

/**
 * Admin: list all banners (most recently created and the active one first).
 */
export async function getAllBanners(): Promise<Result<Banner[]>> {
	return api.get<Banner[]>('/api/admin/banners');
}

export async function createBanner(request: CreateBannerRequest): Promise<Result<Banner>> {
	return api.post<Banner>('/api/admin/banners', request);
}

export async function updateBanner(id: string, request: UpdateBannerRequest): Promise<Result<Banner>> {
	return api.put<Banner>(`/api/admin/banners/${id}`, request);
}

export async function deleteBanner(id: string): Promise<Result<void>> {
	return api.delete<void>(`/api/admin/banners/${id}`);
}

/**
 * Activate a specific banner (deactivates the previous one). Pass null to deactivate all banners.
 */
export async function activateBanner(id: string | null): Promise<Result<Banner | null>> {
	return api.post<Banner | null>('/api/admin/banners/activate', { id });
}
