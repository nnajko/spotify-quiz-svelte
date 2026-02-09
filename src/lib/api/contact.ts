import { api } from './client';
import type { ContactRequest, Result } from '$lib/types/api';

export async function sendContactMessage(data: ContactRequest): Promise<Result<void>> {
	return api.post<void>('/api/contact', data, { requiresAuth: false });
}
