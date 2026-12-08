import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/settings";
import { withBrandName } from "@/lib/settings-shared";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: withBrandName("退款与交付口径", settings),
    description: "数据包、订阅、定制采集与代部署的交付标准、退款规则与争议处理方式。",
  };
}

const SECTIONS = [
  {
    title: "一、交付物定义",
    body: "标准数据包为可直接导入的 zip（内含 100 条 sample-100.json、分类映射、图标、字段说明与导入命令）；年度订阅按季度版本号交付；定制采集按约定的条数、字段与范围交付；代部署交付「站点可访问 + 后台可登录 + 部署记录」。交付链接与交付时间会写进订单台账，可随时追溯。",
  },
  {
    title: "二、未交付订单",
    body: "下单后 7 天内、尚未发出交付链接的订单，可无条件全额退款；定制单已开始采集的，定金不退，尾款未付部分自动取消。",
  },
  {
    title: "三、已交付数据包",
    body: "数据包属于可复制的数字商品，交付后不支持退款。交付前可先索取 100 条样品核验字段与质量；如交付内容与约定不符，可选择一次免费返修或按未覆盖比例退款。",
  },
  {
    title: "四、年度订阅",
    body: "订阅交付首版后 7 天内可全额退款；超过 7 天按「未使用的完整季度」比例退款，已交付的版本不回收、不得转售。",
  },
  {
    title: "五、定制采集",
    body: "定金（总额 50%）用于覆盖采集与清洗成本，开始执行后不退；交付后 7 天内可提出一次范围内的调整，超出范围按增量报价。范围或字段与约定严重不符的，返修仍不达标可退尾款。",
  },
  {
    title: "六、代部署",
    body: "服务开始前可全额退款；开始后按实际进度扣减，已完成的部署与配置不重复收费。服务器、域名、备案等第三方费用由客户自行承担，不包含在服务费内。",
  },
  {
    title: "七、数据包授权与禁止转售",
    body: "数据包授权允许用于自营或客户项目，禁止整包转售、二次分发或以「数据源」名义对外销售。壳源码允许商用与修改，但需保留页脚署名；商业数据包客户可在后台清空署名。",
  },
  {
    title: "八、争议处理",
    body: "退款或交付争议请通过下单时填写的联系方式发起，附订单号与问题说明；3 个工作日内答复。协商不成可按合同约定或平台规则处理。",
  },
];

export default async function RefundPage() {
  const settings = await getSettings();

  return (
    <main className="mx-auto max-w-[760px] px-4 py-10">
      <h1 className="text-xl font-semibold text-foreground">退款与交付口径</h1>
      <p className="mt-1 text-xs text-muted-foreground">{settings.brandName} · 最近更新：2026 年 12 月</p>
      <div className="mt-6 space-y-5">
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h2 className="text-sm font-medium text-foreground">{section.title}</h2>
            <p className="mt-1.5 text-xs leading-6 text-muted-foreground">{section.body}</p>
          </section>
        ))}
      </div>
      <p className="mt-8 text-xs text-muted-foreground">
        看价格与下单：
        <Link href="/pricing" className="text-brand hover:underline">
          定价与数据包
        </Link>
      </p>
    </main>
  );
}
