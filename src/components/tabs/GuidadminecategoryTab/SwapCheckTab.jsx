// 📂 가이드 정산관리 → 🔁 금액·인원 확인
// 그 달 모든 가이드의 지출 중 금액 · 인원이 이상하다고 본 줄을 모아 봄
//  ① 아직 확인 안 함 (🔴 바뀐 것 같음) – 가이드 화면 위 빨간 상자에 뜨는 것과 같음
//  ② ✔ 맞아요 한 것 – 누가 · 언제 눌렀는지
//  ③ 🟠 인원 많음 (참고) – 저장할 때만 물어보고 상자에는 안 뜨는 것
// [열기] 를 누르면 그 가이드 · 그날 정산 화면으로 감
import { useEffect, useState } from "react";
import { fetchAdminDetailStats, checkAdminExpenseCount } from "../../../api/auth";
import { swapLevel } from "../../../utils/swapCheck";
import { expenseUnit } from "../../../utils/expenseUnit";
import { WEEKDAYS } from "./guideDetailStats";
import "./SwapCheckTab.css";

const n0 = (v) => Number(v || 0).toLocaleString();
const shortDate = (date) => {
  const [y, m, d] = String(date).split("-").map(Number);
  return `${m}/${d} (${WEEKDAYS[new Date(y, m - 1, d).getDay()]})`;
};
const when = (at) => (at ? at.replace("T", " ").slice(5, 16).replace("-", "/") : "");

// 상세 통계 → 세 묶음 (화면 없이 테스트 가능)
export function swapGroups(data) {
  const names = Object.fromEntries((data?.guides || []).map((g) => [g.username, g.name]));
  const rows = (data?.expenses || [])
    .map((e) => ({ ...e, level: swapLevel(e), guideName: names[e.guideUsername] || e.guideUsername }))
    .filter((e) => e.level)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.guideName.localeCompare(b.guideName));
  return {
    open: rows.filter((e) => !e.countChecked && e.level === "swap"),
    checked: rows.filter((e) => e.countChecked),
    many: rows.filter((e) => !e.countChecked && e.level === "check"),
    names,
  };
}

function Row({ e, names, onOpen, onCheck }) {
  const by = e.countCheckedBy ? names[e.countCheckedBy] || e.countCheckedBy : "";
  return (
    <tr>
      <td className="sct-date">{shortDate(e.date)}</td>
      <td className="sct-guide">{e.guideName}</td>
      <td className="sct-item">
        <b>{e.expenseType}</b>
        <span>{e.tourName || "-"}</span>
      </td>
      <td className="sct-num">
        {n0(e.amount)}원 × {n0(e.headcount)}
        {expenseUnit(e.expenseType)}
        <span>= {n0(e.totalAmount)}원</span>
      </td>
      <td className="sct-state">
        {e.countChecked ? (
          <span className="sct-ok">
            ✔ {by || "맞아요"}
            {e.countCheckedAt && <small>{when(e.countCheckedAt)}</small>}
          </span>
        ) : e.level === "swap" ? (
          <span className="sct-tag is-swap">바뀐 것 같음</span>
        ) : (
          <span className="sct-tag is-check">인원 많음</span>
        )}
      </td>
      <td className="sct-btns">
        <button type="button" onClick={() => onOpen(e)}>
          열기
        </button>
        {!e.countChecked && onCheck && (
          <button type="button" className="sct-okbtn" onClick={() => onCheck(e)}>
            ✔ 맞게 적음
          </button>
        )}
      </td>
    </tr>
  );
}

function Group({ title, hint, rows, names, onOpen, onCheck, empty, tone }) {
  return (
    <section className={`sct-group is-${tone}`}>
      <h3>
        {title} <span>{rows.length}건</span>
      </h3>
      {hint && <p className="sct-hint">{hint}</p>}
      {rows.length === 0 ? (
        <div className="sct-empty">{empty}</div>
      ) : (
        <div className="sct-wrap">
          <table className="sct-table">
            <thead>
              <tr>
                <th>날짜</th>
                <th>가이드</th>
                <th>항목 · 투어</th>
                <th>금액 × 인원</th>
                <th>상태</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <Row key={e.id} e={e} names={names} onOpen={onOpen} onCheck={onCheck} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function SwapCheckTab({ year: y0, month: m0, onOpen, setError, setSuccess }) {
  const [year, setYear] = useState(y0);
  const [month, setMonth] = useState(m0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = () => {
    setLoading(true);
    setFailed(false);
    return fetchAdminDetailStats(year, month)
      .then((r) => setData(r.data))
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month]);

  const check = async (e) => {
    if (!window.confirm(`${e.guideName} · ${e.expenseType}\n금액 ${n0(e.amount)}원 × 인원 ${n0(e.headcount)}명\n이대로 맞게 적은 거죠? 확인하면 '맞게 적음'으로 옮겨져요.`)) return;
    try {
      await checkAdminExpenseCount(e.id);
      setSuccess?.("맞게 적음으로 표시했어요.");
      load();
    } catch (err) {
      setError?.(err.response?.data?.error || "확인 실패");
    }
  };

  const g = swapGroups(data);
  const now = new Date();
  const years = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];

  return (
    <div className="sct">
      <div className="sct-top">
        <p className="sct-intro">
          지출 금액과 인원이 바뀐 것 같은 줄을 모아 봐요. 합계 금액은 같아도 인원 · 단가 통계가 틀어져요.
          <br />
          기준: 🔴 인원 100명 이상 + 금액 1,000원 미만 · 🟠 인원 100명 이상 (북한책 · 0원은 빼요)
        </p>
        <div className="sct-ym">
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="년">
            {years.map((v) => (
              <option key={v} value={v}>
                {v}년
              </option>
            ))}
          </select>
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} aria-label="월">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((v) => (
              <option key={v} value={v}>
                {v}월
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading && <div className="sct-empty">불러오는 중...</div>}
      {failed && <div className="sct-empty">⚠ 불러오지 못했어요.</div>}
      {!loading && !failed && data && (
        <>
          <Group
            tone="open"
            title="🔴 아직 확인 안 함"
            hint="가이드 화면 위 빨간 상자에 뜨고 있는 것이에요. 바뀌었으면 [열기]로 들어가 고치고, 제대로 적은 거면 [✔ 맞게 적음]."
            rows={g.open}
            names={g.names}
            onOpen={onOpen}
            onCheck={check}
            empty="확인할 지출이 없어요 👍"
          />
          <Group
            tone="checked"
            title="✔ 맞게 적었다고 한 것"
            hint="가이드나 관리자가 제대로 적었다고 한 것이에요. 누가 · 언제 눌렀는지 보여요. 금액이나 인원을 고치면 여기서 빠져요."
            rows={g.checked}
            names={g.names}
            onOpen={onOpen}
            empty="아직 없어요."
          />
          <Group
            tone="many"
            title="🟠 인원 많음 (참고)"
            hint="인원만 100명이 넘는 것이에요. 진짜일 수도 있어서 가이드 화면 상자에는 안 띄우고, 저장할 때만 한 번 물어봐요."
            rows={g.many}
            names={g.names}
            onOpen={onOpen}
            onCheck={check}
            empty="없어요."
          />
        </>
      )}
    </div>
  );
}
