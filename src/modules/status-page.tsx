import { t as translate } from "../core/i18n.ts";
import { useQuery } from "@tanstack/react-query";
import { Activity, RefreshCw } from "lucide-react";
import { useRuntime } from "../core/runtime";
import { record, type RecordData } from "../core/types";
import { PageHeading, Badge } from "../ui";
import { DataView, ErrorState, Loading } from "./resource-page";
export function StatusPage() {
  const runtime = useRuntime();
  const queries = [
    { title: "系统状态", path: "/system/getSystemStatus" },
    { title: "队列统计", path: "/system/getQueueStats" },
    { title: "队列工作负载", path: "/system/getQueueWorkload" },
    { title: "失败任务", path: "/system/getHorizonFailedJobs" },
  ];
  return (
    <>
      <PageHeading
        eyebrow="SYSTEM HEALTH"
        title={translate("系统状态")}
        description={translate("检查定时任务、队列与失败任务。")}
      />
      <div className="status-panels">
        {queries.map((q) => (
          <StatusPanel
            key={q.path}
            title={translate(q.title)}
            path={q.path}
            mode={runtime.session?.mode ?? ""}
          />
        ))}
      </div>
    </>
  );
}
function StatusPanel({
  title,
  path,
  mode,
}: {
  title: string;
  path: string;
  mode: string;
}) {
  const runtime = useRuntime();
  const query = useQuery({
    queryKey: ["status", mode, path],
    queryFn: async () =>
      record(await runtime.request("GET", path, { current: 1, page_size: 20 }))
        .data,
  });
  let value = query.data;
  if (path === "/system/getSystemStatus") {
    const d = record(value);
    value = {
      定时任务: d.schedule ? translate("正常") : translate("未运行"),
      队列: d.horizon ? translate("正常") : translate("未运行"),
      最近执行: d.schedule_last_runtime,
    };
  }
  return (
    <section className="card">
      <div className="section-heading">
        <h2>
          <Activity size={16} />
          {translate(title)}
        </h2>
        <button
          className="icon-button"
          aria-label={"刷新" + title}
          onClick={() => query.refetch()}
        >
          <RefreshCw size={15} />
        </button>
      </div>
      <div className="status-content">
        {query.isLoading ? (
          <Loading />
        ) : query.isError ? (
          <ErrorState error={query.error} retry={() => query.refetch()} />
        ) : Array.isArray(value) && !value.length ? (
          <Badge>{translate("暂无记录")}</Badge>
        ) : (
          <DataView data={value as RecordData} />
        )}
      </div>
    </section>
  );
}
