// 📝 비고 모아보기 계산 (화면 없이 테스트 가능)
// 목적: 가이드가 직접 적은 글을 모아 보고, 새로 만들 카테고리 · 옵션을 찾음

// 화면 탭 → 들어가는 종류 (옵션 기타 = 수입 옵션에서 기타로 직접 적은 이름)
export const TABS = [
  ["지출", ["지출"]],
  ["수입", ["수입", "옵션 기타"]],
  ["일비 · 하루", ["일비 기타", "하루 비고"]],
];

const NO_TOUR = "(투어 없음)";
const NO_ITEM = "(항목 없음)";
// 맞는 항목이 없어서 적은 지출 = 새 카테고리 후보
export const isCandidate = (e) => e.kind !== "지출" || e.item === NO_ITEM || e.item === "기타";

const FEE_ETC = "기타:";
const clean = (v) => String(v || "").replace(/\s+/g, " ").trim();

// (year, month) 로 끝나는 최근 count 달 → [{ year, month }] (오래된 달부터)
export const monthsBack = (year, month, count) =>
  Array.from({ length: count }, (_, i) => {
    const d = new Date(year, month - count + i, 1);
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  });

// 상세 통계 한 달치 + 카테고리에 없는 옵션 이름들 → 적은 글 한 줄씩
//  amount: 그 글에 해당하는 돈 (수입 · 하루 비고는 글과 금액이 짝이 아니라서 null)
export function memoEntries(data, customOptions = new Set()) {
  const names = Object.fromEntries((data.guides || []).map((g) => [g.username, g.name]));
  const out = [];
  const push = (kind, r, tour, item, memo, amount) => {
    const text = clean(memo);
    if (!text) return;
    out.push({
      kind,
      tour: clean(tour) || NO_TOUR,
      item: clean(item),
      memo: text,
      amount,
      date: r.date,
      guide: names[r.guideUsername] || r.guideUsername,
    });
  };
  (data.expenses || []).forEach((e) =>
    push("지출", e, e.tourName, e.expenseType || NO_ITEM, e.memo, Number(e.totalAmount || 0)),
  );
  (data.incomes || []).forEach((i) => {
    push("수입", i, i.tourName, i.note, i.memo, null);
    (i.options || [])
      .filter((o) => customOptions.has(o.optionName))
      .forEach((o) => push("옵션 기타", i, i.tourName, "", o.optionName, Number(o.amount || 0)));
  });
  (data.dailyFees || []).forEach((f) =>
    (f.options || [])
      .filter((o) => o.startsWith(FEE_ETC))
      .forEach((o) => push("일비 기타", f, "일비", "", o.slice(FEE_ETC.length), Number(f.amount || 0))),
  );
  (data.dailyMemos || []).forEach((m) => push("하루 비고", m, "하루 전체", "", m.memo, null));
  return out;
}

export const filterEntries = (entries, q) => {
  const k = clean(q).toLowerCase();
  return k
    ? entries.filter((e) => [e.memo, e.tour, e.item, e.guide].some((t) => t.toLowerCase().includes(k)))
    : entries;
};

const total = (list) =>
  list.some((e) => e.amount !== null) ? list.reduce((s, e) => s + (e.amount || 0), 0) : null;

// 투어마다 한 상자, 그 안에서 항목 · 글이 똑같으면 한 줄로 (건수 많은 순, 투어 없음은 맨 끝)
//  → [{ tour, count, amount, memos: [{ key, kind, item, memo, count, amount, uses: [{ date, guide }] }] }]
export function groupByTour(entries) {
  const byCount = (a, b) => b.count - a.count || (b.amount || 0) - (a.amount || 0);
  const collect = (list, keyOf) => {
    const map = new Map();
    list.forEach((e) => {
      const k = keyOf(e);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(e);
    });
    return [...map.entries()];
  };
  return collect(entries, (e) => e.tour)
    .map(([tour, list]) => ({
      tour,
      count: list.length,
      amount: total(list),
      memos: collect(list, (e) => JSON.stringify([e.kind, e.item, e.memo.toLowerCase()]))
        .map(([key, same]) => ({
          key,
          kind: same[0].kind,
          item: same[0].item,
          memo: same[0].memo,
          count: same.length,
          amount: total(same),
          uses: [...same].sort((a, b) => b.date.localeCompare(a.date)).map((e) => ({ date: e.date, guide: e.guide })),
        }))
        .sort(byCount),
    }))
    .sort((a, b) => (a.tour === NO_TOUR) - (b.tour === NO_TOUR) || byCount(a, b));
}

// 자주 나온 단어 [[단어, 건수]] – 한 글에 여러 번 나와도 1건, 2건 이상만
export function topWords(entries, limit = 15) {
  const counts = new Map();
  entries.forEach((e) =>
    new Set(e.memo.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2 && !/^\d/.test(w))).forEach((w) =>
      counts.set(w, (counts.get(w) || 0) + 1),
    ),
  );
  return [...counts.entries()]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko"))
    .slice(0, limit);
}
