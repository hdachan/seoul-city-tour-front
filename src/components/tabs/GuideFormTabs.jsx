import { useState } from "react";
import GuideFormContent from "./GuideFormContent";
import GuideStatsContent from "./GuideStatsContent";
import "./GuideFormContent.css";

// 📝 가이드 정산 메뉴: [📝 정산 입력] [📊 내 통계] (내 통계는 항상 붙어 있음)
//   api / viewAs / initialDate : 👤 가이드 정산관리에서 그 가이드 화면 그대로 볼 때 (없으면 본인)
export default function GuideFormTabs({ api, viewAs, initialDate }) {
  const [tab, setTab] = useState("form");
  const form = <GuideFormContent api={api} viewAs={viewAs} initialDate={initialDate} />;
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
      {tab === "form" ? form : <GuideStatsContent api={api} viewAs={viewAs} />}
    </div>
  );
}
