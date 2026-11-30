import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react()],
    build: { sourcemap: false },
    server: {
      proxy: env.XBOARD_DEV_PROXY_TARGET
        ? {
            "/api/v2": {
              target: env.XBOARD_DEV_PROXY_TARGET,
              changeOrigin: true,
              secure: true,
            },
          }
        : undefined,
    },
  };
});
