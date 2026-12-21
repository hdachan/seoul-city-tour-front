// 📝 비고 모아보기 (관리자, 조회만) – 가이드가 직접 적은 글을 모아 보고 새 카테고리 · 옵션을 찾는 화면
//  지출 / 수입 / 일비 · 하루 탭 → 투어마다 상자 하나 → 적은 글이 바로 보임
//  위에서 고른 년 · 월로 끝나는 최근 1 / 3 / 6개월
import { useEffect, useMemo, useState } from "react";
import { fetchAdminDetailStats, fetchAdminOptionStats } from "../../../api/auth";
import { dateLabel } from "./guideDetailStats";
import { TABS, filterEntries, groupByTour, isCandidate, memoEntries, monthsBack, topWords } from "./memoBoard";
import "./GuideDetailStatsTab.css";
import "./MemoBoardTab.css";

const won = (n) => `${n.toLocaleString()}원`;
const USES = 3; // 글 한 줄에 보여주는 날짜 수
const ROWS = 5; // 투어 상자에 처음 보여주는 글 수

// 글 앞에 붙는 항목 이름 (지출 항목 · 수입 항목 · 옵션 기타)
const itemOf = (m) => (m.kind === "옵션 기타" ? "옵션 기타" : m.item);
const itemClass = (m) => (m.item === "(항목 없음)" ? "is-none" : m.item === "기타" || m.kind === "옵션 기타" ? "is-etc" : "");

export default function MemoBoardTab({ year, month }) {
  const [span, setSpan] = useState(3);
  const [tab, setTab] = useState(TABS[0][0]);
  const [tour, setTour] = useState("");
  const [onlyNew, setOnlyNew] = useState(false); // 지출: 항목 없음 · 기타만
  const [q, setQ] = useState("");
  const [entries, setEntries] = useState([]);
  const [open, setOpen] = useState({}); // 전부 펼친 투어
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    Promise.all(
      monthsBack(year, month, span).map(async (m) => {
        const [detail, options] = await Promise.all([
          fetchAdminDetailStats(m.year, m.month),
          fetchAdminOptionStats(m.year, m.month),
        ]);
        // 카테고리에 없는 옵션 이름 = 기타에 직접 적은 것
        const etc = options.data.find((o) => o.details)?.details || [];
        return memoEntries(detail.data, new Set(etc.map((o) => o.name)));
      }),
    )
      .then((list) => alive && setEntries(list.flat()))
      .catch(() => {
        if (!alive) return;
        setEntries([]);
        setError("데이터를 불러오지 못했습니다.");
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [year, month, span]);

  const inTab = (name) => {
    const kinds = TABS.find(([t]) => t === name)[1];
    return entries.filter((e) => kinds.includes(e.kind));
  };
  const isExpense = tab === "지출";
  const list = useMemo(
    () => inTab(tab).filter((e) => !isExpense || !onlyNew || isCandidate(e)),
    [entries, tab, onlyNew], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const tours = useMemo(() => groupByTour(list).map((g) => g.tour), [list]);
  const pickedTour = tours.includes(tour) ? tour : ""; // 이 탭에 없는 투어면 전체
  const inTour = useMemo(() => list.filter((e) => !pickedTour || e.tour === pickedTour), [list, pickedTour]);
  const words = useMemo(() => topWords(inTour, 10), [inTour]);
  const groups = useMemo(() => groupByTour(filterEntries(inTour, q)), [inTour, q]);

  const changeTab = (name) => {
    setTab(name);
    setTour("");
    setQ("");
    setOpen({});
  };

  return (
    <div className="gds">
      <div className="mb-tabs" role="tablist" aria-label="비고 종류">
        {TABS.map(([name]) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={tab === name}
            className={`mb-tab ${tab === name ? "on" : ""}`}
            onClick={() => changeTab(name)}
          >
            {name} <span>{inTab(name).length}</span>
          </button>
        ))}
      </div>

      <div className="gds-top">
        <select value={span} onChange={(e) => setSpan(Number(e.target.value))} aria-label="기간">
          {[1, 3, 6].map((n) => (
            <option key={n} value={n}>
              최근 {n}개월
            </option>
          ))}
        </select>
        {tab !== "일비 · 하루" && (
          <select value={pickedTour} onChange={(e) => setTour(e.target.value)} aria-label="투어">
            <option value="">투어 전체</option>
            {tours.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        )}
        <input
          type="search"
          placeholder="비고 찾기 (식비, 셔틀…)"
          aria-label="비고 검색"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {loading && <span className="zero">불러오는 중…</span>}
      </div>
      {isExpense && (
        <label className="mb-only">
          <input type="checkbox" checked={onlyNew} onChange={(e) => setOnlyNew(e.target.checked)} />
          항목 없음 · 기타만 보기 (새 카테고리 후보)
        </label>
      )}

      {error && <div className="alert alert-error">⚠ {error}</div>}

      {words.length > 0 && (
        <div className="mb-words" aria-label="자주 나온 단어">
          <span className="mb-words-title">자주 나온 단어</span>
          {words.map(([w, n]) => (
            <button
              key={w}
              type="button"
              aria-pressed={q === w}
              className={`mb-word ${q === w ? "on" : ""}`}
              onClick={() => setQ(q === w ? "" : w)}
            >
              {w} <b>{n}</b>
            </button>
          ))}
        </div>
      )}

      {groups.length === 0 && !loading && <div className="gds-empty">적은 비고가 없습니다.</div>}
      {groups.map((g) => (
        <section key={g.tour} className="mb-box" aria-label={g.tour}>
          <h3 className="mb-box-head">
            <span>{g.tour}</span>
            <span className="mb-num">
              <b>{g.count}건</b>
              {isExpense && <span>{won(g.amount)}</span>}
            </span>
          </h3>
          {(open[g.tour] ? g.memos : g.memos.slice(0, ROWS)).map((m) => (
            <div key={m.key} className="mb-row">
              <div className="mb-memo">
                <div>
                  {itemOf(m) && <span className={`mb-item ${itemClass(m)}`}>{itemOf(m)}</span>}
                  {m.memo}
                </div>
                <div className="mb-uses">
                  {m.uses.slice(0, USES).map((u) => `${dateLabel(u.date)} ${u.guide}`).join(" · ")}
                  {m.uses.length > USES && ` 외 ${m.uses.length - USES}건`}
                </div>
              </div>
              <span className="mb-num">
                {m.count > 1 && <b>{m.count}건</b>}
                {m.amount !== null && <span>{won(m.amount)}</span>}
              </span>
            </div>
          ))}
          {g.memos.length > ROWS && (
            <button
              type="button"
              className="mb-more"
              onClick={() => setOpen((o) => ({ ...o, [g.tour]: !o[g.tour] }))}
            >
              {open[g.tour] ? "접기" : `더 보기 (${g.memos.length - ROWS}줄)`}
            </button>
          )}
        </section>
      ))}
    </div>
  );
}
