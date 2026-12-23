// 👥 가이드별 (📊 가이드 정산 통계 안, 관리자 · 조회만): 장부와 대조하는 화면 (예전 🔎 가이드 상세 통계)
// 장부 맞추는 순서대로
//   ① 가이드 카드 (한 달 합계) → 누르면
//   ② 그 가이드의 📋 장부 (엑셀 장부처럼 1일 ~ 말일 표) / 📅 달력 → 날짜 누르면
//   ③ 아래에 그날 대표자 한 줄씩 (넣은 순서) + 지출 · 일비
// 금액 기준은 세 단계 모두 같음 (달력 날짜를 다 더하면 ① 카드 금액)
import { useEffect, useMemo, useState } from "react";
import { fetchAdminDetailStats } from "../../../api/auth";
import { optionLabel } from "../IncomeOptions";
import { expenseUnit } from "../../../utils/expenseUnit";
import {
  WEEKDAYS,
  calendarWeeks,
  dateLabel,
  dayStatus,
  guideRows,
  headcountText,
  ledgerRows,
  ledgerSum,
  onlyDate,
  onlyGuide,
  optionGroups,
  search,
  totals,
  wanbulOf,
} from "./guideDetailStats";
import "./GuideDetailStatsTab.css";
import { payLabel } from "../../../utils/payLabel";

const won = (n) => `${Number(n || 0).toLocaleString()}원`;
const n0 = (n) => Number(n || 0).toLocaleString();

// 합계 칸 (0원인 칸은 숨김, 현금 · 카드 · 토탈은 항상)
function SumChips({ t }) {
  const items = [
    ["현금", t.cash, "is-cash", true],
    ["카드", t.card, "is-card", true],
    ["인삼 · 책 현금", t.optCash, "is-opt"],
    ["인삼 · 책 카드", t.optCard, "is-opt"],
    ["완불", t.wanbul, "is-wanbul"],
    ["지출 (현금)", t.expCash, "is-exp", true],
    ["지출 (카드)", t.expCard, "is-exp"],
    ["일비", t.dailyFee, "is-fee"],
  ].filter(([, v, , always]) => always || v);
  return (
    <div className="gds-chips">
      <span className="gds-chip">
        <span>수입</span>
        <b>
          {t.count}건 · {t.headcount}명
        </b>
      </span>
      {items.map(([label, v, cls]) => (
        <span key={label} className="gds-chip">
          <span>{label}</span>
          <b className={cls}>{won(v)}</b>
        </span>
      ))}
      <span className="gds-chip is-total">
        <span>토탈 (현금 − 지출 현금)</span>
        <b className={t.net < 0 ? "minus" : ""}>{won(t.net)}</b>
      </span>
    </div>
  );
}

// 수입 한 건의 받은 돈 글자
function moneyText(i) {
  const p = i.paymentType;
  if (p === "그외-교차") return `현금 ${n0(i.cashIn)} + 카드 ${n0(i.cardIn)}`;
  if (p === "완불") return wanbulOf(i) ? `완불 ${n0(wanbulOf(i))}` : "완불";
  if (i.cashIn) return `현금 ${n0(i.cashIn)}`;
  if (i.cardIn) return `카드 ${n0(i.cardIn)}`;
  return "금액 없음";
}

const payClass = (p) =>
  p === "현금" || p === "그외-현금"
    ? "is-cash"
    : p === "카드" || p === "그외-카드"
    ? "is-card"
    : p === "완불"
    ? "is-wanbul"
    : "is-etc";

// ① 가이드 카드 안 미니 달력: 날짜별로 입력이 있었는지 색으로
const STATUS_TEXT = { income: "수입 입력", other: "지출 · 일비만", none: "입력 없음", future: "" };
function MiniCal({ part, year, month, today }) {
  return (
    <div className="gds-mini">
      {WEEKDAYS.map((w, i) => (
        <span key={w} className={`gds-mini-w ${i === 0 ? "sun" : i === 6 ? "sat" : ""}`}>
          {w}
        </span>
      ))}
      {calendarWeeks(year, month)
        .flat()
        .map((d, k) => {
          if (!d) return <span key={k} />;
          const s = dayStatus(part, d, today);
          return (
            <span
              key={d}
              className={`gds-mini-d is-${s} ${d === today ? "is-today" : ""}`}
              title={`${dateLabel(d)} ${STATUS_TEXT[s]}`}
            >
              {Number(d.slice(8))}
            </span>
          );
        })}
    </div>
  );
}

function MiniLegend() {
  return (
    <div className="gds-legend">
      <span>
        <i className="gds-mini-d is-income" /> 수입 입력한 날
      </span>
      <span>
        <i className="gds-mini-d is-other" /> 지출 · 일비만
      </span>
      <span>
        <i className="gds-mini-d is-none" /> 입력 없음
      </span>
    </div>
  );
}

// ③ 그날 상세 – 보기: 전체 / 수입 / 옵션 / 지출 / 일비
const DAY_VIEWS = ["전체", "수입", "옵션", "지출", "일비"];

function IncomeList({ incomes }) {
  if (incomes.length === 0) return <div className="gds-empty">수입 없음</div>;
  return (
    <div className="gds-list">
      {incomes.map((i, idx) => (
        <div key={i.id} className="gds-item">
          <span className="gds-no">{idx + 1}</span>
          <div className="gds-item-body">
            <div className="gds-item-main">
              <b className="gds-rep">{i.representativeName || "(이름 없음)"}</b>
              <span className="gds-meta">
                {i.tourName} · {headcountText(i)}
              </span>
              <span className={`gds-pay ${payClass(i.paymentType)}`}>{payLabel(i.paymentType)}</span>
              <b className="gds-money">{moneyText(i)}</b>
            </div>
            {((i.options || []).length > 0 || i.note || i.memo) && (
              <div className="gds-item-sub">
                {(i.options || []).map((o, k) => (
                  <span key={k} className="gds-opt">
                    {optionLabel(o)}
                  </span>
                ))}
                {[i.note, i.memo].filter(Boolean).length > 0 && (
                  <span className="gds-memo">비고 · {[i.note, i.memo].filter(Boolean).join(" · ")}</span>
                )}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function OptionList({ incomes }) {
  const groups = optionGroups(incomes);
  if (groups.length === 0) return <div className="gds-empty">옵션 없음</div>;
  return (
    <div className="gds-list">
      {groups.map((g) => (
        <div key={g.name} className="gds-group">
          <div className="gds-group-head">
            <b>{g.name}</b>
            <span className="gds-meta">{g.count}건</span>
            <span className="gds-group-sum">
              {g.cash > 0 && <b className="is-cash">현금 {n0(g.cash)}</b>}
              {g.card > 0 && <b className="is-card">카드 {n0(g.card)}</b>}
            </span>
          </div>
          {g.rows.map((r, k) => (
            <div key={k} className="gds-group-row">
              <span className="gds-no is-small">{r.no}</span>
              <span className="gds-rep-sm">{r.rep || "(이름 없음)"}</span>
              <span className="gds-money-sm">
                {r.option.paymentType === "교차"
                  ? `현금 ${n0(r.option.cashAmount)} + 카드 ${n0(r.option.cardAmount)}`
                  : `${r.option.paymentType || ""} ${n0(r.option.amount)}`}
              </span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function ExpenseList({ expenses }) {
  if (expenses.length === 0) return <div className="gds-empty">지출 없음</div>;
  return (
    <div className="gds-list">
      {expenses.map((e) => (
        <div key={e.id} className="gds-item is-exp-row">
          <div className="gds-item-main">
            <b className="gds-rep">{e.expenseType}</b>
            <span className="gds-meta">
              {e.tourName || "-"} · {n0(e.amount)} × {e.headcount}
              {expenseUnit(e.expenseType)}
            </span>
            <span className={`gds-pay ${e.paymentType === "현금" ? "is-cash" : "is-card"}`}>{e.paymentType}</span>
            <b className="gds-money is-exp">{won(e.totalAmount)}</b>
          </div>
          {e.memo && <div className="gds-item-sub gds-memo">비고 · {e.memo}</div>}
        </div>
      ))}
    </div>
  );
}

function FeeList({ dailyFees }) {
  if (dailyFees.length === 0) return <div className="gds-empty">일비 없음</div>;
  return (
    <div className="gds-list">
      {dailyFees.map((d) => (
        <div key={d.id} className="gds-item is-exp-row">
          <div className="gds-item-main">
            <b className="gds-rep">일비</b>
            <b className="gds-money is-fee">{won(d.amount)}</b>
          </div>
          {/* 일비옵션은 늘 한 줄 (안 고른 것도 안 고름으로 보여서 빠진 건지 헷갈리지 않게) */}
          <div className="gds-item-sub">
            <span className={d.options?.length ? "gds-memo" : "gds-memo gds-none"}>
              일비옵션 · {d.options?.length ? d.options.join(", ") : "안 고름"}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

function DayDetail({ day, date, guideName, view, onView }) {
  const t = totals(day);
  const incomes = [...day.incomes].sort((a, b) => a.id - b.id);
  const optCount = incomes.reduce((s, i) => s + (i.options || []).length, 0);
  const counts = {
    전체: null,
    수입: `${incomes.length}건`,
    옵션: `${optCount}건`,
    지출: `${day.expenses.length}건`,
    일비: `${day.dailyFees.length}건`,
  };
  // 보기별 합계 한 줄
  const sumLine = {
    수입: `현금 ${n0(t.cash)} · 카드 ${n0(t.card)}${t.wanbul ? ` · 완불 ${n0(t.wanbul)}` : ""}`,
    옵션: `인삼 · 책 현금 ${n0(t.optCash)} · 인삼 · 책 카드 ${n0(t.optCard)}`,
    지출: `지출 (현금) ${n0(t.expCash)} · 지출 (카드) ${n0(t.expCard)}`,
    일비: `일비 ${n0(t.dailyFee)}`,
  }[view];
  const show = (v) => view === "전체" || view === v;
  return (
    <div className="gds-box gds-detail">
      <div className="gds-detail-title">
        {dateLabel(date)} · {guideName}
      </div>
      <div className="gds-views gds-seg">
        {DAY_VIEWS.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            className={view === v ? "on" : ""}
            onClick={() => onView(v)}
          >
            {v}
            {counts[v] && <span className="gds-seg-count">{counts[v]}</span>}
          </button>
        ))}
      </div>

      {view === "전체" ? <SumChips t={t} /> : <div className="gds-sumline">합계 · {sumLine}</div>}

      {view === "전체" && day.memo && (
        <>
          <div className="gds-sub">📝 비고</div>
          <div className="gds-daymemo">{day.memo}</div>
        </>
      )}
      {show("수입") && (
        <>
          {view === "전체" && <div className="gds-sub">수입 {incomes.length}건 (넣은 순서)</div>}
          <IncomeList incomes={incomes} />
        </>
      )}
      {view === "옵션" && <OptionList incomes={incomes} />}
      {show("지출") && (
        <>
          {view === "전체" && <div className="gds-sub">지출 {day.expenses.length}건</div>}
          <ExpenseList expenses={day.expenses} />
        </>
      )}
      {show("일비") && (
        <>
          {view === "전체" && <div className="gds-sub">일비</div>}
          <FeeList dailyFees={day.dailyFees} />
        </>
      )}
    </div>
  );
}

// ② 📋 장부: 1일 ~ 말일 (기록 없는 날은 빈칸), 날짜 줄을 누르면 ③ 그날 상세
function Ledger({ part, year, month, date, onPick }) {
  const rows = ledgerRows(part, year, month);
  const s = ledgerSum(rows);
  const v = (n, show) => (show ? <span className={n < 0 ? "minus" : ""}>{n0(n)}</span> : "");
  const z = (n) => (n ? n0(n) : "");
  return (
    <div className="gds-ledger-wrap">
      <table className="gds-ledger">
        <colgroup>
          <col className="c-date" />
          <col span="6" />
        </colgroup>
        <thead>
          <tr>
            <th>날짜</th>
            <th>현금</th>
            <th>카드</th>
            <th>지출</th>
            <th className="is-key">Total</th>
            <th className="is-key">현금정산액</th>
            <th>일비</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.date}
              className={`${r.has || r.memo ? "has" : "off"} ${r.date === date ? "selected" : ""} ${
                r.weekday === 0 ? "wk-sun" : r.weekday === 6 ? "wk-sat" : ""
              }`}
              onClick={() => (r.has || r.memo) && onPick(r.date === date ? null : r.date)}
            >
              <td>
                {r.day} <span className="gds-wd">{WEEKDAYS[r.weekday]}</span>
                {r.memo && <span title="비고 있음"> 📝</span>}
              </td>
              <td>{z(r.cash)}</td>
              <td>{z(r.card)}</td>
              <td>{z(r.exp)}</td>
              <td className="is-key">{v(r.total, r.hasMoney)}</td>
              <td className="is-key">{v(r.cashNet, r.hasMoney)}</td>
              <td className="is-fee-col">{z(r.fee)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td>합계</td>
            <td>{n0(s.cash)}</td>
            <td>{n0(s.card)}</td>
            <td>{n0(s.exp)}</td>
            <td className="is-key">{v(s.total, true)}</td>
            <td className="is-key">{v(s.cashNet, true)}</td>
            <td className="is-fee-col">{n0(s.fee)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export default function GuideDetailStatsTab({ year, month }) {
  const now = new Date();
  const [mode, setMode] = useState("ledger"); // ② 📋 장부 / 📅 달력 (가이드를 바꿔도 유지)
  const [data, setData] = useState({ guides: [], incomes: [], expenses: [], dailyFees: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [guide, setGuide] = useState(null); // { username, name }
  const [date, setDate] = useState(null);
  const [q, setQ] = useState("");
  const [view, setView] = useState("전체"); // ③ 보기 (날짜를 바꿔도 유지)

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    fetchAdminDetailStats(year, month)
      .then((r) => alive && setData(r.data))
      .catch(() => alive && setError("데이터를 불러오지 못했습니다."))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [year, month]);

  const nameOf = (u) => data.guides.find((g) => g.username === u)?.name || u;
  const gRows = useMemo(() => guideRows(data), [data]);
  const part = useMemo(() => (guide ? onlyGuide(data, guide.username) : null), [data, guide]);
  const hits = useMemo(() => search(data, q), [data, q]);

  const goMonth = () => {
    setGuide(null);
    setDate(null);
  };
  const pickGuide = (g) => {
    setGuide(g);
    setDate(null);
  };
  const goHit = (r) => {
    setGuide({ username: r.guideUsername, name: nameOf(r.guideUsername) });
    setDate(r.date);
    setQ("");
  };
  // 년 · 월을 바꾸면 가이드 목록으로
  useEffect(goMonth, [year, month]); // eslint-disable-line react-hooks/exhaustive-deps

  const pad = (n) => String(n).padStart(2, "0");
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  return (
    <div className="gds">
      {/* 검색 (년 · 월은 위 📊 가이드 정산 통계에서) */}
      <div className="gds-top">
        <input
          type="search"
          placeholder="대표자 이름 · 비고로 찾기"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="검색"
        />
        {loading && <span className="zero">불러오는 중…</span>}
      </div>

      {error && (
        <div className="alert alert-error" onClick={() => setError("")}>
          ⚠ {error}
        </div>
      )}

      {/* 검색 결과 */}
      {q.trim() && (
        <div className="gds-box">
          <div className="gds-sub" style={{ marginTop: 0 }}>
            "{q.trim()}" 찾은 결과 {hits.incomes.length + hits.expenses.length}건 – 누르면 그 날짜로 가요
          </div>
          <div className="gds-hits">
            {hits.incomes.length + hits.expenses.length === 0 && <span className="zero">없음</span>}
            {hits.incomes.map((i) => (
              <button key={`i${i.id}`} type="button" className="gds-hit" onClick={() => goHit(i)}>
                <b>{dateLabel(i.date)}</b> · {nameOf(i.guideUsername)} · {i.representativeName || "-"} · {i.tourName} ·{" "}
                {payLabel(i.paymentType)}
              </button>
            ))}
            {hits.expenses.map((e) => (
              <button key={`e${e.id}`} type="button" className="gds-hit" onClick={() => goHit(e)}>
                <b>{dateLabel(e.date)}</b> · {nameOf(e.guideUsername)} · 지출 {e.expenseType}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ① 가이드 카드 */}
      {!guide && (
        <>
          <p className="gds-help">맞춰 볼 가이드를 누르세요.</p>
          <MiniLegend />
          <div className="gds-cards">
            {gRows.map((r) => (
              <button
                key={r.username}
                type="button"
                className={`gds-gcard ${r.days ? "" : "is-empty"}`}
                onClick={() => pickGuide({ username: r.username, name: r.name })}
              >
                <div className="gds-gname">{r.name}</div>
                {r.days ? (
                  <>
                    <div className="gds-gsub">
                      {r.days}일 근무 · 수입 {r.t.count}건
                    </div>
                    <div className="gds-gline">
                      <span>현금</span>
                      <b className="is-cash">{won(r.t.cash)}</b>
                    </div>
                    <div className="gds-gline">
                      <span>카드</span>
                      <b className="is-card">{won(r.t.card)}</b>
                    </div>
                    {r.t.optCash > 0 && (
                      <div className="gds-gline">
                        <span>인삼 · 책 현금</span>
                        <b className="is-opt">{won(r.t.optCash)}</b>
                      </div>
                    )}
                    {r.t.optCard > 0 && (
                      <div className="gds-gline">
                        <span>인삼 · 책 카드</span>
                        <b className="is-opt">{won(r.t.optCard)}</b>
                      </div>
                    )}
                    <div className="gds-gline">
                      <span>지출 (현금)</span>
                      <b className="is-exp">{won(r.t.expCash)}</b>
                    </div>
                    <div className="gds-gline is-total">
                      <span>토탈</span>
                      <b className={r.t.net < 0 ? "minus" : ""}>{won(r.t.net)}</b>
                    </div>
                  </>
                ) : (
                  <div className="gds-gsub">이번 달 입력 없음</div>
                )}
                <MiniCal part={onlyGuide(data, r.username)} year={year} month={month} today={today} />
              </button>
            ))}
          </div>
        </>
      )}

      {/* ② 가이드 달력 */}
      {guide && (
        <>
          <div className="gds-guidebar">
            <button type="button" className="gds-back" onClick={goMonth}>
              ← 가이드 목록
            </button>
            <b>
              {guide.name} · {year}년 {month}월
            </b>
          </div>
          <div className="gds-box">
            <SumChips t={totals(part)} />
          </div>
          <div className="gds-modebar">
            <div className="gds-seg" role="tablist" aria-label="보기">
              {[
                ["ledger", "장부"],
                ["calendar", "달력"],
              ].map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={mode === k}
                  className={mode === k ? "on" : ""}
                  onClick={() => setMode(k)}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="gds-help">장부와 금액이 다른 날짜를 누르면 그날 대표자별 상세가 나와요.</p>
          </div>
          {mode === "ledger" && (
            <div className="gds-split is-split">
              <div>
                <Ledger part={part} year={year} month={month} date={date} onPick={setDate} />
                <p className="gds-note">
                  현금 · 카드 = 인삼 · 책 옵션 빼고 · 지출 = 현금 지출만
                  <br />
                  Total = 현금 + 카드 − 지출 · 현금정산액 = 현금 − 지출
                </p>
              </div>
              {date ? (
                <DayDetail day={onlyDate(part, date)} date={date} guideName={guide.name} view={view} onView={setView} />
              ) : (
                <div className="gds-pick-hint">왼쪽 장부에서 날짜를 누르면 여기에 그날 상세가 나와요.</div>
              )}
            </div>
          )}
          {mode === "calendar" && (
          <div className="gds-cal-wrap">
            <table className="gds-cal">
              <thead>
                <tr>
                  {WEEKDAYS.map((w, i) => (
                    <th key={w} className={i === 0 ? "sun" : i === 6 ? "sat" : ""}>
                      {w}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {calendarWeeks(year, month).map((week, wi) => (
                  <tr key={wi}>
                    {week.map((d, di) => {
                      if (!d) return <td key={di} className="empty" />;
                      const day = onlyDate(part, d);
                      const has = day.incomes.length + day.expenses.length + day.dailyFees.length > 0;
                      const t = totals(day);
                      return (
                        <td
                          key={d}
                          className={`${has || day.memo ? "has" : "off"} ${d === date ? "selected" : ""}`}
                          onClick={() => (has || day.memo) && setDate(d === date ? null : d)}
                        >
                          <div className={`gds-dnum ${di === 0 ? "sun" : di === 6 ? "sat" : ""}`}>
                            {Number(d.slice(8))}
                            {day.memo && <span title="비고 있음"> 📝</span>}
                            {has && <span className="gds-dcount">{t.count}건</span>}
                          </div>
                          {has && (
                            <div className="gds-dlines">
                              <div>
                                <span>현금</span>
                                <b className="is-cash">{n0(t.cash)}</b>
                              </div>
                              <div>
                                <span>카드</span>
                                <b className="is-card">{n0(t.card)}</b>
                              </div>
                              {t.optCash > 0 && (
                                <div>
                                  <span>인삼·책 현금</span>
                                  <b className="is-opt">{n0(t.optCash)}</b>
                                </div>
                              )}
                              {t.optCard > 0 && (
                                <div>
                                  <span>인삼·책 카드</span>
                                  <b className="is-opt">{n0(t.optCard)}</b>
                                </div>
                              )}
                              <div>
                                <span>지출</span>
                                <b className="is-exp">{n0(t.expCash)}</b>
                              </div>
                              <div className="is-total">
                                <span>토탈</span>
                                <b className={t.net < 0 ? "minus" : ""}>{n0(t.net)}</b>
                              </div>
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
          {mode === "calendar" && (
          <p className="gds-note">
            현금 · 카드 = 투어 금액만 · 옵션현금 / 옵션카드 = 그날 옵션 (있는 날만) · 지출 = 현금 지출 · 토탈 = 현금 − 지출
          </p>
          )}

          {/* ③ 그날 상세 (달력 보기일 때는 아래에) */}
          {mode === "calendar" && date && <DayDetail day={onlyDate(part, date)} date={date} guideName={guide.name} view={view} onView={setView} />}
        </>
      )}
    </div>
  );
}
