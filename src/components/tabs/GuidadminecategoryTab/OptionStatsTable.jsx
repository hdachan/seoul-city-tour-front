// 📊 가이드 정산 통계 → 옵션별: 그 달 옵션 합계 (전체 가이드)
// 기타에 직접 적은 옵션은 "기타" 한 줄로 묶고, 누르면 적은 이름이 펼쳐짐
// 옵션 이름을 누르면 오른쪽(휴대폰은 아래)에 가이드별 내역 (날짜 · 대표자 · 투어 · 금액)
//   detail: 상세 통계 자료 { guides, incomes } (못 불러오면 null → 합계 표만)
import { useEffect, useRef, useState } from "react";
import { optionByGuide, WEEKDAYS } from "./guideDetailStats";
import "./GuideDetailStatsTab.css";
import "./OptionStatsTable.css";

const n0 = (n) => Number(n || 0).toLocaleString();

// "2026-12-03" → "12/3 (목)"
const shortDate = (date) => {
  const [y, m, d] = date.split("-").map(Number);
  return `${m}/${d} (${WEEKDAYS[new Date(y, m - 1, d).getDay()]})`;
};

const Cells = ({ r }) => (
  <>
    <td>{r.count}건</td>
    <td>{n0(r.cash)}</td>
    <td>{n0(r.card)}</td>
    <td style={{ fontWeight: 700 }}>{n0(r.total)}</td>
  </>
);

function OptionDetail({ name, detail, onClose }) {
  const ref = useRef(null);
  // 휴대폰: 표 아래에 열려서 안 보일 수 있으니 보이는 곳까지만 내려감
  useEffect(() => {
    if (window.innerWidth < 1100) ref.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [name]);
  const d = optionByGuide(detail, name);
  return (
    <div className="gds gds-box gds-detail ost-detail" ref={ref}>
      <div className="ost-head">
        <div className="gds-detail-title">{name}</div>
        <button type="button" onClick={onClose}>
          닫기
        </button>
      </div>
      <div className="ost-sum">
        가이드 {d.guides.length}명 · {d.count}건 · 합계 <b>{n0(d.total)}원</b>
      </div>
      <div className="ost-list">
        {d.guides.map((g) => (
          <div key={g.username} className="gds-group">
            <div className="gds-group-head">
              <b>{g.name}</b>
              <span className="gds-meta">{g.rows.length}건</span>
              <span className="gds-group-sum">
                {g.cash > 0 && <b className="is-cash">현금 {n0(g.cash)}</b>}
                {g.card > 0 && <b className="is-card">카드 {n0(g.card)}</b>}
              </span>
            </div>
            {g.rows.map((r, k) => (
              <div key={k} className="gds-group-row">
                <span className="ost-date">{shortDate(r.date)}</span>
                <span className="ost-who">
                  <b>{r.rep || "(이름 없음)"}</b> <span>{r.tourName}</span>
                </span>
                <span className="ost-money">
                  {r.cash > 0 && <span>현금 {n0(r.cash)}</span>}
                  {r.card > 0 && <span>카드 {n0(r.card)}</span>}
                  {!r.cash && !r.card && <span>0</span>}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function OptionStatsTable({ rows = [], detail = null }) {
  const [open, setOpen] = useState(false); // 기타 펼침
  const [picked, setPicked] = useState(null); // 누른 옵션 이름
  const sum = (key) => rows.reduce((s, r) => s + Number(r[key] || 0), 0);

  // 달이 바뀌면 닫기
  useEffect(() => setPicked(null), [rows]);

  if (rows.length === 0) return <div className="gds-empty">이번 달 옵션 기록이 없어요.</div>;

  const pick = (name) => detail && setPicked((p) => (p === name ? null : name));
  const nameCell = (name, prefix = "") =>
    detail ? (
      <button type="button" className="ost-name" aria-pressed={picked === name}>
        {prefix}
        {name}
      </button>
    ) : (
      prefix + name
    );

  return (
    <div className={`ost${picked ? " is-open" : ""}`}>
      <div>
        <p className="ost-unit">단위: 원{detail ? " · 옵션을 누르면 가이드별로 보여요" : ""}</p>
        <div className="gds-table-wrap">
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
                if (details.length === 0)
                  return (
                    <tr key={r.name} className={picked === r.name ? "selected" : ""} onClick={() => pick(r.name)}>
                      <td style={{ fontWeight: 600 }}>{nameCell(r.name)}</td>
                      <Cells r={r} />
                    </tr>
                  );
                return [
                  <tr key={r.name} onClick={() => setOpen((v) => !v)}>
                    <td style={{ fontWeight: 600 }}>
                      <button type="button" className="ost-name" aria-expanded={open}>
                        {open ? "▼" : "▶"} {r.name}
                      </button>
                    </td>
                    <Cells r={r} />
                  </tr>,
                  ...(open
                    ? details.map((d) => (
                        <tr
                          key={`${r.name}-${d.name}`}
                          className={`is-sub${picked === d.name ? " selected" : ""}`}
                          onClick={() => pick(d.name)}
                        >
                          <td>{nameCell(d.name, "└ ")}</td>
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
                <td>{n0(sum("cash"))}</td>
                <td>{n0(sum("card"))}</td>
                <td>{n0(sum("total"))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      {picked && detail && <OptionDetail name={picked} detail={detail} onClose={() => setPicked(null)} />}
    </div>
  );
}
