import { useEffect, useState } from "react";
import { salesAdminApi as api } from "../../../api/sales";
import { downloadBulkExcel, printBulk } from "./salesExport";
import "./sales.css";

const KINDS = [
  { id: "driving", label: "🚗 운행일지" },
  { id: "receipt", label: "💳 카드 사용" },
];
const pad2 = (n) => String(n).padStart(2, "0");

// 📈 영업 정산 통계 – 여러 사람 엑셀 · 인쇄 한꺼번에
//   ① 운행일지 / 카드 사용 고르기 → ② 사람 체크 → ③ 📥 엑셀 (파일 하나, 사람마다 시트) / 🖨 인쇄 (사람마다 한 쪽)
//   내용은 영업 정산 화면의 엑셀 · 인쇄와 똑같음 (그 달 · 그 사람 기준)
//   total: { downloadExcel, printReport } – 전체 통계 엑셀 · 인쇄 (있으면 맨 위 줄에)
export default function BulkExportPanel({ summary, year, month, total }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState("driving");
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // 사람 목록이 바뀌면 (달 이동 등) 전원 선택으로
  const names = summary.map((u) => u.username).join(",");
  useEffect(() => {
    setPicked(summary.map((u) => u.username));
  }, [names]); // eslint-disable-line react-hooks/exhaustive-deps

  const allOn = summary.length > 0 && picked.length === summary.length;
  const toggle = (u) =>
    setPicked((p) => (p.includes(u) ? p.filter((x) => x !== u) : [...p, u]));

  // 고른 사람들 그 달 기록 불러오기 (이름 순서는 목록 순서 그대로)
  const loadPeople = () =>
    Promise.all(
      summary
        .filter((u) => picked.includes(u.username))
        .map(async (u) => {
          const base = { name: u.name, author: u.name || u.username };
          if (kind === "receipt") {
            const r = await api.getReceipts(u.username, year, month);
            return { ...base, receipts: r.data };
          }
          const [d, m] = await Promise.all([
            api.getDriving(u.username, year, month),
            api
              .getPrevMeter(u.username, `${year}-${pad2(month)}-01`)
              .catch(() => ({ data: {} })),
          ]);
          return {
            ...base,
            driving: d.data,
            startMeter: m.data?.prevMeter || 0,
          };
        }),
    );

  const run = async (how) => {
    setError("");
    if (picked.length === 0) return setError("받을 사람을 골라주세요.");
    // 인쇄 창은 누르자마자 열어야 팝업 차단에 안 걸림 → 불러온 뒤 내용 채움
    const win = how === "print" ? window.open("", "_blank") : null;
    if (win)
      win.document.write(
        "<p style='font-family:sans-serif'>불러오는 중...</p>",
      );
    setBusy(true);
    try {
      const people = await loadPeople();
      if (how === "excel") downloadBulkExcel({ kind, year, month, people });
      else printBulk({ kind, year, month, people }, win);
    } catch {
      if (win) win.close();
      setError("기록을 불러오지 못했습니다.");
    }
    setBusy(false);
  };

  return (
    <div className="sl-bulk-export">
      <button
        type="button"
        className="sl-bulk-export-head"
        onClick={() => setOpen((o) => !o)}
      >
        📥 엑셀 · 인쇄 받기{" "}
        <span className="sl-muted">{open ? "접기 ▲" : "펼치기 ▼"}</span>
      </button>
      {open && (
        <div className="sl-bulk-export-body">
          {total && (
            <div className="sl-bulk-step is-total">
              <span className="sl-bulk-label">전체 통계</span>
              <button
                type="button"
                className="sl-btn-outline"
                onClick={total.downloadExcel}
              >
                📥 전체 통계 엑셀
              </button>
              <button
                type="button"
                className="sl-btn-outline"
                onClick={total.printReport}
              >
                🖨 전체 통계 인쇄
              </button>
              <span className="sl-muted">
                {year}년 {month}월
              </span>
            </div>
          )}
          <p className="sl-bulk-sub">사람별 운행일지 · 카드 사용 한꺼번에</p>
          <div className="sl-bulk-step">
            <span className="sl-bulk-label">① 무엇을</span>
            {KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                className={`sl-bulk-chip${kind === k.id ? " is-on" : ""}`}
                onClick={() => setKind(k.id)}
              >
                {k.label}
              </button>
            ))}
            <span className="sl-muted">
              {year}년 {month}월
            </span>
          </div>
          <div className="sl-bulk-step">
            <span className="sl-bulk-label">
              ② 누구 <span className="sl-muted">({picked.length}명)</span>
            </span>
            <button
              type="button"
              className={`sl-bulk-chip${allOn ? " is-on" : ""}`}
              onClick={() =>
                setPicked(allOn ? [] : summary.map((u) => u.username))
              }
            >
              전체
            </button>
            {summary.map((u) => (
              <label key={u.username} className="sl-bulk-person">
                <input
                  type="checkbox"
                  checked={picked.includes(u.username)}
                  onChange={() => toggle(u.username)}
                />
                {u.name}
              </label>
            ))}
          </div>
          {error && <p className="sl-field-error">⚠ {error}</p>}
          <div className="sl-bulk-step">
            <span className="sl-bulk-label">③ 받기</span>
            <button
              type="button"
              className="sl-btn-primary"
              disabled={busy}
              onClick={() => run("excel")}
            >
              📥 엑셀
            </button>
            <button
              type="button"
              className="sl-btn-outline"
              disabled={busy}
              onClick={() => run("print")}
            >
              🖨 인쇄
            </button>
            {busy && <span className="sl-muted">불러오는 중...</span>}
            <span className="sl-muted sl-bulk-help">
              엑셀은 파일 하나에 사람마다 시트, 인쇄는 사람마다 한 쪽
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
