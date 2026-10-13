/**
 * Serializes a value for embedding inside a <script type="application/ld+json"> element.
 * JSON.stringify doesn't escape '<', so user content like "</script><img onerror=...>" would
 * break out of the script element. HTML-significant characters become JSON unicode escapes.
 */
export function serializeJsonLd(value: unknown): string {
	return JSON.stringify(value)
		.replaceAll('<', '\\u003c')
		.replaceAll('>', '\\u003e')
		.replaceAll('&', '\\u0026');
}
