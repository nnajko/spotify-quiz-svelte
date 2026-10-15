/**
 * Small in-process LRU with per-entry expiry. Map keeps insertion order, so the first key is the
 * least recently used; reads re-insert the entry to mark it as recently used.
 */
export class TtlLru<V> {
	readonly #entries = new Map<string, { value: V; expires: number }>();

	constructor(private readonly maxEntries: number) {}

	get(key: string): V | undefined {
		const entry = this.#entries.get(key);
		if (!entry) return undefined;
		if (entry.expires <= Date.now()) {
			this.#entries.delete(key);
			return undefined;
		}
		this.#entries.delete(key);
		this.#entries.set(key, entry);
		return entry.value;
	}

	set(key: string, value: V, ttlMs: number): void {
		this.#entries.delete(key);
		this.#entries.set(key, { value, expires: Date.now() + ttlMs });
		while (this.#entries.size > this.maxEntries) {
			const oldest = this.#entries.keys().next().value;
			if (oldest === undefined) break;
			this.#entries.delete(oldest);
		}
	}

	delete(key: string): void {
		this.#entries.delete(key);
	}

	clear(): void {
		this.#entries.clear();
	}

	get size(): number {
		return this.#entries.size;
	}
}
