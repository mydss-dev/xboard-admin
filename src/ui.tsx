import { t as translate } from "./core/i18n.ts";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X, Check, ArrowUpRight, type LucideIcon } from "lucide-react";
import { statusLabels, statusOf, type User } from "./domain";

const ModalBusyContext = createContext<((busy: boolean) => void) | null>(null);

export function useModalBusy(busy: boolean) {
  const setBusy = useContext(ModalBusyContext);
  useEffect(() => {
    setBusy?.(busy);
    return () => setBusy?.(false);
  }, [busy, setBusy]);
}

export function Modal({
  title,
  description,
  children,
  onClose,
  drawer = false,
  wide = false,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  drawer?: boolean;
  wide?: boolean;
}) {
  const returnFocus = useRef(document.activeElement as HTMLElement | null);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog.Root open onOpenChange={(open) => !open && !busy && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className={`modal ${drawer ? "drawer" : ""} ${wide ? "wide" : ""}`}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnFocus.current?.focus();
          }}
        >
          <div className="modal-heading">
            <div>
              <Dialog.Title>{translate(title)}</Dialog.Title>
              <Dialog.Description className={description ? "" : "sr-only"}>
                {translate(description || "查看和管理当前数据")}
              </Dialog.Description>
            </div>
            <Dialog.Close
              className="icon-button"
              aria-label={translate("关闭")}
              disabled={busy}
            >
              <X size={19} />
            </Dialog.Close>
          </div>
          <ModalBusyContext.Provider value={setBusy}>
            {children}
          </ModalBusyContext.Provider>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Badge({
  children,
  tone = "gray",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return (
    <span className={`badge ${tone}`}>
      <span className="status-dot" />
      {children}
    </span>
  );
}
export function UserBadge({ user }: { user: User }) {
  const status = statusOf(user);
  return (
    <Badge
      tone={
        { active: "green", expiring: "orange", expired: "gray", banned: "red" }[
          status
        ]
      }
    >
      {translate(statusLabels[status])}
    </Badge>
  );
}
export function Avatar({
  user,
  large = false,
}: {
  user: Pick<User, "id" | "name">;
  large?: boolean;
}) {
  return (
    <span
      className={`avatar avatar-${user.id % 5} ${large ? "large" : ""}`}
      aria-hidden="true"
    >
      {/[\u4e00-\u9fff]/.test(user.name)
        ? user.name.slice(-2)
        : user.name
            .split(" ")
            .map((s) => s[0])
            .join("")
            .slice(0, 2)}
    </span>
  );
}
export function Traffic({ used, total }: { used: number; total: number }) {
  const percent = Math.min(100, Math.round((used / Math.max(1, total)) * 100));
  return (
    <div className="traffic">
      <div>
        <span>
          {used.toFixed(1)} <small>/ {total} GB</small>
        </span>
        <small>{percent}%</small>
      </div>
      <div
        className={`meter ${percent > 90 ? "warning" : ""}`}
        role="progressbar"
        aria-label={translate("已用流量")}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <i style={{ width: percent + "%" }} />
      </div>
    </div>
  );
}
export function Stat({
  label,
  value,
  detail,
  icon: Icon,
  tone = "blue",
  trend,
}: {
  label: string;
  value: ReactNode;
  detail: string;
  icon: LucideIcon;
  tone?: string;
  trend?: string;
}) {
  return (
    <article className="stat-card">
      <div className="stat-top">
        <span>{translate(label)}</span>
        <span className={`stat-icon ${tone}`}>
          <Icon size={17} />
        </span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-bottom">
        <span>{detail}</span>
        {trend && (
          <span className="trend">
            <ArrowUpRight size={13} />
            {trend}
          </span>
        )}
      </div>
    </article>
  );
}
export function Empty({
  title = translate("没有找到匹配的结果"),
  description = translate("试试其他关键词，或调整筛选条件。"),
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-mark">⌕</span>
      <h3>{translate(title)}</h3>
      <p>{translate(description)}</p>
      {action}
    </div>
  );
}
export function Toast({ message }: { message: string }) {
  return (
    <div className="toast" role="status">
      <span>
        <Check size={15} />
      </span>
      {translate(message)}
    </div>
  );
}

export function PageHeading({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{translate(eyebrow)}</div>
        <h1>{translate(title)}</h1>
        <p>{translate(description)}</p>
      </div>
      <div className="heading-actions">{children}</div>
    </div>
  );
}
