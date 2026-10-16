/**
 * Seller / data controller identity shown in the terms and privacy policy.
 *
 * Swedish e-commerce law (e-handelslagen 8 §) and GDPR art. 13 require name, a geographic
 * address, an email address and – when registered – the organisation number to be easy to find.
 * Fields left as `null` are rendered as a visible "[missing]" marker so an incomplete
 * deploy is obvious. Fill them in before publishing.
 */
export const business = {
	name: 'Niklas Blomqvist',
	/**
	 * Legal form, shown after the name. null while Quizlas is run privately; once the business is
	 * registered with Skatteverket set it to { sv: 'enskild firma', en: 'sole trader' } and fill in orgNumber.
	 */
	legalForm: null as { sv: string; en: string } | null,
	tradingName: 'Quizlas',
	/** Organisation number once registered (for a sole trader this is the personal identity number). Hidden while null. */
	orgNumber: null as string | null,
	/** Postal address, e.g. 'Gatan 1, 123 45 Ort, Sverige' (a c/o or mailbox address works). Hidden while null. */
	address: null as string | null,
	/** Contact email for customers and privacy requests. */
	email: 'me@blomqvistniklas.se' as string | null,
	website: 'https://www.quizlas.se'
} as const;

/** Version / effective date of the current legal texts. Bump when either text changes. */
export const LEGAL_TEXTS_VERSION = '2026-10-16';
