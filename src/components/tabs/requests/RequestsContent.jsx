import { useEffect, useState, useCallback } from "react";
import { requestsApi as api } from "../../../api/requests";
import { STATUS, fmtDateTime, isNotice, roleGroup } from "./requestShared";
import "./requests.css";

const TYPES = [
  { id: "NOTICE", label: "📢 공지" },
  { id: "REQUEST", label: "✉️ 요청" },
];
const ROLES = ["전체", "영업", "가이드"];
const STATUS_FILTERS = [
  { id: "ALL", label: "전체" },
  { id: "SENT", label: "안 읽음" },
  { id: "READ", label: "확인" },
  { id: "DONE", label: "완료" },
];
const GROUP_ORDER = ["영업", "가이드", "기타"];

// 같이 보낸 공지 줄들을 1건으로 묶음 (예전 기록은 batchId 가 없어서 줄마다 1건)
const groupNotices = (rows) => {
  const map = new Map();
  rows.forEach((r) => {
    const key = r.batchId || `id-${r.id}`;
    if (!map.has(key)) map.set(key, { key, batchId: r.batchId, first: r, rows: [] });
    map.get(key).rows.push(r);
  });
  return [...map.values()];
};

// "영업 6 · 가이드 8" (받는 사람 역할별 수)
const roleSummary = (rows) =>
  GROUP_ORDER.map((g) => [g, rows.filter((r) => roleGroup(r.toRole) === g).length])
    .filter(([, n]) => n > 0)
    .map(([g, n]) => `${g} ${n}`)
    .join(" · ");

// 📢 공지 · ✉️ 요청 (관리자) – 영업·가이드에게 보내고, 읽음 · 완료 상태를 봄
export default function RequestsContent() {
  const [targets, setTargets] = useState([]);
  const [list, setList] = useState([]);
  const [selected, setSelected] = useState([]);
  const [sendType, setSendType] = useState("NOTICE");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [viewType, setViewType] = useState("NOTICE");
  const [role, setRole] = useState("전체");
  const [status, setStatus] = useState("ALL");
  const [openKey, setOpenKey] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [sending, setSending] = useState(false);

  const loadList = useCallback(() => {
    api
      .getAll()
      .then((r) => setList(r.data))
      .catch(() => setError("목록을 불러오지 못했습니다."));
  }, []);

  useEffect(() => {
    api
      .getTargets()
      .then((r) => setTargets(r.data))
      .catch(() => setError("받는 사람 목록을 불러오지 못했습니다."));
    loadList();
  }, [loadList]);

  useEffect(() => {
    if (!success) return;
    const t = setTimeout(() => setSuccess(""), 2500);
    return () => clearTimeout(t);
  }, [success]);

  const toggle = (username) =>
    setSelected((s) => (s.includes(username) ? s.filter((u) => u !== username) : [...s, username]));

  // [전체] [영업 전체] [가이드 전체] – 다 골라져 있으면 다시 누를 때 빼기
  const pickGroup = (people) => {
    const names = people.map((p) => p.username);
    const allOn = names.length > 0 && names.every((u) => selected.includes(u));
    setSelected((s) => (allOn ? s.filter((u) => !names.includes(u)) : [...new Set([...s, ...names])]));
  };
  const isGroupOn = (people) => people.length > 0 && people.every((p) => selected.includes(p.username));

  // 역할별로 묶어서 보여줌 (영업 → 가이드 → 그 외)
  const groups = Object.entries(
    targets.reduce((g, t) => {
      const key = roleGroup(t.role);
      (g[key] = g[key] || []).push(t);
      return g;
    }, {}),
  ).sort(([a], [b]) => GROUP_ORDER.indexOf(a) - GROUP_ORDER.indexOf(b));
  const peopleOf = (g) => groups.find(([k]) => k === g)?.[1] || [];

  const handleSend = async (e) => {
    e.preventDefault();
    setError("");
    if (selected.length === 0) return setError("받는 사람을 선택해주세요.");
    if (sendType === "NOTICE" && !title.trim()) return setError("제목을 입력해주세요.");
    if (!content.trim()) return setError("내용을 입력해주세요.");
    setSending(true);
    try {
      const r = await api.send(selected, content.trim(), {
        type: sendType,
        title: sendType === "NOTICE" ? title.trim() : "",
      });
      setSuccess(r.data.message || "보냈습니다.");
      setTitle("");
      setContent("");
      setSelected([]);
      setViewType(sendType);
      loadList();
    } catch (err) {
      setError(err.response?.data?.error || "보내기 실패");
    }
    setSending(false);
  };

  const handleDelete = async (r) => {
    if (!window.confirm(`${r.toName}에게 보낸 요청을 삭제할까요?\n받는 사람 화면에서도 사라집니다.`)) return;
    try {
      await api.remove(r.id);
      loadList();
    } catch (err) {
      setError(err.response?.data?.error || "삭제 실패");
    }
  };

  const handleDeleteNotice = async (n) => {
    const t = n.first.title || "이 공지";
    if (!window.confirm(`"${t}" 공지를 삭제할까요?\n받은 ${n.rows.length}명의 공지함에서 모두 사라집니다.`)) return;
    try {
      if (n.batchId) await api.removeBatch(n.batchId);
      else await Promise.all(n.rows.map((r) => api.remove(r.id)));
      loadList();
    } catch (err) {
      setError(err.response?.data?.error || "삭제 실패");
    }
  };

  // ── 목록 거르기 ──
  const byRole = (r) => role === "전체" || roleGroup(r.toRole) === role;
  const notices = groupNotices(list.filter(isNotice)).filter((n) => n.rows.some(byRole));
  const requests = list.filter((r) => !isNotice(r) && byRole(r));
  const statusCounts = requests.reduce((c, r) => ({ ...c, [r.status]: (c[r.status] || 0) + 1 }), {});
  const shownRequests = status === "ALL" ? requests : requests.filter((r) => r.status === status);
  const typeCount = {
    NOTICE: groupNotices(list.filter(isNotice)).length,
    REQUEST: list.filter((r) => !isNotice(r)).length,
  };

  return (
    <div className="rq-page">
      {/* 보내기 */}
      <form className="rq-card" onSubmit={handleSend}>
        <div className="rq-card-title">보내기</div>
        <div className="rq-type-row">
          {TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`rq-type${sendType === t.id ? " is-on" : ""}`}
              onClick={() => setSendType(t.id)}
            >
              {t.label}
            </button>
          ))}
          <span className="rq-muted">
            {sendType === "NOTICE"
              ? "읽으면 끝 · 받는 사람 공지함에 계속 남아요"
              : "받는 사람이 고친 뒤 \"수정 완료\"를 눌러요"}
          </span>
        </div>

        <div className="rq-label">
          받는 사람 <span className="rq-muted">({selected.length}명 선택)</span>
        </div>
        {targets.length === 0 && <div className="rq-muted">받을 수 있는 사람이 없습니다.</div>}
        {targets.length > 0 && (
          <div className="rq-quick">
            <button
              type="button"
              className={`rq-chip is-quick${isGroupOn(targets) ? " is-on" : ""}`}
              onClick={() => pickGroup(targets)}
            >
              전체
            </button>
            {["영업", "가이드"]
              .filter((g) => peopleOf(g).length > 0)
              .map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`rq-chip is-quick${isGroupOn(peopleOf(g)) ? " is-on" : ""}`}
                  onClick={() => pickGroup(peopleOf(g))}
                >
                  {g} 전체
                </button>
              ))}
          </div>
        )}
        {groups.map(([group, people]) => (
          <div key={group} className="rq-group">
            <span className="rq-group-name">{group}</span>
            <div className="rq-chips">
              {people.map((p) => (
                <button
                  key={p.username}
                  type="button"
                  className={`rq-chip${selected.includes(p.username) ? " is-on" : ""}`}
                  onClick={() => toggle(p.username)}
                >
                  {selected.includes(p.username) ? "✓ " : ""}
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        ))}

        {sendType === "NOTICE" && (
          <>
            <div className="rq-label">제목</div>
            <input
              className="rq-input"
              maxLength={100}
              placeholder="예) 영업 정산 업데이트 안내 (11.25)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </>
        )}
        <div className="rq-label">내용</div>
        <textarea
          className="rq-textarea"
          rows={sendType === "NOTICE" ? 6 : 3}
          maxLength={1000}
          placeholder={
            sendType === "NOTICE"
              ? "공지 내용을 적어주세요."
              : "예) 10/27 오후 미터기가 오전보다 작아요. 수정해주세요."
          }
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
        {error && <p className="rq-error">⚠ {error}</p>}
        {success && <p className="rq-success">✓ {success}</p>}
        <div className="rq-actions">
          <button type="submit" className="rq-btn-primary" disabled={sending}>
            {sending ? "보내는 중..." : sendType === "NOTICE" ? "공지 보내기" : "요청 보내기"}
          </button>
        </div>
      </form>

      {/* 보낸 목록 거르기: 공지 / 요청 · 영업 / 가이드 */}
      <div className="rq-filter-bar">
        {TYPES.map((t) => (
          <button
            key={t.id}
            className={`rq-filter${viewType === t.id ? " is-active" : ""}`}
            onClick={() => setViewType(t.id)}
          >
            {t.label}
            <span className="rq-filter-count">{typeCount[t.id]}</span>
          </button>
        ))}
        <span className="rq-filter-gap" />
        {ROLES.map((g) => (
          <button
            key={g}
            className={`rq-filter is-role${role === g ? " is-active" : ""}`}
            onClick={() => setRole(g)}
          >
            {g}
          </button>
        ))}
      </div>

      {viewType === "NOTICE" ? (
        notices.length === 0 ? (
          <div className="rq-empty">보낸 공지가 없습니다.</div>
        ) : (
          <div className="rq-list">
            {notices.map((n) => {
              const read = n.rows.filter((r) => r.status !== "SENT");
              const unread = n.rows.filter((r) => r.status === "SENT");
              const open = openKey === n.key;
              return (
                <div key={n.key} className="rq-item is-notice">
                  <div className="rq-item-head">
                    <span className="rq-badge is-notice">공지</span>
                    <strong className="rq-item-to">{n.first.title || "(제목 없음)"}</strong>
                    <span className="rq-muted rq-item-time">{fmtDateTime(n.first.createdAt)} 보냄</span>
                    <button className="rq-btn-delete" onClick={() => handleDeleteNotice(n)} title="삭제">
                      삭제
                    </button>
                  </div>
                  <div className="rq-item-content">{n.first.content}</div>
                  <button type="button" className="rq-read-toggle" onClick={() => setOpenKey(open ? null : n.key)}>
                    {roleSummary(n.rows)} · {n.rows.length}명 중 <b>{read.length}명 읽음</b> {open ? "▲" : "▼"}
                  </button>
                  {open && (
                    <div className="rq-read-who">
                      <div>
                        <span className="rq-badge is-sent">안 읽음 {unread.length}</span>{" "}
                        {unread.map((r) => r.toName).join(", ") || "없음"}
                      </div>
                      <div>
                        <span className="rq-badge is-read">읽음 {read.length}</span>{" "}
                        {read.map((r) => r.toName).join(", ") || "없음"}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : (
        <>
          <div className="rq-filter-bar is-sub">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.id}
                className={`rq-filter${status === f.id ? " is-active" : ""}`}
                onClick={() => setStatus(f.id)}
              >
                {f.label}
                <span className="rq-filter-count">
                  {f.id === "ALL" ? requests.length : statusCounts[f.id] || 0}
                </span>
              </button>
            ))}
          </div>
          {shownRequests.length === 0 ? (
            <div className="rq-empty">보낸 요청이 없습니다.</div>
          ) : (
            <div className="rq-list">
              {shownRequests.map((r) => (
                <div key={r.id} className="rq-item">
                  <div className="rq-item-head">
                    <span className={`rq-badge ${STATUS[r.status]?.className || ""}`}>
                      {STATUS[r.status]?.label || r.status}
                    </span>
                    <strong className="rq-item-to">{r.toName}</strong>
                    <span className="rq-muted rq-item-time">{fmtDateTime(r.createdAt)} 보냄</span>
                    <button className="rq-btn-delete" onClick={() => handleDelete(r)} title="삭제">
                      삭제
                    </button>
                  </div>
                  <div className="rq-item-content">{r.content}</div>
                  {(r.readAt || r.doneAt) && (
                    <div className="rq-item-steps">
                      {r.readAt && <span>확인 {fmtDateTime(r.readAt)}</span>}
                      {r.doneAt && <span className="rq-text-green">완료 {fmtDateTime(r.doneAt)}</span>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
