import catalog from "./translations.json" with { type: "json" };
export type Language = "zh-CN" | "en-US" | "ru-RU";
const listeners = new Set<() => void>();
let language: Language = "zh-CN";
try {
  const stored = localStorage.getItem("litchi-admin-language");
  if (stored === "en-US" || stored === "ru-RU") language = stored;
} catch {
  /* Storage is optional. */
}
export const getLanguage = () => language;
export function setLanguage(next: Language) {
  if (!["zh-CN", "en-US", "ru-RU"].includes(next) || next === language) return;
  language = next;
  try {
    localStorage.setItem("litchi-admin-language", next);
  } catch {
    /* Keep the session preference. */
  }
  if (typeof document !== "undefined") document.documentElement.lang = next;
  for (const listener of listeners) listener();
}
export const subscribeLanguage = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export function t(
  source: string | null | undefined,
  values: unknown[] = [],
): string {
  if (!source) return "";
  const translated = (catalog as Record<string, string[]>)[source];
  let output =
    language === "zh-CN"
      ? source
      : (translated?.[language === "en-US" ? 0 : 1] ?? source);
  if (language !== "zh-CN" && !translated) {
    for (const prefix of ["新建", "编辑", "配置 "])
      if (
        source.startsWith(prefix) &&
        (catalog as Record<string, string[]>)[source.slice(prefix.length)]
      )
        output = t(prefix) + " " + t(source.slice(prefix.length));
    if (source.endsWith("价格（元）"))
      output = t(source.slice(0, -5)) + " " + t("价格（元）");
    if (
      source.endsWith("详情") &&
      (catalog as Record<string, string[]>)[source.slice(0, -2)]
    )
      output = t(source.slice(0, -2)) + " · " + t("详情");
  }
  return output.replace(/\{(\d+)\}/g, (_, n) =>
    String(values[Number(n)] ?? ""),
  );
}
