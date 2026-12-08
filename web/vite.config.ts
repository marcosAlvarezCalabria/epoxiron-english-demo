import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { assertDemoWebBinding, assertDemoWebEnv, demoWebBinding } from "./build/validateDemoEnv";

export default defineConfig(({ mode }) => {
  assertDemoWebEnv({
    ...loadEnv(mode, __dirname, "VITE_"),
    ...process.env
  });

  return {
    server: demoWebBinding,
    preview: demoWebBinding,
    plugins: [
      react(),
      {
        name: "local-demo-binding",
        configResolved(config) {
          assertDemoWebBinding(config.server);
          assertDemoWebBinding(config.preview);
        }
      }
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "src")
      }
    }
  };
});

