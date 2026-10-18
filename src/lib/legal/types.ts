/**
 * Structured long-form legal content. Inline links use the restricted syntax
 * `[label](/path)` or `[label](https://...)`; `{email}`, `{address}`, `{orgNumber}` and
 * `{seller}` are replaced with values from business.ts. Rendered by LegalDocument.svelte
 * without {@html}.
 */
export type LegalBlock =
	| { p: string }
	| { ul: string[] }
	| { dl: [term: string, description: string][] };

export interface LegalSection {
	id: string;
	title: string;
	blocks: LegalBlock[];
}

export interface LegalDocumentContent {
	title: string;
	lastUpdatedLabel: string;
	/** Shown under the date, e.g. when changes take effect later for existing users. */
	effectiveNote?: string;
	tocTitle: string;
	intro: string;
	sections: LegalSection[];
}

export type LegalLocale = 'sv' | 'en';
