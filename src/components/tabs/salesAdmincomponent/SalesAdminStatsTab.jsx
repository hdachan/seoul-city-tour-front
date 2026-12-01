import { useEffect, useState } from "react";
import TotalStats from "./TotalStats";
import SalesDrivingStats from "./SalesDrivingStats";
import BulkExportPanel from "./BulkExportPanel";
import ReceiptTable from "./ReceiptTable";
import ExportMenu from "./ExportMenu";
import { downloadReceiptExcel, printReceipt } from "./salesExport";
import { fmtWon, isPersonal } from "./salesShared";
import { salesAdminApi as api } from "../../../api/sales";
import { useDateRollover } from "../../../utils/useToday";
import "./sales.css";

// 📊 영업 정산 통계 탭: 전체 통계 → 이름을 누르면 그 사람 통계 (조회만)
export default function SalesAdminStatsTab() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [summary, setSummary] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [error, setError] = useState("");
  const [view, setView] = useState("driving"); // 사람 화면: 🚗 운행 통계 / 💳 카드 사용

  const loadSummary = () => {
    setError("");
    api
      .getSummary(year, month)
      .then((r) => setSummary(r.data))
      .catch(() => setError("데이터를 불러오지 못했습니다."));
  };

  useEffect(() => {
    loadSummary();
  }, [year, month]);

  // 자정이 지나면 다시 불러옴 (월이 넘어가면 새 달로 이동)
  useDateRollover((prev, next) => {
    const [py, pm] = prev.split("-").map(Number);
    const [ny, nm] = next.split("-").map(Number);
    if (year === py && month === pm && (ny !== py || nm !== pm)) {
      setYear(ny);
      setMonth(nm);
    } else {
      loadSummary();
    }
  });

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);

  return (
    <div className="sac-wrapper">
      {error && (
        <div className="sl-alert sl-alert-error" onClick={() => setError("")}>
          ⚠ {error}
        </div>
      )}

      {selectedUser ? (
        <>
          <div className="sac-filter-bar">
            <button
              className="sl-btn-back"
              onClick={() => setSelectedUser(null)}
            >
              ← 전체 통계
            </button>
            <select
              className="sl-select is-compact"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}년
                </option>
              ))}
            </select>
            <select
              className="sl-select is-compact"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  {m}월
                </option>
              ))}
            </select>
            <span className="sl-filter-name">{selectedUser.name}</span>
          </div>
          <div className="sl-tab-bar sl-tab-bar-flush">
            {[
              { id: "driving", label: "🚗 운행 통계" },
              { id: "receipt", label: "💳 카드 사용" },
            ].map((t) => (
              <button
                key={t.id}
                className={`sl-tab ${view === t.id ? "active" : ""}`}
                onClick={() => setView(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          {view === "receipt" ? (
            <StatsReceipts user={selectedUser} year={year} month={month} />
          ) : (
          <div className="sl-tab-panel">
            <SalesDrivingStats
              holidays={
                summary.find((u) => u.username === selectedUser.username)
                  ?.holidays || []
              }
              username={selectedUser.username}
              name={selectedUser.name}
              year={year}
              month={month}
            />
          </div>
          )}
        </>
      ) : (
        <>
          <TotalStats
            summary={summary}
            year={year}
            month={month}
            years={years}
            months={months}
            onYearChange={setYear}
            onMonthChange={setMonth}
            onUserClick={setSelectedUser}
            renderTop={(total) => (
              <BulkExportPanel
                summary={summary}
                year={year}
                month={month}
                total={total}
              />
            )}
          />
        </>
      )}
    </div>
  );
}

// 💳 카드 사용 (조회만) – 그 달 그 사람 법인카드 · 개인사용 내역 + 엑셀 · 인쇄
function StatsReceipts({ user, year, month }) {
  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    api
      .getReceipts(user.username, year, month)
      .then((r) => alive && setReceipts(r.data || []))
      .catch(() => alive && setError("카드 사용 내역을 불러오지 못했습니다."))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [user.username, year, month]);

  const personal = receipts.filter(isPersonal);
  const company = receipts.filter((r) => !isPersonal(r));
  const sum = (list) => list.reduce((s, r) => s + (r.totalAmount || 0), 0);
  const exportArgs = {
    year,
    month,
    author: user.name || user.username,
    receipts,
  };

  if (loading) return <p className="sl-muted">불러오는 중...</p>;
  if (error) return <p className="sl-field-error">⚠ {error}</p>;
  return (
    <div>
      <div className="sl-stats-receipt-head">
        <strong>
          {user.name}님 · {year}년 {month}월 카드 사용
        </strong>
        <span className="sl-text-blue">
          법인 {company.length}건 · {fmtWon(sum(company))}
        </span>
        <span className="sl-text-pink">
          개인 {personal.length}건 · {fmtWon(sum(personal))}
        </span>
        <span className="sl-spacer" />
        {receipts.length > 0 && (
          <ExportMenu
            onExcel={() => downloadReceiptExcel(exportArgs)}
            onPrint={() => printReceipt(exportArgs)}
          />
        )}
      </div>
      <ReceiptTable receipts={receipts} />
    </div>
  );
}
