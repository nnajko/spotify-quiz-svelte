import type { PageServerLoad } from './$types';

/**
 * Shared result links look like /daily?n=142&r=BNBBN (challenge number + one mark per song).
 * They only change the social preview and show a "can you beat it?" banner; the page itself
 * always plays today's challenge, and the canonical URL stays /daily.
 */
export const load: PageServerLoad = ({ url }) => {
	const n = Number(url.searchParams.get('n'));
	const r = url.searchParams.get('r') ?? '';

	if (!Number.isInteger(n) || n < 1 || n > 100_000 || !/^[BATN]{5}$/.test(r)) {
		return { shared: null };
	}

	return {
		shared: {
			number: n,
			marks: r,
			score: [...r].filter((mark) => mark === 'B').length
		}
	};
};
