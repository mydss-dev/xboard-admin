import { t as translate } from "../core/i18n.ts";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  ReceiptText,
  RefreshCw,
  Users,
  Wallet,
  ShieldCheck,
} from "lucide-react";
import { useRuntime } from "../core/runtime";
import {
  bytes,
  record,
  text,
  numeric,
  datetime,
  type RecordData,
} from "../core/types";
import { Stat, PageHeading, Empty } from "../ui";
import { ErrorState, Loading } from "./resource-page";
const money = (value: unknown) =>
  numeric(value) === null
    ? "—"
    : new Intl.NumberFormat("zh-CN", {
        style: "currency",
        currency: "CNY",
      }).format(Number(value) / 100);
export function DashboardPage() {
  const runtime = useRuntime(),
    [days, setDays] = useState(30);
  const stats = useQuery({
    queryKey: ["dashboard", runtime.session?.mode],
    queryFn: async () =>
      record(record(await runtime.request("GET", "/stat/getStats")).data),
  });
  const date = new Date();
  const end = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
  const startDate = new Date(date);
  startDate.setDate(date.getDate() - days + 1);
  const start = new Date(
    startDate.getTime() - startDate.getTimezoneOffset() * 60000,
  )
    .toISOString()
    .slice(0, 10);
  const trend = useQuery({
    queryKey: ["revenue", runtime.session?.mode, start, end],
    queryFn: async () =>
      record(
        record(
          await runtime.request("GET", "/stat/getOrder", {
            start_date: start,
            end_date: end,
            type: "paid_total",
          }),
        ).data,
      ),
  });
  const data = stats.data ?? {};
  const summary = record(trend.data?.summary);
  const daily = Array.isArray(trend.data?.list)
    ? trend.data.list.map(record)
    : Array.isArray(trend.data?.daily_stats)
      ? trend.data.daily_stats.map(record)
      : Array.isArray(trend.data?.daily)
        ? trend.data.daily.map(record)
        : [];
  return (
    <>
      <PageHeading
        eyebrow="OVERVIEW"
        title={translate("工作总览")}
        description={translate(
          "了解收入、用户和节点状态，把精力留给重要的事。",
        )}
      >
        <span className="date-label">{datetime(Date.now() / 1000, true)}</span>
        <button
          className="button secondary"
          onClick={() => {
            stats.refetch();
            trend.refetch();
          }}
        >
          <RefreshCw size={15} />
          {translate("刷新概况")}
        </button>
      </PageHeading>
      {stats.isLoading ? (
        <Loading />
      ) : stats.isError ? (
        <ErrorState error={stats.error} retry={() => stats.refetch()} />
      ) : (
        <>
          <div className="stats-grid">
            <Stat
              label={translate("今日收入")}
              value={money(data.todayIncome ?? data.day_income)}
              detail={translate("已支付订单，按后台统计口径")}
              icon={Wallet}
            />
            <Stat
              label={translate("本月收入")}
              value={money(data.currentMonthIncome ?? data.month_income)}
              detail={translate("本月累计收入")}
              icon={ReceiptText}
              tone="purple"
            />
            <Stat
              label={translate("全部用户")}
              value={text(data.totalUsers ?? data.user_total)}
              detail={translate("活跃用户：{0}", [text(data.activeUsers)])}
              icon={Users}
              tone="green"
            />
            <Stat
              label={translate("在线节点")}
              value={text(data.onlineNodes ?? data.online_nodes)}
              detail={translate("在线用户：{0}", [
                text(data.onlineUsers ?? data.online_users),
              ])}
              icon={Activity}
              tone="orange"
            />
          </div>
          <div className="dashboard-middle">
            <section className="card revenue-card">
              <div className="section-heading">
                <div>
                  <h2>{translate("收入趋势")}</h2>
                  <p>
                    {start} {translate("至")}
                    {end}
                  </p>
                </div>
                <div className="segmented">
                  {[7, 14, 30].map((d) => (
                    <button
                      key={d}
                      className={days === d ? "selected" : ""}
                      onClick={() => setDays(d)}
                    >
                      {d} {translate("天")}
                    </button>
                  ))}
                </div>
              </div>
              {trend.isLoading ? (
                <Loading />
              ) : trend.isError ? (
                <ErrorState error={trend.error} retry={() => trend.refetch()} />
              ) : (
                <>
                  <div className="chart-summary">
                    <strong>{money(summary.paid_total)}</strong>
                    <span>
                      <i />
                      {translate("已支付订单收入")}
                    </span>
                  </div>
                  {daily.length ? (
                    <RevenueChart rows={daily} />
                  ) : (
                    <Empty
                      title={translate("暂无收入记录")}
                      description={translate("当前日期范围内没有统计记录。")}
                    />
                  )}
                </>
              )}
            </section>
            <section className="card attention-card">
              <div className="section-heading">
                <div>
                  <h2>{translate("需要关注")}</h2>
                  <p>{translate("待处理事项，集中查看")}</p>
                </div>
              </div>
              <Link className="attention-item" to="/tickets?status=0">
                <span className="stat-icon orange">
                  <ReceiptText size={18} />
                </span>
                <div>
                  <strong>{translate("待处理工单")}</strong>
                  <p>
                    {text(data.ticketPendingTotal ?? data.ticket_pending_total)}{" "}
                    {translate("条待处理")}
                  </p>
                </div>
                <ArrowRight size={16} />
              </Link>
              <Link className="attention-item" to="/orders?commission=1">
                <span className="stat-icon purple">
                  <Wallet size={18} />
                </span>
                <div>
                  <strong>{translate("待确认佣金")}</strong>
                  <p>
                    {text(
                      data.commissionPendingTotal ??
                        data.commission_pending_total,
                    )}{" "}
                    {translate("笔待处理")}
                  </p>
                </div>
                <ArrowRight size={16} />
              </Link>
              <Link className="attention-item" to="/system-status">
                <span className="stat-icon green">
                  <ShieldCheck size={18} />
                </span>
                <div>
                  <strong>{translate("系统状态")}</strong>
                  <p>{translate("队列与定时任务")}</p>
                </div>
                <ArrowRight size={16} />
              </Link>
            </section>
          </div>
          <div className="stats-grid three">
            <Stat
              label={translate("本月新增用户")}
              value={text(
                data.currentMonthNewUsers ?? data.month_register_total,
              )}
              detail={translate("按后台自然月统计")}
              icon={Users}
            />
            <Stat
              label={translate("今日流量")}
              value={bytes(record(data.todayTraffic).total)}
              detail={translate("上传 {0} · 下载 {1}", [
                bytes(record(data.todayTraffic).upload),
                bytes(record(data.todayTraffic).download),
              ])}
              icon={Activity}
              tone="green"
            />
            <Stat
              label={translate("本月流量")}
              value={bytes(record(data.monthTraffic).total)}
              detail={translate("本月节点上报流量合计")}
              icon={Activity}
              tone="purple"
            />
          </div>
        </>
      )}
    </>
  );
}
function RevenueChart({ rows }: { rows: RecordData[] }) {
  const sorted = [...rows].sort((a, b) =>
    String(a.date).localeCompare(String(b.date)),
  );
  const values = sorted.map(
      (row) => Number(row.paid_total ?? row.value ?? 0) / 100,
    ),
    max = Math.max(1, ...values);
  const width = 760,
    height = 155;
  const line = values
    .map(
      (v, i) =>
        `${i ? "L" : "M"}${values.length > 1 ? (i / (values.length - 1)) * width : width / 2},${height - (v / max) * (height - 15)}`,
    )
    .join(" ");
  return (
    <div className="chart real-chart">
      <div className="chart-y">
        {[1, 0.75, 0.5, 0.25].map((n) => (
          <span key={n}>{Math.round(max * n)}</span>
        ))}
      </div>
      <svg
        viewBox={`-8 -5 ${width + 16} ${height + 20}`}
        role="img"
        aria-label={translate("已支付收入趋势")}
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="real-chart-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#007aff" stopOpacity=".18" />
            <stop offset="1" stopColor="#007aff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[30, 70, 110, 150].map((y) => (
          <line key={y} x1="0" y1={y} x2={width} y2={y} className="grid-line" />
        ))}
        {values.length > 1 && (
          <path
            d={`${line} L${width},${height} L0,${height} Z`}
            fill="url(#real-chart-fill)"
          />
        )}
        <path d={line} fill="none" stroke="#007aff" strokeWidth="2.5" />
        {values.length === 1 && (
          <circle
            cx={width / 2}
            cy={height - (values[0] / max) * (height - 15)}
            r="4"
            fill="#007aff"
          />
        )}
      </svg>
      <div className="chart-x">
        {sorted
          .filter((_, i) => i % Math.max(1, Math.ceil(sorted.length / 6)) === 0)
          .map((r, i) => (
            <span key={i}>{String(r.date).slice(5)}</span>
          ))}
      </div>
    </div>
  );
}
