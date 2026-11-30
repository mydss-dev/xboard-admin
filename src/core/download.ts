import { t } from "./i18n.ts";
export async function checkedDownload(blob: Blob): Promise<Blob> {
  const head = (await blob.slice(0, 1024).text())
    .replace(/^\uFEFF/, "")
    .trimStart();
  if (
    !head ||
    blob.type.includes("json") ||
    /^(?:\{|\[)/.test(head) ||
    /^(?:<!doctype\s+html|<html|<body)/i.test(head)
  )
    throw new Error(t("后端未返回 CSV 文件"));
  return blob;
}
