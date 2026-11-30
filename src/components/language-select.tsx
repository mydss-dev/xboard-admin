import { useSyncExternalStore } from "react";
import {
  getLanguage,
  setLanguage,
  subscribeLanguage,
  type Language,
} from "../core/i18n";
export function useLanguage() {
  return useSyncExternalStore(subscribeLanguage, getLanguage);
}
export function LanguageSelect() {
  const language = useLanguage();
  return (
    <select
      aria-label="Language"
      className="language-select"
      value={language}
      onChange={(e) => setLanguage(e.target.value as Language)}
    >
      <option value="zh-CN">中文</option>
      <option value="en-US">English</option>
      <option value="ru-RU">Русский</option>
    </select>
  );
}
