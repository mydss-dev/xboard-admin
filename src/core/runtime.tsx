import { t as translate } from "./i18n.ts";
import {
  createContext,
  useContext,
  useMemo,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createHttp, type Requester } from "./http";
import { createDemoTransport } from "./demo-transport";
import { record } from "./types";
interface PublicConfig {
  apiBase?: string;
  securePath?: string;
  demoEnabled?: boolean;
  appName?: string;
}
declare global {
  interface Window {
    LITCHI_ADMIN_CONFIG?: PublicConfig;
    settings?: { base_url?: string; secure_path?: string };
  }
}
const configured = window.LITCHI_ADMIN_CONFIG ?? {};
export const defaults = {
  base: configured.apiBase ?? import.meta.env.VITE_API_BASE ?? "/",
  securePath:
    configured.securePath ??
    window.settings?.secure_path ??
    import.meta.env.VITE_SECURE_PATH ??
    "",
  demoEnabled:
    configured.demoEnabled ?? import.meta.env.VITE_ENABLE_DEMO === "true",
  appName: configured.appName ?? "Litchi Cloud",
};
interface Session {
  mode: "live" | "demo";
  token: string;
  email: string;
}
interface Runtime {
  session: Session | null;
  base: string;
  securePath: string;
  request: Requester;
  login: (email: string, password: string) => Promise<void>;
  demo: () => void;
  logout: () => void;
  configure: (base: string, path: string) => void;
}
const Context = createContext<Runtime | null>(null);
function stored<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(sessionStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}
export function RuntimeProvider({ children }: { children: ReactNode }) {
  const query = useQueryClient();
  const [session, setSession] = useState<Session | null>(() => {
    const value = stored<Session | null>("litchi-admin-session", null);
    return value?.mode === "demo" && !defaults.demoEnabled ? null : value;
  });
  const [connection, setConnection] = useState(() =>
    stored("litchi-admin-connection", {
      base: defaults.base,
      securePath: defaults.securePath,
    }),
  );
  const demoTransport = useMemo(() => createDemoTransport(), [session?.mode]);
  const logout = () => {
    setSession(null);
    query.clear();
    sessionStorage.removeItem("litchi-admin-session");
  };
  const live = useMemo(
    () =>
      createHttp({
        base: connection.base,
        securePath: connection.securePath,
        token: () => session?.token ?? null,
        onUnauthorized: () => {
          setSession(null);
          sessionStorage.removeItem("litchi-admin-session");
          query.clear();
        },
      }),
    [connection, session, query],
  );
  useEffect(() => {
    if (session)
      sessionStorage.setItem("litchi-admin-session", JSON.stringify(session));
  }, [session]);
  const login = async (email: string, password: string) => {
    const result = record(
      await live(
        "POST",
        "/passport/auth/login",
        { email, password },
        { public: true },
      ),
    );
    const data = record(result.data);
    if (!data.auth_data) throw new Error(translate("登录响应缺少授权凭据"));
    if (!data.is_admin)
      throw new Error(
        translate("这个账户没有管理员权限，请使用管理账户登录。"),
      );
    query.clear();
    setSession({ mode: "live", token: String(data.auth_data), email });
  };
  const configure = (base: string, path: string) => {
    createHttp({ base, securePath: path, token: () => null });
    const next = { base, securePath: path };
    setConnection(next);
    sessionStorage.setItem("litchi-admin-connection", JSON.stringify(next));
    logout();
  };
  const demo = () => {
    if (!defaults.demoEnabled) throw new Error(translate("当前环境未开启演示"));
    query.clear();
    setSession({ mode: "demo", token: "demo", email: "admin@example.com" });
  };
  return (
    <Context.Provider
      value={{
        session,
        base: connection.base,
        securePath: connection.securePath,
        request: session?.mode === "demo" ? demoTransport : live,
        login,
        demo,
        logout,
        configure,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useRuntime() {
  const context = useContext(Context);
  if (!context) throw new Error("RuntimeProvider missing");
  return context;
}
