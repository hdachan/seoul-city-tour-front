import { useState } from "react";
import GuideFormContent from "./GuideFormContent";
import GuideStatsContent from "./GuideStatsContent";
import "./GuideFormContent.css";

// 📝 가이드 정산 메뉴: [📝 정산 입력] [📊 내 통계] (내 통계 권한이 있을 때만 두 번째 탭)
export default function GuideFormTabs({ showStats = true }) {
  const [tab, setTab] = useState("form");
  if (!showStats) return <GuideFormContent />;
  return (
    <div className="gf-tabs-wrap">
      <div className="gf-subtabs" role="tablist">
        {[
          ["form", "📝 정산 입력"],
          ["stats", "📊 내 통계"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`gf-subtab${tab === id ? " is-on" : ""}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "form" ? <GuideFormContent /> : <GuideStatsContent />}
    </div>
  );
}
