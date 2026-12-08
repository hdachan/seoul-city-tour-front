// 📊 가이드 정산 통계 (관리자, 조회만) – 예전 📊 정산 통계 + 🔎 상세 통계를 한 메뉴로
//  👥 가이드별   : 가이드 카드 → 📋 장부 / 📅 달력 → 그날 상세 (GuideDetailStatsTab)
//  🧾 일비 · 3.3% : 가이드별 일비 · 3.3% 신고액 · 실수령 · 투어비용 (GuideAdminStatsTab part="fee")
//  🎟 옵션별     : 그 달 옵션 합계 (GuideAdminStatsTab part="option")
//  년 · 월은 세 탭이 같이 씀
import { useState } from "react";
import GuideDetailStatsTab from "./GuideDetailStatsTab";
import GuideAdminStatsTab from "./GuideAdminStatsTab";

const PARTS = [
  ["guides", "👥 가이드별"],
  ["fee", "🧾 일비 · 3.3%"],
  ["option", "🎟 옵션별"],
];

const selectStyle = {
  padding: "6px 10px",
  border: "1px solid #e0e0e0",
  borderRadius: "8px",
  fontSize: "13px",
  background: "#fff",
};

export default function GuideStatsHub() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [part, setPart] = useState("guides");
  const years = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
        <div className="gds-modes" role="tablist" aria-label="가이드 정산 통계" style={{ margin: 0, flexWrap: "wrap" }}>
          {PARTS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={part === k}
              className={`gds-view ${part === k ? "on" : ""}`}
              onClick={() => setPart(k)}
            >
              {label}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: "8px", marginLeft: "auto" }}>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="년" style={selectStyle}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}년
              </option>
            ))}
          </select>
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} aria-label="월" style={selectStyle}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {m}월
              </option>
            ))}
          </select>
        </div>
      </div>

      {part === "guides" && <GuideDetailStatsTab year={year} month={month} />}
      {part !== "guides" && <GuideAdminStatsTab year={year} month={month} part={part} />}
    </div>
  );
}
