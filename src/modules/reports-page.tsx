import { t as translate } from "../core/i18n.ts";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRuntime } from "../core/runtime";
import { bytes, record, text } from "../core/types";
import { PageHeading, Empty, Stat } from "../ui";
import { ErrorState, Loading } from "./resource-page";
import { Gift, Ticket, Users, CheckCircle2 } from "lucide-react";
export function ReportsPage({ gift = false }: { gift?: boolean }) {
  const runtime = useRuntime(),
    [days, setDays] = useState(30),
    [type, setType] = useState("node");
  const end = Math.floor(Date.now() / 1000),
    start = end - days * 86400;
  const query = useQuery({
    queryKey: ["reports", runtime.session?.mode, gift, days, type],
    queryFn: async () =>
      record(
        await runtime.request(
          "GET",
          gift ? "/gift-card/statistics" : "/stat/getTrafficRank",
          gift
            ? {
                start_date: new Date(start * 1000).toISOString().slice(0, 10),
                end_date: new Date(end * 1000).toISOString().slice(0, 10),
              }
            : { type, start_time: start, end_time: end },
        ),
      ).data,
  });
  const data = record(query.data),
    stats = record(data.total_stats),
    rank = Array.isArray(query.data) ? query.data.map(record) : [],
    daily = Array.isArray(data.daily_usages)
      ? data.daily_usages.map(record)
      : [],
    byType = Array.isArray(data.type_stats) ? data.type_stats.map(record) : [];
  return (
    <>
      <PageHeading
        eyebrow="REPORTS"
        title={gift ? translate("礼品卡统计") : translate("流量排行")}
        description={
          gift
            ? translate("查看礼品卡发行、兑换和使用情况。")
            : translate("按节点或用户查看指定时间范围内的用量排行。")
        }
      >
        <select
          aria-label={translate("统计时间范围")}
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
        >
          <option value={7}>{translate("最近 7 天")}</option>
          <option value={30}>{translate("最近 30 天")}</option>
          <option value={90}>{translate("最近 90 天")}</option>
        </select>
        {!gift && (
          <select
            aria-label={translate("排行类型")}
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="node">{translate("节点排行")}</option>
            <option value="user">{translate("用户排行")}</option>
          </select>
        )}
      </PageHeading>
      {query.isLoading ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState error={query.error} retry={() => query.refetch()} />
      ) : gift ? (
        <>
          <div className="stats-grid">
            <Stat
              label={translate("礼品卡模板")}
              value={text(stats.templates_count)}
              detail={translate("已配置模板总数")}
              icon={Gift}
            />
            <Stat
              label={translate("已发行兑换码")}
              value={text(stats.codes_count)}
              detail={translate("累计发行数量")}
              icon={Ticket}
              tone="purple"
            />
            <Stat
              label={translate("已使用兑换码")}
              value={text(stats.used_codes_count)}
              detail={translate("累计已使用数量")}
              icon={CheckCircle2}
              tone="green"
            />
            <Stat
              label={translate("兑换次数")}
              value={text(stats.usages_count)}
              detail={translate("累计使用记录")}
              icon={Users}
              tone="orange"
            />
          </div>
          <div className="status-panels">
            <section className="card">
              <div className="section-heading">
                <h2>{translate("每日兑换")}</h2>
              </div>
              <div className="status-content">
                {daily.length ? (
                  <div className="report-rows">
                    {daily.map((row) => (
                      <div key={String(row.date)}>
                        <span>{text(row.date)}</span>
                        <strong>
                          {text(row.count)} {translate("次")}
                        </strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty title={translate("当前时间范围暂无兑换")} />
                )}
              </div>
            </section>
            <section className="card">
              <div className="section-heading">
                <h2>{translate("按模板统计")}</h2>
              </div>
              <div className="status-content">
                {byType.length ? (
                  <div className="report-rows">
                    {byType.map((row, i) => (
                      <div key={i}>
                        <span>
                          {text(row.template_name)}
                          <small>{text(row.type_name)}</small>
                        </span>
                        <strong>
                          {text(row.count)} {translate("次")}
                        </strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty title={translate("暂无模板使用记录")} />
                )}
              </div>
            </section>
          </div>
        </>
      ) : (
        <section className="card">
          <div className="section-heading">
            <h2>
              {type === "node" ? translate("节点") : translate("用户")}
              {translate("用量排行")}
            </h2>
            <span className="muted">Top 10</span>
          </div>
          <div className="status-content">
            {rank.length ? (
              <div className="ranking-list">
                {rank.map((row, i) => (
                  <div key={String(row.id)}>
                    <span className="rank-number">{i + 1}</span>
                    <div>
                      <strong>{text(row.name)}</strong>
                      <div className="meter">
                        <i
                          style={{
                            width: `${Math.min(100, (Number(row.value) / Math.max(1, Number(rank[0].value))) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                    <strong className="numeric">{bytes(row.value)}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <Empty title={translate("当前时间范围暂无上报用量")} />
            )}
          </div>
        </section>
      )}
    </>
  );
}
