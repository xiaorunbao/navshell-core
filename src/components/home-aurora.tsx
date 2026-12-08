/**
 * 首页整页动态渐变背景。
 *
 * 定位要点：用 absolute 而不是 fixed——背景始终铺在文档最顶部、高度一屏，
 * 页面滚动时它跟着内容一起移出视口，滚到热门区就回到浅色底，与原型一致。
 * z-index 取负值，压在正文之下、body 底色之上，所以不需要给 main 配背景。
 */
export function HomeAurora() {
  return (
    <div
      aria-hidden
      className="home-aurora pointer-events-none absolute inset-x-0 top-0 -z-10 w-full overflow-hidden"
    >
      {/* 会缓慢平移的色带 */}
      <div className="home-aurora__slide" />
      {/* 两团呼吸高光，做出深浅层次 */}
      <div className="home-aurora__glow home-aurora__glow--a" />
      <div className="home-aurora__glow home-aurora__glow--b" />
    </div>
  );
}
