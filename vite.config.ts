import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { defineConfig, type Plugin, type Rollup } from 'vite';

/**
 * Silences two build warnings from third-party packages we can't change: layerchart imports an
 * unused d3-shape helper, and @microsoft/signalr has /*#__PURE__*\/ comments Rollup can't place.
 * Warnings from our own code still show. SvelteKit sets its own Rollup `onwarn`, so this wraps it
 * after SvelteKit's config hook has run instead of setting `build.rollupOptions.onwarn`.
 */
function ignoreDependencyWarnings(): Plugin {
	const isDependencyWarning = (warning: Rollup.RollupLog) => {
		if (warning.code === 'INVALID_ANNOTATION') return (warning.id ?? '').includes('node_modules');
		if (warning.code === 'UNUSED_EXTERNAL_IMPORT') {
			const ids = warning.ids ?? [];
			return ids.length > 0 && ids.every((id) => id.includes('node_modules'));
		}
		return false;
	};

	return {
		name: 'ignore-dependency-warnings',
		enforce: 'post',
		config(config) {
			const rollupOptions = (config.build ??= {}).rollupOptions ?? {};
			const previous = rollupOptions.onwarn;
			config.build.rollupOptions = {
				...rollupOptions,
				onwarn(warning, handler) {
					if (isDependencyWarning(warning)) return;
					if (previous) previous(warning, handler);
					else handler(warning);
				}
			};
		}
	};
}

export default defineConfig({
	plugins: [tailwindcss(), basicSsl(), sveltekit(), ignoreDependencyWarnings()],
	server: {
		https: true
	}
});
