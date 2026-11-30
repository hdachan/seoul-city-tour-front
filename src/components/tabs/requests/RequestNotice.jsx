import { useEffect, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { requestsApi as api } from "../../../api/requests";
import { fmtDateTime, isNotice } from "./requestShared";
import "./requests.css";

const REFRESH_MS = 5 * 60 * 1000;

// 받은 📢 공지 · ✉️ 요청 (영업·가이드) – 머리글 오른쪽
//   - 안 읽은 게 있으면 팝업 → "확인"을 눌러야 닫힘 (읽음 표시)
//   - 📢 공지: 머리글 "📢 공지" 버튼(공지함)에 계속 남음, 받는 사람은 못 지움
//             빨간 숫자 = 아직 안 읽은 공지 수 (다 읽으면 숫자만 없어지고 버튼은 남음)
//   - ✉️ 요청: 고치고 나서 "수정 완료"를 누르면 사라짐 (빨간 숫자 = 완료 안 한 요청 수)
//   - 접속할 때 · 창으로 돌아올 때 · 5분마다 새로 받아옴
export default function RequestNotice() {
  const [mine, setMine] = useState([]);
  const [panel, setPanel] = useState(null); // "notice" | "request" | null
  const [busy, setBusy] = useState(false);
  // 공지함을 열 때 안 읽었던 공지 (열려 있는 동안은 ● 표시 유지)
  const [freshIds, setFreshIds] = useState([]);

  const load = useCallback(() => {
    api
      .getMine()
      .then((r) => setMine(r.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, REFRESH_MS);
    const onFocus = () => document.visibilityState === "visible" && load();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [load]);

  const notices = mine.filter(isNotice);
  const requests = mine.filter((r) => !isNotice(r) && r.status !== "DONE");
  const unread = mine.filter((r) => r.status === "SENT");
  const unreadNotices = notices.filter((r) => r.status === "SENT");
  const unreadRequests = requests.filter((r) => r.status === "SENT");

  const markAllRead = async (rows) => {
    if (rows.length === 0) return;
    setBusy(true);
    try {
      await Promise.all(rows.map((r) => api.markRead(r.id)));
    } catch {}
    setBusy(false);
    load();
  };

  const markDone = async (r) => {
    if (!window.confirm("수정을 마쳤나요? 관리자에게 완료로 표시됩니다."))
      return;
    setBusy(true);
    try {
      await api.markDone(r.id);
    } catch {}
    setBusy(false);
    load();
  };

  // 공지함을 열면 안 읽은 공지는 읽음으로
  const openNotices = () => {
    setFreshIds(unreadNotices.map((r) => r.id));
    setPanel("notice");
    markAllRead(unreadNotices);
  };

  const Item = ({ r, showDone }) => {
    const isNew = r.status === "SENT" || freshIds.includes(r.id);
    return (
      <div
        className={`rq-notice-item${isNotice(r) ? " is-notice" : ""}${isNew ? " is-unread" : ""}`}
      >
        {isNotice(r) && r.title && (
          <div className="rq-notice-title">
            {isNew && <span className="rq-dot">●</span>}
            {r.title}
          </div>
        )}
        <div className="rq-notice-meta">
          <span>
            {isNotice(r) ? "📢 공지" : "✉️ 요청"} · {r.fromName}
          </span>
          <span className="rq-muted">{fmtDateTime(r.createdAt)}</span>
        </div>
        <div className="rq-item-content">{r.content}</div>
        {showDone && !isNotice(r) && (
          <div className="rq-actions">
            <button
              className="rq-btn-done"
              onClick={() => markDone(r)}
              disabled={busy}
            >
              ✓ 수정 완료
            </button>
          </div>
        )}
      </div>
    );
  };

  const popupTitle =
    unreadNotices.length && unreadRequests.length
      ? `📢 공지 ${unreadNotices.length} · ✉️ 요청 ${unreadRequests.length}이 왔어요`
      : unreadNotices.length
        ? `📢 공지사항이 왔어요 (${unreadNotices.length})`
        : `✉️ 요청사항이 왔어요 (${unreadRequests.length})`;

  return (
    <>
      {/* 머리글 버튼: 공지함 (공지가 하나라도 있으면 항상) · 남은 요청 */}
      {notices.length > 0 && (
        <button className="rq-header-btn is-notice" onClick={openNotices}>
          📢 공지
          {unreadNotices.length > 0 && (
            <span className="rq-header-count">{unreadNotices.length}</span>
          )}
        </button>
      )}
      {requests.length > 0 && (
        <button className="rq-header-btn" onClick={() => setPanel("request")}>
          ✉️ 요청 <span className="rq-header-count">{requests.length}</span>
        </button>
      )}

      {/* 안 읽은 공지 · 요청 팝업 (확인해야 닫힘)
          머리글 안에 그리면 머리글 층(z-index)에 갇혀 다른 입력창 뒤로 가려지므로 body 에 그림 */}
      {unread.length > 0 &&
        panel === null &&
        createPortal(
          <div className="rq-modal-bg">
            <div className="rq-modal">
              <div className="rq-modal-title">{popupTitle}</div>
              <div className="rq-notice-list">
                {unread.map((r) => (
                  <Item key={r.id} r={r} />
                ))}
              </div>
              <p className="rq-muted rq-notice-help">
                {unreadNotices.length > 0 && (
                  <>
                    공지는 위쪽 <strong>📢 공지</strong> 버튼에서 언제든 다시 볼
                    수 있어요.{" "}
                  </>
                )}
                {unreadRequests.length > 0 && (
                  <>
                    요청은 고치고 나면 위쪽 <strong>✉️ 요청</strong> 버튼에서
                    "수정 완료"를 눌러주세요.
                  </>
                )}
              </p>
              <div className="rq-actions">
                <button
                  className="rq-btn-primary is-wide"
                  onClick={() => markAllRead(unread)}
                  disabled={busy}
                >
                  확인
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* 📢 공지함 / ✉️ 받은 요청 (닫을 수 있음) */}
      {panel &&
        createPortal(
          <div className="rq-modal-bg" onClick={() => setPanel(null)}>
            <div className="rq-modal" onClick={(e) => e.stopPropagation()}>
              <div className="rq-modal-head">
                <div className="rq-modal-title">
                  {panel === "notice"
                    ? `📢 공지함 (${notices.length})`
                    : `✉️ 받은 요청 (${requests.length})`}
                </div>
                <button
                  className="rq-modal-close"
                  onClick={() => setPanel(null)}
                >
                  ✕
                </button>
              </div>
              {panel === "notice" ? (
                <div className="rq-notice-list">
                  {notices.map((r) => (
                    <Item key={r.id} r={r} />
                  ))}
                </div>
              ) : requests.length === 0 ? (
                <div className="rq-empty">남은 요청이 없습니다. 👍</div>
              ) : (
                <div className="rq-notice-list">
                  {requests.map((r) => (
                    <Item key={r.id} r={r} showDone />
                  ))}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
