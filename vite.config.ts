import { cloudflare } from "@cloudflare/vite-plugin";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// Cloudflare Workers forbid crypto.randomUUID() at module load, but
// @neon/auth calls it at top level for a browser-only cross-tab ID. Replace
// it with a constant in the server build only; the browser build is untouched.
function neonAuthWorkersFix(): Plugin {
	return {
		name: "neon-auth-workers-fix",
		applyToEnvironment: (env) => env.name === "ssr",
		transform(code, id) {
			if (!id.includes("@neon/auth") || !id.includes("adapter-core")) return;
			return code.replace(
				"const CURRENT_TAB_CLIENT_ID = crypto.randomUUID();",
				'const CURRENT_TAB_CLIENT_ID = "server";',
			);
		},
	};
}

const config = defineConfig({
	resolve: { tsconfigPaths: true },
	plugins: [
		devtools(),
		cloudflare({ viteEnvironment: { name: "ssr" } }),
		neonAuthWorkersFix(),
		tailwindcss(),
		tanstackStart(),
		viteReact(),
		babel({ presets: [reactCompilerPreset()] }),
	],
});

export default config;
