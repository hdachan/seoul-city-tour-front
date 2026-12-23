// 📊 가이드 정산 통계 → 일비 · 3.3% 아래: 💵 일비옵션별 합계
// 옵션을 누르면 그 옵션을 고른 일비가 날짜 · 가이드 · 금액으로 펼쳐짐
// 기타는 누르면 직접 적은 내용별로 나뉘고, 그 줄을 다시 누르면 내역이 보임
import { useEffect, useState } from "react";
import { feeOptionStats, feeTotal, NONE } from "./feeOptionStats";
import { WEEKDAYS } from "./guideDetailStats";
import "./FeeOptionTable.css";

const n0 = (n) => Number(n || 0).toLocaleString();
const shortDate = (date) => {
  const [y, m, d] = date.split("-").map(Number);
  return `${m}/${d} (${WEEKDAYS[new Date(y, m - 1, d).getDay()]})`;
};

function Rows({ rows }) {
  return (
    <tr className="fot-rows">
      <td colSpan={4}>
        {rows.map((r, k) => (
          <div key={k} className="fot-row">
            <span className="fot-date">{shortDate(r.date)}</span>
            <span className="fot-guide">
              <b>{r.guide}</b>
              <span>{r.options.length ? r.options.join(", ") : NONE}</span>
            </span>
            <span className="fot-amount">{n0(r.amount)}원</span>
          </div>
        ))}
      </td>
    </tr>
  );
}

export default function FeeOptionTable({ data }) {
  const [open, setOpen] = useState(() => new Set());
  useEffect(() => setOpen(new Set()), [data]); // 달이 바뀌면 닫기

  if (!data) return <div className="fot-empty">일비옵션 내역을 불러오지 못했어요.</div>;
  const list = feeOptionStats(data);
  if (list.length === 0) return <div className="fot-empty">이번 달 일비 기록이 없어요.</div>;

  const total = feeTotal(data);
  const toggle = (key) =>
    setOpen((s) => {
      const next = new Set(s);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });

  const line = (g, key, sub = false) => {
    const on = open.has(key);
    return [
      <tr key={key} className={`${sub ? "is-sub " : ""}${on ? "selected" : ""}`} onClick={() => toggle(key)}>
        <td>
          <button type="button" className="fot-name" aria-expanded={on}>
            {sub ? "└ " : on ? "▼ " : "▶ "}
            {g.name}
          </button>
        </td>
        <td>{g.count}건</td>
        <td>{g.guideCount}명</td>
        <td style={{ fontWeight: 700 }}>{n0(g.amount)}</td>
      </tr>,
      ...(on && g.details
        ? g.details.flatMap((d) => line(d, `${key}/${d.name}`, true))
        : on
          ? [<Rows key={`${key}-rows`} rows={g.rows} />]
          : []),
    ];
  };

  return (
    <div className="fot">
      <h3 className="fot-title">💵 일비옵션별</h3>
      <p className="fot-unit">단위: 원 · 옵션을 누르면 날짜 · 가이드별로 보여요</p>
      <div className="gds-table-wrap">
        <table className="gds-table">
          <thead>
            <tr>
              <th>일비옵션</th>
              <th>건수</th>
              <th>가이드</th>
              <th>일비 금액</th>
            </tr>
          </thead>
          <tbody>{list.flatMap((g) => line(g, g.name))}</tbody>
          <tfoot>
            <tr>
              <td>실제 일비 합계</td>
              <td>{(data.dailyFees || []).length}건</td>
              <td />
              <td>{n0(total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="fot-note">
        한 일비에 옵션을 여러 개 고르면 옵션마다 한 번씩 들어가요. 그래서 위 금액을 다 더하면 실제 일비 합계보다 클 수
        있어요.
      </p>
    </div>
  );
}
