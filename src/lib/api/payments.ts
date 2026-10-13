import { api } from './client';
import type { CreditPackagesResponse, CheckoutSessionResponse, Result } from '$lib/types/api';

export async function getCreditPackages(): Promise<Result<CreditPackagesResponse>> {
	return api.get<CreditPackagesResponse>('/api/payments/packages');
}

/**
 * @param acceptedWithdrawalWaiver The buyer agreed to immediate delivery and acknowledged losing
 * the right of withdrawal. The API rejects the checkout without it.
 */
export async function createCheckoutSession(
	packageId: string,
	acceptedWithdrawalWaiver: boolean
): Promise<Result<CheckoutSessionResponse>> {
	return api.post<CheckoutSessionResponse>('/api/payments/checkout', {
		packageId,
		acceptedWithdrawalWaiver
	});
}
