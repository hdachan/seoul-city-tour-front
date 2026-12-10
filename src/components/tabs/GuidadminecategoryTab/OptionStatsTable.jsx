// 📊 가이드 정산 통계 → 옵션별: 그 달 옵션 합계 (전체 가이드)
// 기타에 직접 적은 옵션은 "기타" 한 줄로 묶고, 누르면 적은 이름이 펼쳐짐
import { useState } from "react";
import "./GuideDetailStatsTab.css";

const fmt = (n) => `${Number(n || 0).toLocaleString()}원`;

const Cells = ({ r }) => (
  <>
    <td>{r.count}건</td>
    <td>{fmt(r.cash)}</td>
    <td>{fmt(r.card)}</td>
    <td style={{ fontWeight: 700 }}>{fmt(r.total)}</td>
  </>
);

export default function OptionStatsTable({ rows = [] }) {
  const [open, setOpen] = useState(false);
  const sum = (key) => rows.reduce((s, r) => s + Number(r[key] || 0), 0);

  if (rows.length === 0) return <div className="gds-empty">이번 달 옵션 기록이 없어요.</div>;

  return (
    <div className="gds-table-wrap" style={{ maxWidth: 720 }}>
      <table className="gds-table">
        <thead>
          <tr>
            <th>옵션</th>
            <th>건수</th>
            <th>현금</th>
            <th>카드</th>
            <th>합계</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const details = r.details || [];
            return [
              <tr key={r.name}>
                <td style={{ fontWeight: 600 }}>
                  {details.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setOpen((v) => !v)}
                      aria-expanded={open}
                      style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontWeight: 600, fontSize: "13px", color: "#1557b0" }}
                    >
                      {open ? "▼" : "▶"} {r.name}
                    </button>
                  ) : (
                    r.name
                  )}
                </td>
                <Cells r={r} />
              </tr>,
              ...(open
                ? details.map((d) => (
                    <tr key={`${r.name}-${d.name}`} className="is-sub">
                      <td>└ {d.name}</td>
                      <Cells r={d} />
                    </tr>
                  ))
                : []),
            ];
          })}
        </tbody>
        <tfoot>
          <tr>
            <td>합계</td>
            <td>{sum("count")}건</td>
            <td>{fmt(sum("cash"))}</td>
            <td>{fmt(sum("card"))}</td>
            <td>{fmt(sum("total"))}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
