import { useQueryClient } from "@tanstack/react-query";
import { LanguageSelect, useLanguage } from "./components/language-select";
import { t as translate } from "./core/i18n.ts";
import {
  Component,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Command,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  Gift,
  Globe2,
  LayoutDashboard,
  LifeBuoy,
  LoaderCircle,
  LogOut,
  Menu,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Server,
  Settings2,
  ShieldCheck,
  Sun,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { defaults, useRuntime } from "./core/runtime";
import { resources } from "./modules/registry";
import { ResourcePage } from "./modules/resource-page";
import { DashboardPage } from "./modules/dashboard";
import { SystemSettings } from "./modules/settings-page";
import { ExtensionsPage } from "./modules/extensions-page";
import { PluginNavigation, PluginRuntimePage } from "./modules/plugin-runtime";
import { StatusPage } from "./modules/status-page";
import { ReportsPage } from "./modules/reports-page";
import { FormEditor } from "./components/form";
import { Modal, PageHeading, Toast } from "./ui";

const extraNav = [
  { id: "gift-statistics", title: "礼品卡统计", section: "订阅", icon: Gift },
  { id: "traffic-ranking", title: "流量排行", section: "运营", icon: Activity },
  {
    id: "system-settings",
    title: "系统配置",
    section: "系统",
    icon: Settings2,
  },
  { id: "plugins", title: "插件管理", section: "系统", icon: Package },
  { id: "themes", title: "主题管理", section: "系统", icon: Globe2 },
  { id: "system-status", title: "系统状态", section: "系统", icon: Activity },
];
const allNav = [
  { id: "", title: "工作总览", section: "工作空间", icon: LayoutDashboard },
  ...resources.map((r) => ({
    id: r.id,
    title: r.title,
    section: r.section,
    icon:
      r.id === "users"
        ? Users
        : r.id === "tickets"
          ? LifeBuoy
          : r.id === "orders"
            ? Wallet
            : r.section === "基础设施"
              ? Server
              : r.section === "内容"
                ? BookOpen
                : r.id.startsWith("gift")
                  ? Gift
                  : CreditCard,
  })),
  ...extraNav,
];
export function Application() {
  const language = useLanguage(),
    queryClient = useQueryClient();
  useEffect(() => {
    document.documentElement.lang = language;
    void queryClient.invalidateQueries();
  }, [language, queryClient]);
  const runtime = useRuntime();
  return runtime.session ? <Workspace /> : <Login />;
}
function Login() {
  const runtime = useRuntime(),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [visible, setVisible] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [config, setConfig] = useState(false);
  const latch = useRef(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (latch.current) return;
    latch.current = true;
    setBusy(true);
    setError("");
    try {
      if (!runtime.securePath)
        throw new Error(translate("请先在连接设置中填写管理路径。"));
      await runtime.login(email.trim(), password);
      setPassword("");
    } catch (e) {
      setError(e instanceof Error ? e.message : translate("登录失败"));
    } finally {
      latch.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="login-page">
      <div className="login-brand">
        <LanguageSelect />
        <Brand />
        <span>{translate("管理工作台")}</span>
      </div>
      <div className="login-layout">
        <div className="login-intro">
          <span className="login-eyebrow">LITCHI ADMIN</span>
          <h1>
            {translate("日常管理，")}
            <br />
            {translate("清晰从容。")}
          </h1>
          <p>
            {translate("从用户订阅到节点运行，")}
            <br />
            {translate("在一个工作台里掌握全局。")}
          </p>
          <div className="login-features">
            <span>
              <Users size={18} />
              {translate("账户与订阅")}
            </span>
            <span>
              <Activity size={18} />
              {translate("节点与服务器")}
            </span>
            <span>
              <ShieldCheck size={18} />
              {translate("系统与运营")}
            </span>
          </div>
          <div className="login-orbit">
            <i />
            <i />
            <span>
              <Globe2 size={58} />
            </span>
          </div>
        </div>
        <section className="login-card">
          <span className="login-card-icon">
            <ShieldCheck size={24} />
          </span>
          <h2>{translate("登录管理工作台")}</h2>
          <p>{translate("使用具有管理员权限的账户继续")}</p>
          <form onSubmit={submit}>
            <label>
              {translate("管理邮箱")}
              <input
                type="email"
                autoComplete="username"
                required
                maxLength={64}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
              />
            </label>
            <label>
              {translate("密码")}
              <div className="password-input">
                <input
                  type={visible ? "text" : "password"}
                  autoComplete="current-password"
                  minLength={8}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={translate("输入管理账户密码")}
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={
                    visible ? translate("隐藏密码") : translate("显示密码")
                  }
                  onClick={() => setVisible((v) => !v)}
                >
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>
            {error && (
              <p className="login-error" role="alert">
                {error}
              </p>
            )}
            <button className="button primary full" disabled={busy}>
              {busy ? (
                <LoaderCircle size={16} className="spin" />
              ) : (
                <ArrowRight size={16} />
              )}{" "}
              {busy ? translate("正在登录…") : translate("登录工作台")}
            </button>
          </form>
          {defaults.demoEnabled && (
            <button className="demo-entry" onClick={() => runtime.demo()}>
              {translate("先体验演示工作台")}
              <ArrowRight size={14} />
            </button>
          )}
          <div className="login-bottom">
            <span>
              <ShieldCheck size={13} />
              {translate("仅管理账户可访问")}
            </span>
            <button className="text-link" onClick={() => setConfig(true)}>
              {translate("连接设置")}
            </button>
          </div>
        </section>
      </div>
      <footer>
        © {new Date().getFullYear()} Litchi Cloud · Admin Workspace
      </footer>
      {config && <ConnectionDialog close={() => setConfig(false)} />}
    </div>
  );
}
function Brand() {
  return (
    <span className="brand-inner">
      <span className="brand-symbol">
        <span />
        <span />
      </span>
      <span>
        Litchi <small>ADMIN</small>
      </span>
    </span>
  );
}
function ConnectionDialog({ close }: { close: () => void }) {
  const runtime = useRuntime();
  return (
    <Modal
      title={translate("后台连接设置")}
      description={translate("填写接口来源与原管理端使用的管理路径。")}
      onClose={close}
    >
      <FormEditor
        fields={[
          {
            key: "base",
            label: "接口来源",
            hint: "同域部署通常为 /；本地开发通过代理连接。",
            required: true,
          },
          {
            key: "securePath",
            label: "管理路径",
            required: true,
            hint: "与现有后台 secure_path 一致，不包含 /api/v2。",
          },
        ]}
        initial={{ base: runtime.base, securePath: runtime.securePath }}
        onSave={async (data) => {
          runtime.configure(String(data.base), String(data.securePath));
          close();
        }}
        onCancel={close}
        label={translate("保存连接")}
      />
    </Modal>
  );
}
function Workspace() {
  const language = useLanguage();
  const runtime = useRuntime();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("litchi-admin-sidebar-collapsed") === "true";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("litchi-admin-sidebar-collapsed", String(collapsed));
    } catch {
      /* Keep the current layout. */
    }
  }, [collapsed]);
  const [theme, setTheme] = useState(
      () => localStorage.getItem("litchi-admin-theme") || "light",
    ),
    [menu, setMenu] = useState(false),
    [command, setCommand] = useState(false),
    [toast, setToast] = useState(""),
    [logout, setLogout] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const side = useRef<HTMLElement>(null);
  const [mobile, setMobile] = useState(
    () => matchMedia("(max-width:767px)").matches,
  );
  const location = useLocation();
  const current = allNav.find((n) => "/" + n.id === location.pathname);
  const title =
    current?.title ??
    (location.pathname.startsWith("/plugins/")
      ? "插件管理"
      : location.pathname === "/preferences"
        ? "工作台偏好"
        : "工作总览");
  const notify = (message: string) => {
    setToast(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 4500);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("litchi-admin-theme", theme);
  }, [theme]);
  useEffect(() => {
    const media = matchMedia("(max-width:767px)");
    const handler = () => setMobile(media.matches);
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, []);
  useEffect(() => {
    setMenu(false);
    document.title = translate(title) + " · Litchi Admin";
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname, title, language]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setCommand((v) => !v);
      }
      if (e.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  useEffect(() => {
    if (!menu || !mobile) return;
    const previous = document.activeElement as HTMLElement;
    const items = () =>
      Array.from(
        side.current?.querySelectorAll<HTMLElement>("a[href],button") ?? [],
      );
    items()[0]?.focus();
    const trap = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const controls = items(),
        first = controls[0],
        last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", trap);
    return () => {
      document.removeEventListener("keydown", trap);
      previous?.focus();
    };
  }, [menu, mobile]);
  const groups = Array.from(new Set(allNav.map((n) => n.section)));
  return (
    <div
      className={`app full-application ${collapsed && !mobile ? "sidebar-collapsed" : ""}`}
    >
      <a
        href="#main-content"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        {translate("跳到主要内容")}
      </a>
      {menu && (
        <button
          className="sidebar-backdrop"
          aria-label={translate("关闭导航")}
          onClick={() => setMenu(false)}
        />
      )}
      <aside
        ref={side}
        id="main-navigation"
        className={`sidebar ${menu ? "is-open" : ""}`}
        inert={mobile && !menu}
        role={mobile && menu ? "dialog" : undefined}
        aria-modal={mobile && menu ? true : undefined}
        aria-label={translate("主导航")}
      >
        <Link to="/" className="brand">
          <Brand />
        </Link>
        {mobile && (
          <button
            className="icon-button sidebar-close"
            aria-label={translate("关闭导航")}
            onClick={() => setMenu(false)}
          >
            <X size={20} />
          </button>
        )}
        <div className="workspace">
          <div className="workspace-icon">
            <Globe2 size={18} />
          </div>
          <div>
            <strong>{defaults.appName}</strong>
            <span>{translate("管理工作台")}</span>
          </div>
          <ShieldCheck size={15} />
        </div>
        <div className="navigation-scroll">
          {groups.map((group) => (
            <div className="nav-section" key={translate(group)}>
              <div className="nav-label">{translate(group)}</div>
              <nav>
                {allNav
                  .filter((n) => n.section === group)
                  .map((item) => (
                    <NavLink
                      key={item.id}
                      to={"/" + item.id}
                      end={item.id === ""}
                      title={translate(item.title)}
                      aria-label={translate(item.title)}
                    >
                      <item.icon size={17} />
                      <span className="nav-item-label">
                        {translate(item.title)}
                      </span>
                    </NavLink>
                  ))}
              </nav>
            </div>
          ))}
          <PluginNavigation />
        </div>
        <div className="sidebar-bottom">
          <div className="preview-note">
            <span
              className={
                runtime.session?.mode === "demo"
                  ? "preview-dot"
                  : "connected-dot"
              }
            />
            <strong>
              {runtime.session?.mode === "demo"
                ? translate("演示环境")
                : translate("已连接后台")}
            </strong>
            <span>
              {runtime.session?.mode === "demo"
                ? translate("所有操作仅影响演示数据")
                : translate("使用真实业务数据")}
            </span>
          </div>
          <button className="admin-profile" onClick={() => setLogout(true)}>
            <span className="profile-avatar">L</span>
            <span>
              <strong>{runtime.session?.email}</strong>
              <small>{translate("管理账户")}</small>
            </span>
            <LogOut size={15} />
          </button>
        </div>
      </aside>
      <div className="main-shell" inert={mobile && menu}>
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button navigation-toggle"
              aria-label={translate(
                mobile
                  ? menu
                    ? "关闭导航"
                    : "打开导航"
                  : collapsed
                    ? "展开侧栏"
                    : "折叠侧栏",
              )}
              title={translate(
                mobile ? "打开导航" : collapsed ? "展开侧栏" : "折叠侧栏",
              )}
              aria-expanded={mobile ? menu : !collapsed}
              aria-controls="main-navigation"
              onClick={() =>
                mobile ? setMenu((v) => !v) : setCollapsed((v) => !v)
              }
            >
              {mobile ? (
                <Menu size={20} />
              ) : collapsed ? (
                <PanelLeftOpen size={20} />
              ) : (
                <PanelLeftClose size={20} />
              )}
            </button>
            <span className="desktop-only">{translate("工作空间")}</span>
            <span className="crumb-divider desktop-only">/</span>
            <strong>{translate(title)}</strong>
          </div>
          <div className="topbar-actions">
            <LanguageSelect />
            <button
              className="command-button"
              aria-label={translate("快速查找")}
              onClick={() => setCommand(true)}
            >
              <Search size={15} />
              <span>{translate("搜索页面与用户…")}</span>
              <kbd>
                <Command size={10} />K
              </kbd>
            </button>
            <span
              className={`preview-pill ${runtime.session?.mode === "live" ? "live-pill" : ""}`}
            >
              <span />
              {runtime.session?.mode === "live"
                ? translate("已连接")
                : translate("演示环境")}
            </span>
            <span className="topbar-divider" />
            <button
              className="icon-button"
              aria-label={
                theme === "dark"
                  ? translate("切换浅色模式")
                  : translate("切换深色模式")
              }
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <Link
              className="icon-button"
              aria-label={translate("工作台偏好")}
              to="/preferences"
            >
              <Settings2 size={18} />
            </Link>
          </div>
        </header>
        <main id="main-content" tabIndex={-1}>
          <PageBoundary key={location.pathname}>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              {resources.map((spec) => (
                <Route
                  key={spec.id}
                  path={"/" + spec.id}
                  element={
                    <ResourcePage key={spec.id} spec={spec} notify={notify} />
                  }
                />
              ))}
              <Route
                path="/system-settings"
                element={<SystemSettings notify={notify} />}
              />
              <Route
                path="/plugins"
                element={<ExtensionsPage kind="plugins" notify={notify} />}
              />
              <Route
                path="/plugins/:pluginCode/*"
                element={<PluginRuntimePage notify={notify} />}
              />
              <Route
                path="/themes"
                element={<ExtensionsPage kind="themes" notify={notify} />}
              />
              <Route path="/system-status" element={<StatusPage />} />
              <Route path="/gift-statistics" element={<ReportsPage gift />} />
              <Route path="/traffic-ranking" element={<ReportsPage />} />
              <Route
                path="/preferences"
                element={<Preferences theme={theme} setTheme={setTheme} />}
              />
              <Route
                path="/user/manage"
                element={<Navigate to="/users" replace />}
              />
              <Route
                path="/finance/order"
                element={<Navigate to="/orders" replace />}
              />
              <Route
                path="/finance/plan"
                element={<Navigate to="/plans" replace />}
              />
              <Route
                path="/server/manage"
                element={<Navigate to="/nodes" replace />}
              />
              <Route
                path="/server/machine"
                element={<Navigate to="/machines" replace />}
              />
              <Route
                path="/config/system/*"
                element={<Navigate to="/system-settings" replace />}
              />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </PageBoundary>
          <footer className="page-footer">
            <span>{translate("Litchi Admin · 更清晰，更从容。")}</span>
            <span>
              {runtime.session?.mode === "demo"
                ? translate("演示模式 · 刷新后恢复初始数据")
                : translate("已连接后台")}{" "}
              · v1.1.2
            </span>
          </footer>
        </main>
      </div>
      {command && <CommandPalette close={() => setCommand(false)} />}{" "}
      {toast && <Toast message={toast} />}{" "}
      {logout && (
        <Modal
          title={translate("退出管理工作台？")}
          description={translate("当前标签页的登录凭据将被清除。")}
          onClose={() => setLogout(false)}
        >
          <div className="modal-actions">
            <button
              className="button secondary"
              onClick={() => setLogout(false)}
            >
              {translate("取消")}
            </button>
            <button className="button primary" onClick={() => runtime.logout()}>
              {translate("确认退出")}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
function CommandPalette({ close }: { close: () => void }) {
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const matched = allNav.filter((n) => !q || n.title.includes(q));
  const go = (path: string) => {
    close();
    navigate(path);
  };
  return (
    <Modal
      title={translate("快速查找")}
      description={translate("搜索功能名称，或按邮箱查找用户。")}
      onClose={close}
    >
      <div className="palette-search">
        <Search size={18} />
        <input
          autoFocus
          aria-label={translate("搜索页面或用户")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={translate("搜索页面或输入用户邮箱…")}
        />
      </div>
      <div className="palette-results">
        {matched.map((n) => (
          <button key={n.id} onClick={() => go("/" + n.id)}>
            <n.icon size={18} />
            <span>{translate(n.title)}</span>
            <ArrowRight size={14} />
          </button>
        ))}
        {q && (
          <button onClick={() => go("/users?q=" + encodeURIComponent(q))}>
            <Users size={18} />
            <span>
              {translate("搜索用户：")}
              {q}
            </span>
            <ArrowRight size={14} />
          </button>
        )}
      </div>
      <div className="palette-footer">
        <kbd>esc</kbd>
        {translate("关闭")}
      </div>
    </Modal>
  );
}
function Preferences({
  theme,
  setTheme,
}: {
  theme: string;
  setTheme: (t: string) => void;
}) {
  const runtime = useRuntime();
  const [config, setConfig] = useState(false);
  return (
    <>
      <PageHeading
        eyebrow="PREFERENCES"
        title={translate("工作台偏好")}
        description={translate("调整外观和后台连接。")}
      />
      <div className="preferences">
        <section className="card">
          <div className="section-heading">
            <h2>{translate("外观模式")}</h2>
          </div>
          <div className="theme-options">
            {["light", "dark"].map((t) => (
              <button
                className={`theme-option ${t} ${theme === t ? "chosen" : ""}`}
                aria-pressed={theme === t}
                key={t}
                onClick={() => setTheme(t)}
              >
                <span className="theme-preview">
                  <i />
                  <span>
                    <i />
                    <i />
                    <i />
                  </span>
                </span>
                <span>
                  {t === "dark" ? translate("深色模式") : translate("浅色模式")}
                  <span className="radio-dot" />
                </span>
              </button>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="section-heading">
            <h2>{translate("后台连接")}</h2>
          </div>
          <div className="preference-row">
            <div>
              <strong>
                {runtime.session?.mode === "demo"
                  ? translate("演示模式")
                  : translate("正式连接")}
              </strong>
              <p>
                {translate("接口来源：")}
                {runtime.base}
              </p>
            </div>
            <button
              className="button secondary"
              onClick={() => setConfig(true)}
            >
              {translate("更改连接")}
            </button>
          </div>
        </section>
        <div className="connection-note">
          <ShieldCheck size={18} />
          <p>
            {translate(
              "登录凭据仅保存在当前标签页会话中。密码不会写入配置或持久化存储。",
            )}
          </p>
        </div>
      </div>
      {config && <ConnectionDialog close={() => setConfig(false)} />}
    </>
  );
}
function NotFound() {
  return (
    <div className="error-panel">
      <FileText size={30} />
      <h1>{translate("页面不存在")}</h1>
      <p>{translate("请从侧栏选择需要的功能。")}</p>
      <Link className="button primary" to="/">
        {translate("返回总览")}
      </Link>
    </div>
  );
}
class PageBoundary extends Component<
  { children: ReactNode },
  { error: boolean }
> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <div className="error-panel">
        <h2>{translate("页面暂时无法显示")}</h2>
        <p>{translate("请重新打开页面，已保存的数据不受影响。")}</p>
        <button className="button secondary" onClick={() => location.reload()}>
          {translate("重新加载")}
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}

