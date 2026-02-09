import { env } from '$env/dynamic/public';
import type { PageServerLoad } from './$types';
import type { PublicQuizSummary } from '$lib/types/api';

const API_URL = env.PUBLIC_API_URL || 'http://localhost:8080';
const PAGE_SIZE = 6;

interface PublicQuizzesResponse {
	items: PublicQuizSummary[];
	totalCount: number;
	page: number;
	pageSize: number;
	totalPages: number;
	hasNextPage: boolean;
	hasPreviousPage: boolean;
}

export const load: PageServerLoad = async ({ fetch }) => {
	try {
		const response = await fetch(
			`${API_URL}/api/quizzes/public?page=1&pageSize=${PAGE_SIZE}`
		);

		if (!response.ok) {
			return {
				quizzes: [] as PublicQuizSummary[],
				totalCount: 0,
				hasNextPage: false,
				page: 1
			};
		}

		const data: PublicQuizzesResponse = await response.json();

		return {
			quizzes: data.items,
			totalCount: data.totalCount,
			hasNextPage: data.hasNextPage,
			page: data.page
		};
	} catch {
		return {
			quizzes: [] as PublicQuizSummary[],
			totalCount: 0,
			hasNextPage: false,
			page: 1
		};
	}
};
