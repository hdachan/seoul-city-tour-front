// 💼 영업 정산 – 안 쓴 날 알려주기
const WD = ["일", "월", "화", "수", "목", "금", "토"];
const parts = (d) => d.split("-").map(Number);
const weekdayOf = (d) => {
  const [y, m, dd] = parts(d);
  return new Date(y, m - 1, dd).getDay();
};
export const wdLabel = (d) => WD[weekdayOf(d)];

// 그날 상태: done 입력함 / off 휴무 / today 오늘 / missing 안 씀 / none (주말 · 앞으로 올 날)
//   기록이 있으면 휴무 · 주말이어도 입력함, 안 쓴 날은 어제까지의 평일만
export function dayStatus(d, { entered, holidays, today }) {
  if (entered.has(d)) return "done";
  if (holidays[d] !== undefined) return "off";
  if (d === today) return "today";
  const wd = weekdayOf(d);
  return d < today && wd !== 0 && wd !== 6 ? "missing" : "none";
}

const MAX_CHIPS = 6;

export function MissingDays({ dates, onPick }) {
  if (dates.length === 0) return null;
  return (
    <div className="sl-missing" role="status">
      <div className="sl-missing-title">❗ 안 쓴 날이 {dates.length}일 있어요</div>
      <div className="sl-missing-list">
        {dates.slice(0, MAX_CHIPS).map((d) => {
          const [, m, dd] = parts(d);
          return (
            <button key={d} type="button" onClick={() => onPick(d)}>
              {m}월 {dd}일 ({wdLabel(d)})
            </button>
          );
        })}
        {dates.length > MAX_CHIPS && <span>외 {dates.length - MAX_CHIPS}일</span>}
      </div>
      <div className="sl-missing-hint">날짜를 누르면 그날로 가요. 쉰 날이면 영업 휴무에 적어 주세요.</div>
    </div>
  );
}
