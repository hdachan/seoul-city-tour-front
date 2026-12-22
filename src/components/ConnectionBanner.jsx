import { useSyncExternalStore } from "react";
import { getConnection, subscribeConnection, reloadPage } from "../utils/connection";
import "./ConnectionBanner.css";

// 🔌 화면 위 띠 – 인터넷 끊김 / 서버 업데이트 중 / 다시 연결됨 (utils/connection.js)
//   화면을 막지 않아서 쓰던 입력은 그대로 이어서 쓸 수 있음
const TEXT = {
  offline: { tone: "warn", icon: "📶", title: "인터넷 연결이 끊겼어요.", sub: "와이파이 · 데이터를 확인해 주세요. 연결되면 자동으로 다시 이어져요." },
  down: { tone: "warn", icon: "🔧", title: "서버 업데이트 중이거나 잠시 연결이 안 돼요.", sub: "자동으로 다시 연결하고 있어요… 쓰던 내용은 그대로 두세요.", spin: true },
  long: { tone: "error", icon: "⚠", title: "서버 연결이 오래 안 되고 있어요.", sub: "잠시 뒤 새로고침 해 주세요. (계속 다시 연결해 보는 중)", reload: true },
  back: { tone: "ok", icon: "✅", title: "다시 연결됐어요.", sub: "저장이 안 된 게 있으면 한 번 더 저장해 주세요." },
  updated: { tone: "ok", icon: "✅", title: "서버 업데이트가 끝났어요.", sub: "새로고침하면 새 버전으로 바뀌어요. 쓰던 내용이 있으면 먼저 저장해 주세요.", reload: true },
};

export default function ConnectionBanner() {
  const { status } = useSyncExternalStore(subscribeConnection, getConnection);
  const t = TEXT[status];
  if (!t) return null;
  return (
    <div className={`cb cb-${t.tone}`} role={t.tone === "ok" ? "status" : "alert"} data-status={status}>
      <span className="cb-icon" aria-hidden="true">
        {t.spin ? <span className="cb-spin" /> : t.icon}
      </span>
      <span className="cb-text">
        <b>{t.title}</b>
        <span className="cb-sub">{t.sub}</span>
      </span>
      {t.reload && (
        <button type="button" className="cb-btn" onClick={reloadPage}>
          새로고침
        </button>
      )}
    </div>
  );
}
