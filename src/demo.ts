import { plans, type User } from "./domain.ts";
const people = [
  ["Alex Chen", "alex.chen"],
  ["林小满", "xiaoman.lin"],
  ["Ryan Zhou", "ryan.zhou"],
  ["陈一诺", "yinuo.chen"],
  ["Emma Li", "emma.li"],
  ["许知远", "zhiyuan.xu"],
  ["Lucas Wu", "lucas.wu"],
  ["江晚", "wan.jiang"],
  ["Oliver", "oliver"],
  ["苏禾", "he.su"],
  ["Mia Wang", "mia.wang"],
  ["周予安", "yuan.zhou"],
  ["Ethan", "ethan"],
  ["沈星", "xing.shen"],
  ["Nora", "nora"],
  ["顾南", "nan.gu"],
  ["Leo", "leo"],
  ["唐可", "ke.tang"],
  ["Luna", "luna"],
  ["陆川", "chuan.lu"],
  ["Aria", "aria"],
  ["温宁", "ning.wen"],
  ["Noah", "noah"],
  ["季遥", "yao.ji"],
];
export const initialUsers: User[] = people.map(([name, mail], i) => ({
  id: 1048 - i,
  email: `${mail}@example.com`,
  name,
  plan: plans[i % 3],
  group: i % 3 === 2 ? "Premium" : "Standard",
  used: Math.min(
    [86.4, 218.7, 32.1, 110.2, 196.5, 308.9, 55.8, 97.1][i % 8],
    [128, 256, 512][i % 3],
  ),
  total: [128, 256, 512][i % 3],
  expires:
    i % 11 === 0
      ? null
      : i % 7 === 0
        ? "2026-11-22"
        : i % 5 === 0
          ? "2026-12-04"
          : i % 4 === 0
            ? "2026-12-06"
            : "2027-03-15",
  balance: [128, 49, 0, 256.8, 18.5, 0, 68, 9.9][i % 8],
  commission: [36, 0, 28.5, 64, 0, 12.8][i % 6],
  devices: i % 5,
  banned: i === 6 || i === 17,
  created: `2026-${i % 2 === 0 ? "11" : "10"}-${String(28 - (i % 23)).padStart(2, "0")} 14:32`,
  lastSeen: i % 5 === 0 ? "3 小时前" : `${i + 2} 分钟前`,
  note: i === 0 ? "长期订阅用户，优先通过邮件联系。" : "",
}));
export const demoOrders = initialUsers.slice(0, 12).map((u, i) => ({
  id: `LC202611${String(300100 - i).padStart(6, "0")}`,
  userId: u.id,
  email: u.email,
  plan: u.plan,
  amount: [29, 49, 89][i % 3],
  period: i % 3 === 0 ? "月付" : "季付",
  status: i % 5 === 0 ? "待支付" : i % 7 === 0 ? "已取消" : "已完成",
  date: `11-${String(30 - (i % 4)).padStart(2, "0")} ${String(14 - (i % 8)).padStart(2, "0")}:32`,
}));
export const demoNodes = [
  ["香港 · HKG 01", "HK", "Shadowsocks", true, 128, 32, 1],
  ["香港 · HKG 02", "HK", "VLESS", true, 96, 28, 1],
  ["日本 · NRT 01", "JP", "Trojan", true, 72, 46, 1.2],
  ["新加坡 · SIN 01", "SG", "Shadowsocks", true, 48, 58, 1],
  ["美国 · LAX 01", "US", "VLESS", true, 36, 142, 1.5],
  ["日本 · NRT 02", "JP", "Trojan", false, 0, 0, 1.2],
] as const;
