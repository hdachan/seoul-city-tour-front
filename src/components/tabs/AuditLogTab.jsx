import { useEffect, useState } from "react";
import { fetchAuditLogs } from "../../api/audit";

// 📜 변경 기록 (2개월) · 🔐 접근 시도 (30일) – 개발자 메뉴 안, 개발자만
const TYPES = ["수입", "지출", "일비", "비고", "잠금", "계정", "운행", "영수증", "영업 메모", "휴무", "영업 잠금", "영업 카테고리"];
const PAGE = 100; // 한 번에 그리는 줄 수 (3,000줄을 한꺼번에 그리면 화면이 멈칫함)
const pad2 = (n) => String(n).padStart(2, "0");

// 이번 달부터 2개월 전까지 (변경 기록 보관 기간)
const monthOptions = () => {
  const now = new Date();
  return Array.from({ length: 3 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
  });
};

const actionColor = (a) => {
  if (a === "추가" || a === "계정 만들기") return { background: "#dcfce7", color: "#166534" };
  if (a.includes("삭제")) return { background: "#fee2e2", color: "#991b1b" };
  if (a === "수정" || a === "옵션 변경") return { background: "#fef3c7", color: "#92400e" };
  if (a === "권한 없음" || a === "잘못된 토큰" || a === "로그인 막힘") return { background: "#fee2e2", color: "#991b1b" };
  if (a === "로그인 실패") return { background: "#fef3c7", color: "#92400e" };
  return { background: "#f3f4f6", color: "#374151" };
};

const badge = (a) => (
  <span
    style={{
      ...actionColor(a),
      padding: "2px 8px",
      borderRadius: "6px",
      fontSize: "12px",
      fontWeight: 600,
      whiteSpace: "nowrap",
    }}
  >
    {a}
  </span>
);

export default function AuditLogTab({ kind }) {
  const isChange = kind === "CHANGE";
  const months = monthOptions();
  const [ym, setYm] = useState(months[0]);
  const [who, setWho] = useState("");
  const [type, setType] = useState("");
  const [rows, setRows] = useState([]);
  const [shown, setShown] = useState(PAGE);
  const [limited, setLimited] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const load = () => {
    setLoading(true);
    setError("");
    fetchAuditLogs({ kind, year: Number(ym.slice(0, 4)), month: Number(ym.slice(5)), who: who.trim(), type })
      .then((r) => {
        setRows(r.data.rows || []);
        setShown(PAGE);
        setLimited(!!r.data.limited);
      })
      .catch(() => setError("기록을 불러오지 못했습니다. (개발자 계정만 볼 수 있어요)"))
      .finally(() => setLoading(false));
  };

  // 월 · 종류를 바꾸면 바로, 아이디는 조회 버튼 / Enter
  useEffect(load, [kind, ym, type]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <div
        style={{
          display: "flex",
          gap: "8px",
          flexWrap: "wrap",
          alignItems: "center",
          marginBottom: "12px",
        }}
      >
        <select className="gf-date-select" aria-label="월" value={ym} onChange={(e) => setYm(e.target.value)}>
          {months.map((m) => (
            <option key={m} value={m}>
              {m.slice(0, 4)}년 {Number(m.slice(5))}월
            </option>
          ))}
        </select>
        {isChange && (
          <select className="gf-date-select" aria-label="종류" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">종류 전체</option>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
          style={{ display: "flex", gap: "6px", flex: isMobile ? "1 1 100%" : "0 1 auto" }}
        >
          <input
            className="gf-date-select"
            aria-label="아이디"
            placeholder={isChange ? "아이디 (가이드 · 한 사람)" : "아이디"}
            value={who}
            onChange={(e) => setWho(e.target.value)}
            style={{ flex: 1, minWidth: 0 }}
          />
          <button type="submit" className="btn-primary">
            조회
          </button>
        </form>
        <span style={{ fontSize: "12px", color: "#888", marginLeft: isMobile ? 0 : "auto" }}>
          {loading ? "불러오는 중..." : `${rows.length.toLocaleString()}건`}
          {isChange ? " · 2개월 보관" : " · 30일 보관"}
        </span>
      </div>

      {error && <div className="alert alert-error">⚠ {error}</div>}
      {limited && (
        <div className="alert alert-error">최근 3,000건만 보여요. 아이디나 종류로 좁혀 보세요.</div>
      )}

      {rows.length === 0 && !loading ? (
        <div className="ga-card-empty">기록이 없습니다.</div>
      ) : isMobile ? (
        <div className="ga-cards">
          {rows.slice(0, shown).map((r) => (
            <div key={r.id} className="ga-card">
              <div className="ga-card-top">
                <div>
                  <div className="ga-card-title">
                    {isChange ? `${r.type} · ${r.target || "-"}` : r.actor || "(아이디 없음)"}
                  </div>
                  <div className="ga-card-sub">
                    {r.createdAt.slice(5)}
                    {isChange && r.actor !== r.target ? ` · ${r.actor} 입력` : ""}
                    {!isChange && r.ip ? ` · ${r.ip}` : ""}
                  </div>
                </div>
                {badge(r.action)}
              </div>
              <div className="ga-card-detail">{r.summary}</div>
              {r.detail && (
                <div className="ga-card-detail" style={{ whiteSpace: "pre-line", color: "#6b7280", marginTop: "4px" }}>
                  {r.detail}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="gf-table-wrap">
          <table className="gf-table">
            <colgroup>
              <col style={{ width: "120px" }} />
              {isChange ? <col style={{ width: "150px" }} /> : <col style={{ width: "140px" }} />}
              <col style={{ width: "96px" }} />
              <col />
            </colgroup>
            <thead>
              <tr>
                <th>시간</th>
                <th>{isChange ? "누구 것 (입력한 사람)" : "아이디 · IP"}</th>
                <th>작업</th>
                <th>내용</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, shown).map((r) => (
                <tr key={r.id}>
                  <td style={{ color: "#888", fontSize: "12px" }}>{r.createdAt.slice(5)}</td>
                  <td style={{ fontSize: "13px" }}>
                    {isChange ? (
                      <>
                        <div>{r.target || "-"}</div>
                        {r.actor !== r.target && (
                          <div style={{ fontSize: "11px", color: "#1557b0" }}>{r.actor} 입력</div>
                        )}
                      </>
                    ) : (
                      <>
                        <div>{r.actor || "(없음)"}</div>
                        <div style={{ fontSize: "11px", color: "#888" }}>{r.ip}</div>
                      </>
                    )}
                  </td>
                  <td>
                    {isChange && <div style={{ fontSize: "11px", color: "#888", marginBottom: "2px" }}>{r.type}</div>}
                    {badge(r.action)}
                  </td>
                  <td style={{ fontSize: "13px" }}>
                    <div>{r.summary}</div>
                    {r.detail && (
                      <div style={{ whiteSpace: "pre-line", fontSize: "12px", color: "#6b7280", marginTop: "3px" }}>
                        {r.detail}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {rows.length > shown && (
        <button
          type="button"
          className="btn-outline"
          onClick={() => setShown((n) => n + PAGE)}
          style={{ width: "100%", marginTop: "12px", padding: "12px" }}
        >
          더 보기 ({shown.toLocaleString()} / {rows.length.toLocaleString()}건)
        </button>
      )}
    </div>
  );
}
