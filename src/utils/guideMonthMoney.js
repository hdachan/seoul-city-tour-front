// 📊 내 통계 → 💰 그 달 합계 (화면 없이 테스트 가능)
//  stats  : /guide-form/stats 응답 (cashTotal · cardTotal = 인삼 · 책 옵션 빼고, expenseList)
//  records: /guide-form/records 응답 (옵션 줄 cashAmount · cardAmount) – 못 불러오면 null → 인삼 · 책 칸 없음
//  토탈 = 현금 − 현금 지출 (📂 가이드 정산관리 합계 칸과 같은 기준)
const num = (v) => Number(v || 0);
const sum = (list, fn) => (list || []).reduce((s, x) => s + fn(x), 0);
export const SEPARATE = ["인삼", "책"];

export function monthMoney(stats, records = null) {
  const exp = stats?.expenseList || [];
  const cash = num(stats?.cashTotal);
  const expCash = sum(exp.filter((e) => e.paymentType === "현금"), (e) => num(e.totalAmount));
  const expAll = sum(exp, (e) => num(e.totalAmount));
  const separate = records
    ? SEPARATE.map((name) => {
        const opts = (records || []).flatMap((r) =>
          (r.options || []).filter((o) => String(o.optionName || "").trim() === name),
        );
        return { name, cash: sum(opts, (o) => num(o.cashAmount)), card: sum(opts, (o) => num(o.cardAmount)) };
      })
    : null;
  return { cash, card: num(stats?.cardTotal), expCash, expOther: expAll - expCash, expAll, net: cash - expCash, separate };
}
