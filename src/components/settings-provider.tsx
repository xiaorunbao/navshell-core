"use client";

import { createContext, useContext } from "react";
import type { NavSettings } from "@/lib/settings-shared";

/** 客户端配置上下文：品牌名/字标/主题色来自库，根 layout 注入一次，组件按需取。 */
const SettingsContext = createContext<NavSettings | null>(null);

export function SettingsProvider({
  value,
  children,
}: {
  value: NavSettings;
  children: React.ReactNode;
}) {
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

/** 取配置；极端情况下（例如把组件挂到没有 Provider 的测试里）回落到内置默认。 */
export function useSettings(): NavSettings {
  const value = useContext(SettingsContext);
  if (!value) {
    throw new Error("useSettings 必须在 SettingsProvider 内使用");
  }
  return value;
}
