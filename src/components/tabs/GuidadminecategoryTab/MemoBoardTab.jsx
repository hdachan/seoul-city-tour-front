// 📝 비고 모아보기 (관리자, 조회만) – 가이드가 직접 적은 글을 모아 보고 새 카테고리 · 옵션을 찾는 화면
//  위에서 고른 년 · 월로 끝나는 최근 1 / 3 / 6개월
import { useEffect, useMemo, useState } from "react";
import { fetchAdminDetailStats, fetchAdminOptionStats } from "../../../api/auth";
import { dateLabel } from "./guideDetailStats";
import { KINDS, filterEntries, groupEntries, memoEntries, monthsBack, topWords } from "./memoBoard";
import "./GuideDetailStatsTab.css";
import "./MemoBoardTab.css";

const won = (n) => `${n.toLocaleString()}원`;
const USES = 5; // 글 한 줄에 보여주는 날짜 수

export default function MemoBoardTab({ year, month }) {
  const [span, setSpan] = useState(3);
  const [kind, setKind] = useState("");
  const [q, setQ] = useState("");
  const [entries, setEntries] = useState([]);
  const [open, setOpen] = useState({}); // 직접 펼치고 접은 묶음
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

  const words = useMemo(() => topWords(filterEntries(entries, kind, "")), [entries, kind]);
  const found = useMemo(() => filterEntries(entries, kind, q), [entries, kind, q]);
  const groups = useMemo(() => groupEntries(found), [found]);
  const spent = found.filter((e) => e.kind === "지출").reduce((s, e) => s + e.amount, 0);
  const searching = !!q.trim();
  const isOpen = (key) => open[key] ?? searching; // 찾는 중이면 처음부터 펼침

  return (
    <div className="gds">
      <div className="gds-top">
        <select value={span} onChange={(e) => setSpan(Number(e.target.value))} aria-label="기간">
          {[1, 3, 6].map((n) => (
            <option key={n} value={n}>
              최근 {n}개월
            </option>
          ))}
        </select>
        <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="보기">
          <option value="">전체</option>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <input
          type="search"
          placeholder="단어로 찾기 (식비, 셔틀, 주차…)"
          aria-label="비고 검색"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen({});
          }}
        />
        {loading && <span className="zero">불러오는 중…</span>}
      </div>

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
              onClick={() => {
                setQ(q === w ? "" : w);
                setOpen({});
              }}
            >
              {w} <b>{n}</b>
            </button>
          ))}
        </div>
      )}

      <div className="gds-sub">
        {searching ? `"${q.trim()}" ` : "적은 글 "}
        {found.length.toLocaleString()}건{spent > 0 && ` · 지출 ${won(spent)}`}
      </div>

      {groups.length === 0 ? (
        !loading && <div className="gds-empty">적은 글이 없습니다.</div>
      ) : (
        <div className="gds-list">
          {groups.map((g) => (
            <div key={g.key} className="mb-group">
              <button
                type="button"
                className="mb-head"
                aria-expanded={isOpen(g.key)}
                onClick={() => setOpen((o) => ({ ...o, [g.key]: !isOpen(g.key) }))}
              >
                <span className="mb-arrow">{isOpen(g.key) ? "▼" : "▶"}</span>
                <span className="mb-name">
                  <span className="mb-kind">{g.kind}</span> <b>{g.item || g.tour}</b>
                  {g.item && <span className="mb-tour"> {g.tour}</span>}
                </span>
                <span className="mb-num">
                  <b>{g.count}건</b>
                  {g.amount !== null && <span>{won(g.amount)}</span>}
                </span>
              </button>
              {isOpen(g.key) &&
                g.memos.map((m) => (
                  <div key={m.memo} className="mb-row">
                    <div className="mb-memo">
                      <div>{m.memo}</div>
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
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
