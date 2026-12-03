import { defineConfig } from "@playwright/test";

export default defineConfig({
	testDir: "tests/browser",
	workers: 1,
	timeout: 30000,
	use: {
		baseURL: "http://127.0.0.1:4324/Firefly-hyde/",
		viewport: { width: 1365, height: 900 },
		headless: true,
		launchOptions: { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH },
	},
	webServer: {
		command: "pnpm preview --host 127.0.0.1 --port 4324",
		url: "http://127.0.0.1:4324/Firefly-hyde/",
		reuseExistingServer: false,
		timeout: 30000,
	},
	reporter: "list",
});
