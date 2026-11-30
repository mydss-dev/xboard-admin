export type UserStatus = "active" | "expiring" | "expired" | "banned";
export interface User {
  id: number;
  email: string;
  name: string;
  plan: string;
  group: string;
  used: number;
  total: number;
  expires: string | null;
  balance: number;
  commission: number;
  devices: number;
  banned: boolean;
  created: string;
  lastSeen: string;
  note: string;
}
export const REFERENCE_DATE = "2026-11-30";
export const plans = [
  "Litchi Lite · 128G",
  "Litchi Plus · 256G",
  "Litchi Prime · 512G",
];
export const statusLabels: Record<UserStatus, string> = {
  active: "使用中",
  expiring: "即将到期",
  expired: "已到期",
  banned: "已禁用",
};
export function statusOf(user: User, date = REFERENCE_DATE): UserStatus {
  if (user.banned) return "banned";
  if (!user.expires) return "active";
  const days = Math.ceil(
    (Date.parse(user.expires + "T23:59:59+08:00") -
      Date.parse(date + "T00:00:00+08:00")) /
      86400000,
  );
  return days <= 0 ? "expired" : days <= 7 ? "expiring" : "active";
}
export interface UserFilter {
  search: string;
  status: string;
  plan: string;
  group: string;
  sort: string;
}
export function filterUsers(users: User[], filter: UserFilter): User[] {
  const query = filter.search.trim().toLowerCase();
  return users
    .filter(
      (u) =>
        (!query ||
          `${u.email} ${u.name} ${u.id}`.toLowerCase().includes(query)) &&
        (filter.status === "all" || statusOf(u) === filter.status) &&
        (!filter.plan || u.plan === filter.plan) &&
        (!filter.group || u.group === filter.group),
    )
    .sort((a, b) =>
      filter.sort === "balance"
        ? b.balance - a.balance
        : filter.sort === "traffic"
          ? b.used / Math.max(b.total, 1) - a.used / Math.max(a.total, 1)
          : b.id - a.id,
    );
}
export function csv(users: User[]): string {
  const safe = (v: unknown) =>
    '"' +
    String(v ?? "")
      .replace(/^[=+@-]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  return (
    "\uFEFF" +
    [
      [
        "用户ID",
        "邮箱",
        "套餐",
        "状态",
        "已用流量GB",
        "总流量GB",
        "到期日期",
        "余额",
      ],
      ...users.map((u) => [
        u.id,
        u.email,
        u.plan,
        statusLabels[statusOf(u)],
        u.used,
        u.total,
        u.expires ?? "长期有效",
        u.balance,
      ]),
    ]
      .map((row) => row.map(safe).join(","))
      .join("\r\n")
  );
}
export const money = (n: number) =>
  new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: "CNY",
    maximumFractionDigits: 2,
  }).format(n);
