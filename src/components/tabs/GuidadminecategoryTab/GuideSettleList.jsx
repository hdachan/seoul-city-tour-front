// 📂 가이드 정산관리 → 정산 목록: 한 줄에 한 명 (사람이 많아도 한눈에)
//  - 입력 있는 사람 위 (수입 많은 순), 입력 없는 사람 아래 (가나다순, 흐리게)
//  - 전체 / 입력 있음 / 입력 없음 / 잠금 으로 골라 보기 + 이름 찾기
//  - 이름 누르면 그 가이드 정산으로, 잠금 버튼은 지금처럼 바로 바뀜
import { useState } from "react";
import "./GuideSettleList.css";

const FILTERS = [
  ["all", "전체", () => true],
  ["has", "입력 있음", (g) => g.hasData],
  ["none", "입력 없음", (g) => !g.hasData],
  ["locked", "잠금", (g) => g.locked],
];

const cnt = (n) => (n ? `${n}건` : <span className="gsl-dash">-</span>);

export function sortGuides(list) {
  return [...list].sort((a, b) => {
    if (a.hasData !== b.hasData) return a.hasData ? -1 : 1;
    if (a.hasData) return b.incomeCount - a.incomeCount || a.name.localeCompare(b.name, "ko");
    return a.name.localeCompare(b.name, "ko");
  });
}

export default function GuideSettleList({ summary, onOpen, onToggleLock }) {
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const test = FILTERS.find((f) => f[0] === filter)[2];
  const rows = sortGuides(summary)
    .filter(test)
    .filter((g) => !q.trim() || g.name.includes(q.trim()));

  return (
    <div className="gsl">
      <div className="gsl-bar">
        <div className="gsl-seg" role="tablist" aria-label="골라 보기">
          {FILTERS.map(([k, label, f]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={filter === k}
              className={filter === k ? "on" : ""}
              onClick={() => setFilter(k)}
            >
              {label} <span className="gsl-n">{summary.filter(f).length}</span>
            </button>
          ))}
        </div>
        <input
          type="search"
          className="gsl-search"
          placeholder="이름 찾기"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="이름 찾기"
        />
      </div>

      <div className="gsl-wrap">
        <table className="gsl-table">
          <thead>
            <tr>
              <th className="c-name">이름</th>
              <th className="c-num">수입</th>
              <th className="c-num gsl-pc">지출</th>
              <th className="c-num gsl-pc">일비</th>
              <th className="gsl-pc">입력</th>
              <th className="c-lock">잠금</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="gsl-empty">
                  해당하는 가이드가 없어요.
                </td>
              </tr>
            )}
            {rows.map((g) => (
              <tr key={g.username} className={g.hasData ? "" : "is-empty"}>
                <td className="c-name">
                  <button type="button" className="gsl-name" onClick={() => onOpen(g)}>
                    {g.name}
                  </button>
                  {g.resignedAt && <span className="gsl-tag">퇴사</span>}
                </td>
                <td className="c-num">{cnt(g.incomeCount)}</td>
                <td className="c-num gsl-pc">{cnt(g.expenseCount)}</td>
                <td className="c-num gsl-pc">{cnt(g.dailyFeeCount)}</td>
                <td className="gsl-pc">
                  {g.hasData ? <span className="gsl-st is-on">입력 중</span> : <span className="gsl-st is-none">아직 없음</span>}
                </td>
                <td className="c-lock">
                  <button
                    type="button"
                    className={`gsl-lock ${g.locked ? "is-locked" : ""}`}
                    onClick={() => onToggleLock(g, g.locked)}
                    title={g.locked ? "누르면 다시 입력 가능" : "누르면 잠금 (정산 완료)"}
                  >
                    {g.locked ? "🔒 잠금" : "입력 가능"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="gsl-note">이름을 누르면 그 가이드 정산으로 들어가요 · 입력 있는 사람이 위 (수입 많은 순)</p>
    </div>
  );
}
