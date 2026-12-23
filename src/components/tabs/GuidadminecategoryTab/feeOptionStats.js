// 💵 일비옵션별 합계 (화면 없이 테스트 가능)
//  data: 상세 통계 한 달치 { guides, dailyFees: [{ guideUsername, date, amount, options: ["야간", "기타: 내용"] }] }
//  → [{ name, count, guideCount, amount, rows: [{ date, guide, amount, options }], details? }]
//  기타에 직접 적은 건 "기타" 한 줄로 묶고 details 에 적은 내용별로 나눔
//  옵션을 안 고른 일비는 "옵션 없음"
//  한 일비에 옵션을 여러 개 고르면 옵션마다 한 번씩 셈 (그래서 옵션 금액을 다 더하면 실제 일비보다 클 수 있음)
export const ETC = "기타";
export const NONE = "옵션 없음";
const ETC_PREFIX = `${ETC}:`;

const group = (name) => ({ name, count: 0, amount: 0, users: new Set(), rows: [] });
const add = (g, f, row) => {
  g.count += 1;
  g.amount += row.amount;
  g.users.add(f.guideUsername);
  g.rows.push(row);
};
const finish = (g) => {
  const { users, ...rest } = g;
  rest.rows.sort((a, b) => a.date.localeCompare(b.date) || a.guide.localeCompare(b.guide));
  return { ...rest, guideCount: users.size };
};

export function feeOptionStats(data) {
  const names = Object.fromEntries((data?.guides || []).map((g) => [g.username, g.name]));
  const byName = new Map();
  const etcDetails = new Map();
  const get = (map, name) => {
    if (!map.has(name)) map.set(name, group(name));
    return map.get(name);
  };

  (data?.dailyFees || []).forEach((f) => {
    const options = (f.options || []).map((o) => String(o).trim()).filter(Boolean);
    const row = {
      date: f.date,
      guide: names[f.guideUsername] || f.guideUsername,
      amount: Number(f.amount || 0),
      options,
    };
    if (options.length === 0) return add(get(byName, NONE), f, row);
    // 같은 이름을 두 번 고른 경우는 한 번만
    new Set(options.map((o) => (o.startsWith(ETC_PREFIX) ? ETC : o))).forEach((name) => add(get(byName, name), f, row));
    new Set(options.filter((o) => o.startsWith(ETC_PREFIX)).map((o) => o.slice(ETC_PREFIX.length).trim() || "(내용 없음)"))
      .forEach((text) => add(get(etcDetails, text), f, row));
  });

  const order = (a, b) => b.count - a.count || b.amount - a.amount || a.name.localeCompare(b.name);
  const list = [...byName.values()].map(finish);
  const normal = list.filter((g) => g.name !== ETC && g.name !== NONE).sort(order);
  const etc = list.find((g) => g.name === ETC);
  const none = list.find((g) => g.name === NONE);
  if (etc) etc.details = [...etcDetails.values()].map(finish).sort(order);
  return [...normal, ...(etc ? [etc] : []), ...(none ? [none] : [])];
}

// 그 달 일비 실제 합계 (옵션 겹침 없이)
export const feeTotal = (data) => (data?.dailyFees || []).reduce((s, f) => s + Number(f.amount || 0), 0);
