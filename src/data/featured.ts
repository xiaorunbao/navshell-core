/**
 * 资讯 / 书籍的 builder 已经迁到数据库（sql/012_article_book.sql → nav_article / nav_book），
 * 由 getNavShell() 随导航壳下发，这里只保留两个区块的 tab 常量（属于展示配置，不适合入库）。
 */

/** 文章区块的 tab，与原型「科技 / 社区资讯」两栏对应。 */
export const ARTICLE_SUBS = ["科技", "资讯"];

/** 书封区块的 tab，与原型「书籍 / 期刊」对应。 */
export const BOOK_SUBS = ["书籍", "期刊"];
