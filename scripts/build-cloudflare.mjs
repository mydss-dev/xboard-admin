import { spawnSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
const securePath = process.env.XBOARD_SECURE_PATH?.replace(/^\/+|\/+$/g, "");
if (!securePath || !process.env.XBOARD_API_BASE)
  throw new Error("请配置 XBOARD_API_BASE 与 XBOARD_SECURE_PATH");
if (!/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(securePath))
  throw new Error("XBOARD_SECURE_PATH 格式无效");
const upstream = new URL(process.env.XBOARD_API_BASE);
if (
  !["https:", "http:"].includes(upstream.protocol) ||
  upstream.username ||
  upstream.password
)
  throw new Error("XBOARD_API_BASE 必须为后端来源地址");
const build = spawnSync(
  process.execPath,
  ["node_modules/vite/bin/vite.js", "build"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      VITE_ENABLE_DEMO: "false",
      VITE_API_BASE: "/",
      VITE_SECURE_PATH: securePath,
    },
  },
);
if (build.status !== 0) process.exit(build.status ?? 1);
const config = {
  apiBase: "/",
  securePath,
  demoEnabled: false,
  appName: process.env.XBOARD_APP_NAME || "Litchi Cloud",
};
await writeFile(
  "dist/settings.js",
  "window.LITCHI_ADMIN_CONFIG=" +
    JSON.stringify(config).replaceAll("<", "\\u003c") +
    ";\n",
);
console.log(
  "Cloudflare Pages build ready. Demo disabled; API origin stays server-side.",
);
