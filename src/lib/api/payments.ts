import { api } from './client';
import type { CreditPackagesResponse, CheckoutSessionResponse, Result } from '$lib/types/api';

export async function getCreditPackages(): Promise<Result<CreditPackagesResponse>> {
	return api.get<CreditPackagesResponse>('/api/payments/packages');
}

export async function createCheckoutSession(
	packageId: string
): Promise<Result<CheckoutSessionResponse>> {
	return api.post<CheckoutSessionResponse>('/api/payments/checkout', { packageId });
}
