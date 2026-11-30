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
  Search,
  Server,
  Settings2,
  ShieldCheck,
  Sun,
  Users,
  Wallet,
} from "lucide-react";
import { defaults, useRuntime } from "./core/runtime";
import { resources } from "./modules/registry";
import { ResourcePage } from "./modules/resource-page";
import { DashboardPage } from "./modules/dashboard";
import { SystemSettings } from "./modules/settings-page";
import { ExtensionsPage } from "./modules/extensions-page";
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
        throw new Error("请先在连接设置中填写管理路径。");
      await runtime.login(email.trim(), password);
      setPassword("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "登录失败");
    } finally {
      latch.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="login-page">
      <div className="login-brand">
        <Brand />
        <span>管理工作台</span>
      </div>
      <div className="login-layout">
        <div className="login-intro">
          <span className="login-eyebrow">LITCHI ADMIN</span>
          <h1>
            日常管理，
            <br />
            清晰从容。
          </h1>
          <p>
            从用户订阅到节点运行，
            <br />
            在一个工作台里掌握全局。
          </p>
          <div className="login-features">
            <span>
              <Users size={18} />
              账户与订阅
            </span>
            <span>
              <Activity size={18} />
              节点与服务器
            </span>
            <span>
              <ShieldCheck size={18} />
              系统与运营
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
          <h2>登录管理工作台</h2>
          <p>使用具有管理员权限的账户继续</p>
          <form onSubmit={submit}>
            <label>
              管理邮箱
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
              密码
              <div className="password-input">
                <input
                  type={visible ? "text" : "password"}
                  autoComplete="current-password"
                  minLength={8}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="输入管理账户密码"
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={visible ? "隐藏密码" : "显示密码"}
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
              {busy ? "正在登录…" : "登录工作台"}
            </button>
          </form>
          {defaults.demoEnabled && (
            <button className="demo-entry" onClick={() => runtime.demo()}>
              先体验演示工作台
              <ArrowRight size={14} />
            </button>
          )}
          <div className="login-bottom">
            <span>
              <ShieldCheck size={13} />
              仅管理账户可访问
            </span>
            <button className="text-link" onClick={() => setConfig(true)}>
              连接设置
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
      title="后台连接设置"
      description="填写接口来源与原管理端使用的管理路径。"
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
        label="保存连接"
      />
    </Modal>
  );
}
function Workspace() {
  const runtime = useRuntime();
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
    (location.pathname === "/preferences" ? "工作台偏好" : "工作总览");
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
    document.title = title + " · Litchi Admin";
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname, title]);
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
    <div className="app full-application">
      <a
        href="#main-content"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        跳到主要内容
      </a>
      {menu && (
        <button
          className="sidebar-backdrop"
          aria-label="关闭导航"
          onClick={() => setMenu(false)}
        />
      )}
      <aside
        ref={side}
        className={`sidebar ${menu ? "is-open" : ""}`}
        inert={mobile && !menu}
        role={mobile && menu ? "dialog" : undefined}
        aria-modal={mobile && menu ? true : undefined}
        aria-label="主导航"
      >
        <Link to="/" className="brand">
          <Brand />
        </Link>
        <div className="workspace">
          <div className="workspace-icon">
            <Globe2 size={18} />
          </div>
          <div>
            <strong>{defaults.appName}</strong>
            <span>管理工作台</span>
          </div>
          <ShieldCheck size={15} />
        </div>
        <div className="navigation-scroll">
          {groups.map((group) => (
            <div className="nav-section" key={group}>
              <div className="nav-label">{group}</div>
              <nav>
                {allNav
                  .filter((n) => n.section === group)
                  .map((item) => (
                    <NavLink
                      key={item.id}
                      to={"/" + item.id}
                      end={item.id === ""}
                    >
                      <item.icon size={17} />
                      <span>{item.title}</span>
                    </NavLink>
                  ))}
              </nav>
            </div>
          ))}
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
              {runtime.session?.mode === "demo" ? "演示环境" : "已连接后台"}
            </strong>
            <span>
              {runtime.session?.mode === "demo"
                ? "所有操作仅影响演示数据"
                : "使用真实业务数据"}
            </span>
          </div>
          <button className="admin-profile" onClick={() => setLogout(true)}>
            <span className="profile-avatar">L</span>
            <span>
              <strong>{runtime.session?.email}</strong>
              <small>管理账户</small>
            </span>
            <LogOut size={15} />
          </button>
        </div>
      </aside>
      <div className="main-shell" inert={mobile && menu}>
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="打开导航"
              aria-expanded={menu}
              onClick={() => setMenu(true)}
            >
              <Menu size={20} />
            </button>
            <span className="desktop-only">工作空间</span>
            <span className="crumb-divider desktop-only">/</span>
            <strong>{title}</strong>
          </div>
          <div className="topbar-actions">
            <button
              className="command-button"
              aria-label="快速查找"
              onClick={() => setCommand(true)}
            >
              <Search size={15} />
              <span>搜索页面与用户…</span>
              <kbd>
                <Command size={10} />K
              </kbd>
            </button>
            <span
              className={`preview-pill ${runtime.session?.mode === "live" ? "live-pill" : ""}`}
            >
              <span />
              {runtime.session?.mode === "live" ? "已连接" : "演示环境"}
            </span>
            <span className="topbar-divider" />
            <button
              className="icon-button"
              aria-label={theme === "dark" ? "切换浅色模式" : "切换深色模式"}
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <Link
              className="icon-button"
              aria-label="工作台偏好"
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
            <span>Litchi Admin · 更清晰，更从容。</span>
            <span>
              {runtime.session?.mode === "demo"
                ? "演示模式 · 刷新后恢复初始数据"
                : "已连接后台"}{" "}
              · v1.0.0
            </span>
          </footer>
        </main>
      </div>
      {command && <CommandPalette close={() => setCommand(false)} />}{" "}
      {toast && <Toast message={toast} />}{" "}
      {logout && (
        <Modal
          title="退出管理工作台？"
          description="当前标签页的登录凭据将被清除。"
          onClose={() => setLogout(false)}
        >
          <div className="modal-actions">
            <button
              className="button secondary"
              onClick={() => setLogout(false)}
            >
              取消
            </button>
            <button className="button primary" onClick={() => runtime.logout()}>
              确认退出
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
      title="快速查找"
      description="搜索功能名称，或按邮箱查找用户。"
      onClose={close}
    >
      <div className="palette-search">
        <Search size={18} />
        <input
          autoFocus
          aria-label="搜索页面或用户"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="搜索页面或输入用户邮箱…"
        />
      </div>
      <div className="palette-results">
        {matched.map((n) => (
          <button key={n.id} onClick={() => go("/" + n.id)}>
            <n.icon size={18} />
            <span>{n.title}</span>
            <ArrowRight size={14} />
          </button>
        ))}
        {q && (
          <button onClick={() => go("/users?q=" + encodeURIComponent(q))}>
            <Users size={18} />
            <span>搜索用户：{q}</span>
            <ArrowRight size={14} />
          </button>
        )}
      </div>
      <div className="palette-footer">
        <kbd>esc</kbd>关闭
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
        title="工作台偏好"
        description="调整外观和后台连接。"
      />
      <div className="preferences">
        <section className="card">
          <div className="section-heading">
            <h2>外观模式</h2>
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
                  {t === "dark" ? "深色模式" : "浅色模式"}
                  <span className="radio-dot" />
                </span>
              </button>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="section-heading">
            <h2>后台连接</h2>
          </div>
          <div className="preference-row">
            <div>
              <strong>
                {runtime.session?.mode === "demo" ? "演示模式" : "正式连接"}
              </strong>
              <p>接口来源：{runtime.base}</p>
            </div>
            <button
              className="button secondary"
              onClick={() => setConfig(true)}
            >
              更改连接
            </button>
          </div>
        </section>
        <div className="connection-note">
          <ShieldCheck size={18} />
          <p>
            登录凭据仅保存在当前标签页会话中。密码不会写入配置或持久化存储。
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
      <h1>页面不存在</h1>
      <p>请从侧栏选择需要的功能。</p>
      <Link className="button primary" to="/">
        返回总览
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
        <h2>页面暂时无法显示</h2>
        <p>请重新打开页面，已保存的数据不受影响。</p>
        <button className="button secondary" onClick={() => location.reload()}>
          重新加载
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}
