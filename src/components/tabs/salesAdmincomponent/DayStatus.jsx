// 💼 영업 정산 – 안 쓴 날 알려주기 (지난달 1일 ~ 어제)
import { useCallback, useEffect, useRef, useState } from "react";
import { getWeeksOfMonth, pad2 } from "./salesShared";

const WD = ["일", "월", "화", "수", "목", "금", "토"];
const parts = (d) => d.split("-").map(Number);
export const wdLabel = (d) => {
  const [y, m, dd] = parts(d);
  return WD[new Date(y, m - 1, dd).getDay()];
};
const ymOf = (y, m) => `${y}-${pad2(m)}`;

// n 달 전 { year, month }
const monthBefore = (today, n) => {
  const [y, m] = parts(today);
  const d = new Date(y, m - 1 - n, 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
};

// 그날 상태: done 입력함 / off 휴무 / today 오늘 / missing 안 씀 / none (앞으로 올 날 · 쓰기 시작하기 전)
//   기록이 있으면 휴무로 적은 날이어도 입력함, 주말도 평일과 똑같이 봄 (쉰 날은 휴무로 적음)
export function dayStatus(d, { entered, holidays, today, from }) {
  if (entered.has(d)) return "done";
  if (holidays[d] !== undefined) return "off";
  if (d === today) return "today";
  return from && d >= from && d < today ? "missing" : "none";
}

export function isLockedDay(d, locks) {
  const [y, m] = parts(d);
  const lock = locks[ymOf(y, m)];
  if (!lock || lock.locked) return true;
  const week = getWeeksOfMonth(y, m).find((w) => d >= w.startStr && d <= w.endStr);
  return !week || lock.weekLocks?.[week.weekNum] !== false;
}

// 이번 달 + 지난달 기록 (보고 있는 달과 상관없이 늘 오늘 기준)
export function useRecentDays({ api, holidayApi, today }) {
  const [recent, setRecent] = useState(null);
  const seq = useRef(0);

  const reload = useCallback(async () => {
    const my = ++seq.current;
    const [cur, prev, older] = [0, 1, 2].map((n) => monthBefore(today, n));
    try {
      const two = [prev, cur];
      const [drv, off, lock, old] = await Promise.all([
        Promise.all(two.map((x) => api.getDriving(x.year, x.month))),
        Promise.all(two.map((x) => holidayApi.getMine(x.year, x.month))),
        Promise.all(two.map((x) => api.getLockStatus(x.year, x.month))),
        api.getDriving(older.year, older.month),
      ]);
      if (my !== seq.current) return;
      const dates = drv.flatMap((r) => (r.data || []).map((x) => x.date));
      const start = `${ymOf(prev.year, prev.month)}-01`;
      setRecent({
        start,
        // 새로 온 사람은 처음 쓴 날부터 (그 전 날까지 "안 씀"으로 뜨지 않게)
        from: (old.data || []).length > 0 ? start : [...dates].sort()[0] || "",
        entered: new Set(dates),
        holidays: Object.fromEntries(off.flatMap((r) => (r.data || []).map((h) => [h.date, h.reason]))),
        locks: Object.fromEntries(two.map((x, i) => [ymOf(x.year, x.month), lock[i].data || {}])),
      });
    } catch {
      // 알림만 못 보여줌 – 입력에는 영향 없음
    }
  }, [api, holidayApi, today]);

  useEffect(() => {
    reload();
    return () => {
      seq.current += 1;
    };
  }, [reload]);

  return { recent, reload };
}

// 위에 띄울 안 쓴 날: 지난달 1일 ~ 어제 중 지금 쓸 수 있는 날만 (잠긴 날은 날짜 목록에서만 보임)
export function missingDays(recent, today) {
  const out = [];
  if (!recent?.from) return out;
  const [y, m, d] = parts(recent.from);
  for (let i = 0; ; i++) {
    const x = new Date(y, m - 1, d + i);
    const s = `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`;
    if (s >= today) return out;
    if (dayStatus(s, { ...recent, today }) === "missing" && !isLockedDay(s, recent.locks)) out.push(s);
  }
}

const FIRST = 8; // 처음에 보이는 개수 (나머지는 "모두 보기")

export function MissingDays({ dates, selected, onPick }) {
  const [all, setAll] = useState(false);
  if (dates.length === 0) return null;
  const shown = all ? dates : dates.slice(-FIRST); // 많으면 최근 날부터
  return (
    <div className="sl-missing" role="status">
      <div className="sl-missing-title">
        안 쓴 날이 {dates.length}일 있어요
        {dates.length > FIRST && (
          <button type="button" className="sl-missing-more" onClick={() => setAll((v) => !v)}>
            {all ? "접기" : "모두 보기"}
          </button>
        )}
      </div>
      <div className="sl-missing-list">
        {shown.map((d) => {
          const [, m, dd] = parts(d);
          return (
            <button
              key={d}
              type="button"
              aria-label={`${m}월 ${dd}일 ${wdLabel(d)}요일로 가기`}
              aria-pressed={d === selected}
              onClick={() => onPick(d)}
            >
              {m}/{dd} ({wdLabel(d)})
            </button>
          );
        })}
      </div>
      <div className="sl-missing-hint">날짜를 누르면 그날로 가요. 쉰 날은 영업 휴무에 적으면 빠져요.</div>
    </div>
  );
}
