import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3118";
export default defineConfig({
  testDir: "./e2e",
  timeout: 45000,
  workers: 1,
  use: {
    baseURL,
    channel: process.env.CHROME_CHANNEL || "chrome",
    viewport: { width: 1440, height: 900 },
    actionTimeout: 8000,
  },
  webServer: {
    command: "npm start",
    env: {
      PORT: "3118",
      HOST: "127.0.0.1",
      APP_ORIGIN: baseURL,
      MONGODB_URI: "mongodb://127.0.0.1:27017/briefready_e2e",
      OPENAI_API_KEY: "",
    },
    url: baseURL + "/api/health",
    reuseExistingServer: false,
    timeout: 90000,
  },
});
