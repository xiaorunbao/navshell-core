/**
 * 兼容层：静态数据已迁入库（src/lib/nav/repo.ts），这里仅保留类型导出，
 * 供仍按 @/data/nav 引入类型的组件使用；数据请从 NavDataProvider 取。
 */
export type { NavSite, NavBlock, NavPanel, NavSidebarItem, NavAd } from "@/lib/nav/types";
