import { useEffect, useState, useCallback, useRef } from "react";
import {
  fetchGinsengPrice,
  saveGinsengPrice,
  fetchAllGuides,
  addGinsengGuide,
  toggleGinsengGuide,
  deleteGinsengGuide,
  fetchGinsengMonthly,
  saveGinsengRecord,
  deleteGinsengRecord,
} from "../../api/auth";
import "./GinsengContent.css";

// 소수끼리 더하면 2.9800000000000004 처럼 나오는 오차를 없앤다
const cleanNum = (n) => Math.round(n * 1000) / 1000;
const fmtCount = (n) => cleanNum(n).toLocaleString();
const fmtWon = (n) => Math.round(n).toLocaleString() + "원";
const toNum = (v) => {
  const n = parseFloat(v);
  return isNaN(n) ? 0 : n;
};
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

const toCell = (rec) => ({
  id: rec.id,
  count: String(rec.count),
  saved: String(rec.count),
  priceSnapshot: rec.priceSnapshot,
});

export default function GinsengContent() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [day, setDay] = useState(now.getDate()); // 휴대폰: 입력할 날짜
  const [mobileTab, setMobileTab] = useState("input");
  const [allGuides, setAllGuides] = useState([]);
  const [price, setPrice] = useState(5000);
  const [editPrice, setEditPrice] = useState(false);
  const [tempPrice, setTempPrice] = useState(5000);
  const [cellMap, setCellMap] = useState({});
  const [saving, setSaving] = useState("");
  const [view, setView] = useState("active"); // active | inactive | all
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  // 저장하는 사이 달을 바꿔도 다른 달 화면에 섞이지 않게
  const ymRef = useRef("");
  ymRef.current = `${year}-${month}`;

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const daysInMonth = new Date(year, month, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const curDay = Math.min(day, daysInMonth);

  const loadGuides = useCallback(async () => {
    const res = await fetchAllGuides();
    setAllGuides(res.data);
  }, []);

  useEffect(() => {
    const ym = `${year}-${month}`;
    setCellMap({});
    Promise.all([fetchAllGuides(), fetchGinsengPrice(), fetchGinsengMonthly(year, month)])
      .then(([g, p, r]) => {
        if (ymRef.current !== ym) return;
        setAllGuides(g.data);
        setPrice(p.data.pricePerUnit);
        setTempPrice(p.data.pricePerUnit);
        const map = {};
        r.data.forEach((rec) => {
          map[`${rec.guideName}_${Number(rec.date.split("-")[2])}`] = toCell(rec);
        });
        setCellMap(map);
      })
      .catch(() => {
        if (ymRef.current === ym) setError("데이터를 불러오지 못했습니다.");
      });
  }, [year, month]);

  const handleSavePrice = async () => {
    try {
      await saveGinsengPrice(Number(tempPrice));
      setPrice(Number(tempPrice));
      setEditPrice(false);
      setSuccess("단가가 저장되었습니다.");
    } catch {
      setError("단가 저장 실패");
    }
  };

  const setCell = (key, patch) =>
    setCellMap((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));

  const handleCellBlur = async (guideName, d) => {
    const key = `${guideName}_${d}`;
    const cell = cellMap[key];
    if (!cell) return;
    const text = (cell.count ?? "").trim();
    const saved = cell.saved ?? "";
    if (text === saved) return;
    if (text !== "" && !/^(\d+\.?\d*|\.\d+)$/.test(text)) {
      setError(`${guideName} ${d}일: 숫자만 넣어 주세요. (예: 1.5)`);
      setCell(key, { count: saved });
      return;
    }
    const ym = `${year}-${month}`;
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    setSaving(key);
    try {
      if (text === "") {
        // 칸을 비우면 기록을 지운다
        await deleteGinsengRecord(cell.id);
      } else {
        await saveGinsengRecord(guideName, dateStr, parseFloat(text));
      }
      // 방금 저장한 칸만 다시 읽는다 (그 사이 다른 칸에 치던 숫자는 그대로)
      const r = await fetchGinsengMonthly(year, month);
      if (ymRef.current !== ym) return;
      const rec = r.data.find((x) => x.guideName === guideName && x.date === dateStr);
      setCellMap((prev) => {
        const next = { ...prev };
        const typing = prev[key]?.count !== cell.count; // 저장 중에 같은 칸을 또 고친 경우
        if (rec) next[key] = { ...toCell(rec), ...(typing ? { count: prev[key]?.count } : {}) };
        else if (typing) next[key] = { count: prev[key]?.count };
        else delete next[key];
        return next;
      });
    } catch {
      setError(`${guideName} ${d}일: 저장하지 못했습니다. 다시 넣어 주세요.`);
      if (ymRef.current === ym) setCell(key, { count: saved });
    } finally {
      setSaving((s) => (s === key ? "" : s));
    }
  };

  const guides = allGuides.filter((g) => g.active);
  const inactiveGuides = allGuides.filter((g) => !g.active);
  const displayGuides = view === "all" ? allGuides : view === "inactive" ? inactiveGuides : guides;

  const guideTotal = (n) => cleanNum(days.reduce((s, d) => s + toNum(cellMap[`${n}_${d}`]?.count), 0));
  const guideSettlement = (n) =>
    days.reduce((s, d) => {
      const c = cellMap[`${n}_${d}`];
      return c ? s + toNum(c.count) * (c.priceSnapshot || price) : s;
    }, 0);
  const sumOf = (list, fn) => list.reduce((s, g) => s + fn(g.name), 0);
  const dayTotal = (list, d) => cleanNum(sumOf(list, (n) => toNum(cellMap[`${n}_${d}`]?.count)));

  // 월 합계 · 비율은 활성 가이드만 (비활성은 "비활성" 보기에서 따로)
  const grandTotal = cleanNum(sumOf(guides, guideTotal));
  const grandSettlement = sumOf(guides, guideSettlement);
  const percent = (g) =>
    !g.active || !grandTotal || !guideTotal(g.name)
      ? "-"
      : ((guideTotal(g.name) / grandTotal) * 100).toFixed(1) + "%";

  const footGuides = view === "inactive" ? inactiveGuides : guides;
  const footLabel = view === "inactive" ? "비활성 합계" : "전체 합계";
  const footTotal = cleanNum(sumOf(footGuides, guideTotal));
  const footSettlement = sumOf(footGuides, guideSettlement);
  const footPercent = view === "inactive" || !grandTotal ? "-" : "100%";

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);

  const cellProps = (g, d) => {
    const key = `${g.name}_${d}`;
    const cell = cellMap[key];
    return {
      type: "text",
      inputMode: "decimal",
      autoComplete: "off",
      "aria-label": `${g.name} ${d}일`,
      value: cell?.count ?? "",
      onChange: (e) => setCell(key, { count: e.target.value }),
      onBlur: () => g.active && handleCellBlur(g.name, d),
      disabled: !g.active,
      title: cell?.priceSnapshot ? `저장 단가: ${cell.priceSnapshot.toLocaleString()}원` : "",
    };
  };

  const emptyText = view === "inactive" ? "비활성 가이드가 없습니다." : "가이드를 추가해주세요.";

  const openGuideModal = () => {
    setError("");
    setShowGuideModal(true);
    loadGuides().catch(() => {}); // 판매 기록 여부를 최신으로
  };

  return (
    <div className="ginseng-wrapper">
      <div className="ginseng-toolbar">
        <div className="g-bar">
          <select
            aria-label="연도"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="g-select"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}년
              </option>
            ))}
          </select>
          <select
            aria-label="월"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="g-select"
          >
            {months.map((m) => (
              <option key={m} value={m}>
                {m}월
              </option>
            ))}
          </select>
          <Seg
            label="가이드 보기"
            value={view}
            onChange={setView}
            items={[
              ["active", "활성", guides.length],
              ["inactive", "비활성", inactiveGuides.length],
              ["all", "전체", allGuides.length],
            ]}
          />
        </div>
        <div className="g-bar g-bar-right">
          <div className="price-area">
            <span className="price-label">인삼 단가</span>
            {editPrice ? (
              <div className="g-price-edit">
                <input
                  type="number"
                  aria-label="인삼 단가"
                  value={tempPrice}
                  onChange={(e) => setTempPrice(e.target.value)}
                  className="price-input"
                />
                <span>원</span>
                <button className="btn-primary" onClick={handleSavePrice}>
                  저장
                </button>
                <button
                  className="btn-outline"
                  onClick={() => {
                    setEditPrice(false);
                    setTempPrice(price);
                  }}
                >
                  취소
                </button>
              </div>
            ) : (
              <div className="g-price-edit">
                <span className="price-value">{price.toLocaleString()}원</span>
                <button className="btn-outline" onClick={() => setEditPrice(true)}>
                  수정
                </button>
              </div>
            )}
          </div>
          {!(isMobile && editPrice) && (
            <button className="btn-outline" onClick={openGuideModal}>
              가이드 관리
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="alert alert-error" onClick={() => setError("")}>
          ⚠ {error}
        </div>
      )}
      {success && (
        <div className="alert alert-success" onClick={() => setSuccess("")}>
          ✅ {success}
        </div>
      )}

      {/* 합계 */}
      {grandTotal > 0 && (
        <div className="g-cards">
          <div className="g-card">
            <div className="g-card-label">{month}월 총 판매량</div>
            <div className="g-card-value">
              {fmtCount(grandTotal)}
              <small>개</small>
            </div>
          </div>
          <div className="g-card is-main">
            <div className="g-card-label">총 정산금액</div>
            <div className="g-card-value">{fmtWon(grandSettlement)}</div>
          </div>
          <div className="g-card is-green">
            <div className="g-card-label">참여 가이드</div>
            <div className="g-card-value">
              {guides.filter((g) => guideTotal(g.name) > 0).length}
              <small>명</small>
            </div>
          </div>
        </div>
      )}

      {isMobile && (
        <Seg
          label="화면 고르기"
          wide
          value={mobileTab}
          onChange={setMobileTab}
          items={[
            ["input", "날짜별 입력"],
            ["sum", `${month}월 합계`],
          ]}
        />
      )}

      {isMobile && mobileTab === "input" && (
        <div className="gm-box">
          <div className="gm-day">
            <button aria-label="전날" disabled={curDay <= 1} onClick={() => setDay(curDay - 1)}>
              ◀
            </button>
            <select aria-label="날짜" value={curDay} onChange={(e) => setDay(Number(e.target.value))}>
              {days.map((d) => (
                <option key={d} value={d}>
                  {month}월 {d}일 ({WEEK[new Date(year, month - 1, d).getDay()]})
                </option>
              ))}
            </select>
            <button aria-label="다음날" disabled={curDay >= daysInMonth} onClick={() => setDay(curDay + 1)}>
              ▶
            </button>
          </div>
          {displayGuides.length === 0 && <p className="gm-empty">{emptyText}</p>}
          {displayGuides.map((g) => (
            <label key={`${g.id}_${curDay}`} className={`gm-row ${g.active ? "" : "is-off"}`}>
              <span className="gm-name">
                {g.name}
                {!g.active && <span className="inactive-badge">비활성</span>}
              </span>
              <input
                {...cellProps(g, curDay)}
                className={`gm-input ${saving === `${g.name}_${curDay}` ? "saving" : ""}`}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              />
              <span className="gm-unit">개</span>
            </label>
          ))}
          {displayGuides.length > 0 && (
            <div className="gm-foot">
              <span>
                {curDay}일 {footLabel}
              </span>
              <b>{fmtCount(dayTotal(footGuides, curDay))}개</b>
            </div>
          )}
        </div>
      )}

      {isMobile && mobileTab === "sum" && (
        <div className="gm-box">
          <table className="gm-table">
            <thead>
              <tr>
                <th>가이드</th>
                <th>판매량</th>
                <th>정산금액</th>
                <th>비율</th>
              </tr>
            </thead>
            <tbody>
              {displayGuides.length === 0 && (
                <tr>
                  <td colSpan={4} className="gm-empty">
                    {emptyText}
                  </td>
                </tr>
              )}
              {displayGuides.map((g) => (
                <tr key={g.id} className={g.active ? "" : "is-off"}>
                  <td>
                    {g.name}
                    {!g.active && <span className="inactive-badge">비활성</span>}
                  </td>
                  <td>{guideTotal(g.name) ? fmtCount(guideTotal(g.name)) : "-"}</td>
                  <td>{guideSettlement(g.name) ? fmtWon(guideSettlement(g.name)) : "-"}</td>
                  <td>{percent(g)}</td>
                </tr>
              ))}
            </tbody>
            {displayGuides.length > 0 && (
              <tfoot>
                <tr>
                  <td>{footLabel}</td>
                  <td>{fmtCount(footTotal)}</td>
                  <td>{fmtWon(footSettlement)}</td>
                  <td>{footPercent}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {!isMobile && (
        <div className="ginseng-table-wrap">
          <table className="ginseng-table">
            <thead>
              <tr>
                <th className="th-guide">{month}월</th>
                {days.map((d) => (
                  <th key={d} className="th-day">
                    {d}
                  </th>
                ))}
                <th className="th-sum">합계</th>
                <th className="th-sum">정산금액</th>
                <th className="th-sum">비율</th>
              </tr>
            </thead>
            <tbody>
              {displayGuides.length === 0 && (
                <tr>
                  <td colSpan={days.length + 4} className="empty">
                    {emptyText}
                  </td>
                </tr>
              )}
              {displayGuides.map((g) => (
                <tr key={g.id} className={g.active ? "" : "g-off"}>
                  <td className="td-guide">
                    {!g.active && <span className="inactive-badge">비활성</span>}
                    <span>{g.name}</span>
                  </td>
                  {days.map((d) => (
                    <td key={d} className="td-cell">
                      <input
                        {...cellProps(g, d)}
                        className={`cell-input ${saving === `${g.name}_${d}` ? "saving" : ""}`}
                      />
                    </td>
                  ))}
                  <td className="td-total">{guideTotal(g.name) ? fmtCount(guideTotal(g.name)) : "-"}</td>
                  <td className="td-settle">
                    {guideSettlement(g.name) ? fmtWon(guideSettlement(g.name)) : "-"}
                  </td>
                  <td className="td-percent">{percent(g)}</td>
                </tr>
              ))}
            </tbody>
            {displayGuides.length > 0 && (
              <tfoot>
                <tr className="g-foot">
                  <td className="td-guide">{footLabel}</td>
                  {days.map((d) => (
                    <td key={d} className="td-cell">
                      {dayTotal(footGuides, d) ? fmtCount(dayTotal(footGuides, d)) : ""}
                    </td>
                  ))}
                  <td className="td-total">{fmtCount(footTotal)}</td>
                  <td className="td-settle">{fmtWon(footSettlement)}</td>
                  <td className="td-percent">{footPercent}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      <p className="ginseng-hint">
        숫자를 넣고 다른 곳을 누르면 자동 저장 · 칸을 비우면 기록이 지워져요
        {view === "all" && inactiveGuides.length > 0 && " · 합계에 비활성 가이드는 빠져 있어요"}
      </p>

      {showGuideModal && (
        <GuideModal
          guides={guides}
          inactiveGuides={inactiveGuides}
          reload={loadGuides}
          onClose={() => setShowGuideModal(false)}
        />
      )}
    </div>
  );
}

function Seg({ label, items, value, onChange, wide }) {
  return (
    <div className={`g-seg ${wide ? "is-wide" : ""}`} role="group" aria-label={label}>
      {items.map(([id, text, n]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>
          {text}
          {n !== undefined && <span className="g-seg-n"> {n}</span>}
        </button>
      ))}
    </div>
  );
}

// 가이드 관리: 활성 / 비활성 따로 보기, 추가, 비활성화, 삭제(판매 기록이 없을 때만)
function GuideModal({ guides, inactiveGuides, reload, onClose }) {
  const [tab, setTab] = useState("active");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [askId, setAskId] = useState(null); // 삭제 확인 중인 가이드

  const run = async (fn, failText) => {
    setError("");
    setBusy(true);
    try {
      await fn();
      setAskId(null);
      await reload();
      return true;
    } catch (err) {
      setError(err.response?.data?.error || failText);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const newName = name.trim();
    if (!newName) {
      setError("이름을 입력해주세요.");
      return;
    }
    if (inactiveGuides.some((g) => g.name === newName)) {
      setTab("inactive");
      setError("비활성 목록에 있는 이름이에요. 활성화를 눌러 주세요.");
      return;
    }
    if (await run(() => addGinsengGuide(newName), "추가 실패")) {
      setName("");
      setTab("active");
    }
  };

  const list = tab === "active" ? guides : inactiveGuides;

  return (
    <div className="modal-bg">
      <div className="modal" role="dialog" aria-label="가이드 관리">
        <div className="modal-header">
          <h3 className="modal-title" style={{ margin: 0 }}>
            가이드 관리
          </h3>
          <button className="modal-close" aria-label="닫기" onClick={onClose}>
            ✕
          </button>
        </div>

        <form onSubmit={handleAdd} className="gg-add">
          <input
            type="text"
            placeholder="새 가이드 이름"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" className="btn-primary" disabled={busy}>
            추가
          </button>
        </form>

        <Seg
          label="가이드 목록"
          wide
          value={tab}
          onChange={(t) => {
            setTab(t);
            setAskId(null);
            setError("");
          }}
          items={[
            ["active", "활성", guides.length],
            ["inactive", "비활성", inactiveGuides.length],
          ]}
        />
        <p className="gg-note">
          판매 기록이 있는 가이드는 삭제할 수 없고 비활성화만 돼요. 비활성화하면 합계에서 빠지지만 기록은 남아요.
        </p>
        {error && (
          <p className="gg-error" role="alert">
            ⚠ {error}
          </p>
        )}

        <div className="gg-list">
          {list.length === 0 && (
            <p className="gm-empty">
              {tab === "active" ? "등록된 가이드가 없습니다." : "비활성 가이드가 없습니다."}
            </p>
          )}
          {list.map((g) =>
            askId === g.id ? (
              <div key={g.id} className="gg-row is-ask">
                <span className="gg-name">{g.name} 삭제할까요?</span>
                <button
                  className="gg-btn is-del"
                  disabled={busy}
                  onClick={() => run(() => deleteGinsengGuide(g.id), "삭제 실패")}
                >
                  네, 삭제
                </button>
                <button className="gg-btn" disabled={busy} onClick={() => setAskId(null)}>
                  취소
                </button>
              </div>
            ) : (
              <div key={g.id} className="gg-row">
                <span className="gg-name">{g.name}</span>
                {g.hasRecord ? (
                  <span className="gg-has">판매 기록 있음</span>
                ) : (
                  <button
                    className="gg-btn is-del"
                    aria-label={`${g.name} 삭제`}
                    disabled={busy}
                    onClick={() => setAskId(g.id)}
                  >
                    삭제
                  </button>
                )}
                <button
                  className="gg-btn"
                  aria-label={`${g.name} ${g.active ? "비활성화" : "활성화"}`}
                  disabled={busy}
                  onClick={() => run(() => toggleGinsengGuide(g.id), "변경 실패")}
                >
                  {g.active ? "비활성화" : "활성화"}
                </button>
              </div>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
