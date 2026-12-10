import { useEffect, useState } from "react";
import {
  fetchAdminUsers,
  createUser,
  deleteUser,
  updateUser,
  fetchRoles,
  resignUser,
} from "../../api/auth";
import { getRoleFromToken } from "../../utils/tokenUtils";

const ROLE_COLORS = {
  ROLE_ADMIN: { label: "관리자", color: "#7c3aed", bg: "#ede9fe" },
  ROLE_DEV: { label: "개발자", color: "#92400e", bg: "#fef3c7" },
  ROLE_SALES: { label: "영업", color: "#059669", bg: "#d1fae5" },
  ROLE_GUIDE: { label: "가이드", color: "#1557b0", bg: "#dbeafe" },
};

const getRoleMeta = (roleKey, allRoles) => {
  if (ROLE_COLORS[roleKey]) return ROLE_COLORS[roleKey];
  const found = allRoles.find((r) => r.roleKey === roleKey);
  if (found)
    return { label: found.displayName, color: "#6b7280", bg: "#f3f4f6" };
  return { label: roleKey.replace("ROLE_", ""), color: "#aaa", bg: "#f0f0f0" };
};

// 역할 고를 때 아래에 보이는 한 줄 설명 (헷갈리지 않게)
const ROLE_DESC = {
  ROLE_GUIDE: "가이드 정산만 입력해요",
  ROLE_SALES: "영업 정산 · 휴무만 입력해요",
  ROLE_ADMIN: "모든 정산 화면을 보고 고쳐요",
  ROLE_DEV: "모든 화면 + 권한 설정까지",
};
const todayStr = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const dotDate = (s) => (s ? s.replaceAll("-", ". ") : "");

// 역할 고르기 – 드롭다운 대신 버튼 (이름 + 한 줄 설명)
function RolePicker({ roles, value, onChange, disabled, allRoles }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "6px" }}>
      {roles.map((r) => {
        const meta = getRoleMeta(r.roleKey, allRoles);
        const on = value === r.roleKey;
        return (
          <button
            key={r.roleKey}
            type="button"
            disabled={disabled}
            aria-pressed={on}
            onClick={() => onChange(r.roleKey)}
            style={{
              textAlign: "left",
              padding: "9px 11px",
              borderRadius: "6px",
              border: on ? `2px solid ${meta.color}` : "1px solid #d1d5db",
              background: on ? meta.bg : "#fff",
              cursor: disabled ? "not-allowed" : "pointer",
              opacity: disabled && !on ? 0.5 : 1,
              margin: on ? 0 : "1px",
            }}
          >
            <div style={{ fontSize: "14px", fontWeight: 700, color: on ? meta.color : "#111827" }}>
              {on ? "✓ " : ""}
              {r.displayName}
            </div>
            <div style={{ fontSize: "11px", color: "#6b7280", marginTop: "2px" }}>
              {ROLE_DESC[r.roleKey] || "권한 설정에서 정한 메뉴만"}
            </div>
          </button>
        );
      })}
    </div>
  );
}

// ADMIN, DEV 만 실제 데이터 접근 가능
const ALLOWED_ROLES = ["ROLE_ADMIN", "ROLE_DEV"];
// 관리자 · 개발자 계정은 개발자만 보고 만들고 고침 (예: 사장님 관리자 계정)
const PRIVILEGED = ["ROLE_ADMIN", "ROLE_DEV"];
const hasAdminTab = () => {
  try {
    return (JSON.parse(sessionStorage.getItem("allowedTabs")) || []).includes("admin");
  } catch {
    return false;
  }
};
// 화면 순서: 관리자 → 개발자 → 나머지
const roleOrder = (roleKey) => {
  const i = PRIVILEGED.indexOf(roleKey);
  return i === -1 ? PRIVILEGED.length : i;
};

export default function AdminContent() {
  const currentRole = getRoleFromToken();
  // 관리자 · 개발자 + 권한 설정에서 👥 계정 관리가 켜진 역할
  const isAllowed = ALLOWED_ROLES.includes(currentRole) || hasAdminTab();
  const isDev = currentRole === "ROLE_DEV";

  const [users, setUsers] = useState([]);
  const [allRoles, setAllRoles] = useState([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [addForm, setAddForm] = useState({
    username: "",
    password: "",
    role: "ROLE_SALES",
    name: "",
  });
  const [confirm, setConfirm] = useState(null); // { kind: "add" | "edit", ... } 역할 확인 팝업
  const [resignTarget, setResignTarget] = useState(null);
  const [resignDate, setResignDate] = useState("");
  const [showResigned, setShowResigned] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    role: "",
    newPassword: "",
  });

  const load = async () => {
    if (!isAllowed) return;
    try {
      const [u, r] = await Promise.all([fetchAdminUsers(), fetchRoles()]);
      setUsers(u.data);
      setAllRoles(r.data);
    } catch {
      setError("불러오기 실패");
    }
  };

  useEffect(() => {
    load();
  }, []);

  // 접근 권한 없는 경우 안내 화면
  if (!isAllowed) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          height: "400px",
          gap: "16px",
        }}
      >
        <div style={{ fontSize: "48px" }}>🔒</div>
        <div style={{ fontSize: "16px", fontWeight: 700, color: "#1a1a2e" }}>
          접근 권한이 없습니다
        </div>
        <div
          style={{
            fontSize: "13px",
            color: "#888",
            textAlign: "center",
            lineHeight: "1.6",
          }}
        >
          계정 관리는 <strong>관리자(ADMIN)</strong>와{" "}
          <strong>개발자(DEV)</strong>만 접근할 수 있습니다.
          <br />
          해당 기능이 필요하시면 관리자에게 문의해주세요.
        </div>
      </div>
    );
  }

  const handleAdd = async (e) => {
    e.preventDefault();
    setError("");
    if (!addForm.username || !addForm.password) {
      setError("아이디와 비밀번호를 입력해주세요.");
      return;
    }
    // 역할을 잘못 고르는 일이 있어서 한 번 더 확인
    setConfirm({ kind: "add" });
  };

  const doAdd = async () => {
    setConfirm(null);
    try {
      await createUser(
        addForm.username,
        addForm.password,
        addForm.role,
        addForm.name,
      );
      setSuccess("계정이 생성되었습니다.");
      setShowAdd(false);
      setAddForm({ username: "", password: "", role: "ROLE_SALES", name: "" });
      load();
    } catch (err) {
      setError(err.response?.data?.error || "생성 실패");
    }
  };

  const openEdit = (user) => {
    setEditTarget(user);
    setEditForm({ name: user.name || "", role: user.role, newPassword: "" });
    setError("");
    setShowEdit(true);
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    setError("");
    // 역할을 바꿀 때만 한 번 더 확인
    if (editForm.role !== editTarget.role) {
      setConfirm({ kind: "edit" });
      return;
    }
    doEdit();
  };

  const doEdit = async () => {
    setConfirm(null);
    try {
      await updateUser(editTarget.id, editForm);
      setSuccess("수정되었습니다.");
      setShowEdit(false);
      load();
    } catch (err) {
      setError(err.response?.data?.error || "수정 실패");
    }
  };

  const handleDelete = async (user) => {
    const warn = PRIVILEGED.includes(user.role)
      ? `\n${getRoleMeta(user.role, allRoles).label} 계정입니다. 이 계정으로는 더 이상 로그인할 수 없습니다.`
      : "";
    if (!window.confirm(`'${user.name || user.username}' 계정을 삭제할까요?${warn}`))
      return;
    try {
      await deleteUser(user.id);
      setSuccess("삭제되었습니다.");
      load();
    } catch (err) {
      setError(err.response?.data?.error || "삭제 실패");
    }
  };

  const openResign = (user) => {
    setError("");
    setResignTarget(user);
    setResignDate(todayStr());
  };

  const doResign = async () => {
    if (!resignDate) return setError("퇴사일을 골라주세요.");
    try {
      await resignUser(resignTarget.id, resignDate);
      setSuccess(`${resignTarget.name || resignTarget.username} 님을 퇴사 처리했습니다.`);
      setResignTarget(null);
      load();
    } catch (err) {
      setError(err.response?.data?.error || "퇴사 처리 실패");
    }
  };

  const handleRehire = async (user) => {
    if (!window.confirm(`${user.name || user.username} 님을 복귀시킬까요?\n다시 로그인할 수 있고, 정산 목록에도 다시 나와요.`)) return;
    try {
      await resignUser(user.id, null);
      setSuccess(`${user.name || user.username} 님을 복귀 처리했습니다.`);
      load();
    } catch (err) {
      setError(err.response?.data?.error || "복귀 처리 실패");
    }
  };

  const working = users.filter((u) => !u.resignedAt);
  const resigned = users.filter((u) => u.resignedAt).sort((a, b) => b.resignedAt.localeCompare(a.resignedAt));

  // 역할별로 그룹핑 (재직 중만, 퇴사자는 맨 아래 따로)
  const grouped = {};
  working.forEach((u) => {
    const meta = getRoleMeta(u.role, allRoles);
    if (!grouped[u.role]) grouped[u.role] = { meta, users: [] };
    grouped[u.role].users.push(u);
  });

  // 개발자는 관리자 · 개발자 역할도 고를 수 있음
  const selectableRoles = allRoles
    .filter((r) => (isDev || !PRIVILEGED.includes(r.roleKey)) && r.active !== false)
    .sort((a, b) => roleOrder(a.roleKey) - roleOrder(b.roleKey));
  const sections = Object.entries(grouped).sort(
    ([a], [b]) => roleOrder(a) - roleOrder(b),
  );

  return (
    <div style={{ maxWidth: "800px" }}>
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

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "20px",
        }}
      >
        <div>
          <h2 style={{ fontSize: "15px", fontWeight: 700, color: "#1a1a2e" }}>
            계정 관리
          </h2>
          <p style={{ fontSize: "12px", color: "#888", marginTop: "2px" }}>
            재직 {working.length}명{resigned.length > 0 && ` · 퇴사 ${resigned.length}명`}
          </p>
        </div>
        <button
          className="btn-primary"
          onClick={() => {
            setError("");
            setAddForm({
              username: "",
              password: "",
              role: selectableRoles[0]?.roleKey || "ROLE_SALES",
              name: "",
            });
            setShowAdd(true);
          }}
        >
          + 계정 추가
        </button>
      </div>

      {/* 역할별 섹션 */}
      {sections.map(([roleKey, { meta, users: roleUsers }]) => (
        <div
          key={roleKey}
          style={{
            background: "#fff",
            borderRadius: "10px",
            border: "1px solid #e8eaed",
            marginBottom: "12px",
          }}
        >
          <div
            style={{
              padding: "11px 16px",
              borderBottom: "1px solid #f0f2f5",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <span
              style={{
                fontSize: "11px",
                fontWeight: 700,
                padding: "3px 9px",
                borderRadius: "99px",
                background: meta.bg,
                color: meta.color,
              }}
            >
              {meta.label}
            </span>
            <span style={{ fontSize: "12px", color: "#aaa" }}>
              {roleUsers.length}명
            </span>
            {PRIVILEGED.includes(roleKey) && (
              <span style={{ fontSize: "11px", color: "#b45309", marginLeft: "auto" }}>
                🔒 개발자만 보임
              </span>
            )}
          </div>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: "13px",
              tableLayout: "fixed",
            }}
          >
            <colgroup>
              <col style={{ width: "34%" }} /> {/* 이름 */}
              <col style={{ width: "34%" }} /> {/* 아이디 */}
              <col style={{ width: "32%" }} /> {/* 버튼 */}
            </colgroup>
            <thead>
              <tr style={{ background: "#fafafa" }}>
                <th style={thStyle}>이름</th>
                <th style={thStyle}>아이디</th>
                <th style={{ ...thStyle, width: "130px" }}></th>
              </tr>
            </thead>
            <tbody>
              {roleUsers.map((u) => (
                <tr key={u.id} style={{ borderTop: "1px solid #f0f2f5" }}>
                  <td style={tdStyle}>
                    <span style={{ fontWeight: 500, color: "#1a1a2e" }}>
                      {u.name || "-"}
                    </span>
                    {u.me && <span style={meBadgeStyle}>나</span>}
                  </td>
                  <td
                    style={{
                      ...tdStyle,
                      color: "#888",
                      fontFamily: "monospace",
                      fontSize: "12px",
                    }}
                  >
                    {u.username}
                  </td>
                  <td style={tdStyle}>
                    <div
                      style={{
                        display: "flex",
                        gap: "6px",
                        justifyContent: "flex-end",
                      }}
                    >
                      <button onClick={() => openEdit(u)} style={editBtnStyle}>
                        수정
                      </button>
                      {!u.me && (
                        <button onClick={() => openResign(u)} style={resignBtnStyle}>
                          퇴사
                        </button>
                      )}
                      {/* 내 계정은 삭제 불가 */}
                      {!u.me && (
                        <button
                          onClick={() => handleDelete(u)}
                          className="delete-btn"
                        >
                          삭제
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      {users.length === 0 && (
        <div
          style={{
            textAlign: "center",
            padding: "3rem",
            color: "#bbb",
            background: "#fff",
            borderRadius: "10px",
            border: "1px solid #e8eaed",
          }}
        >
          등록된 계정이 없습니다.
        </div>
      )}

      {/* 퇴사자 (접어 둠) */}
      {resigned.length > 0 && (
        <div style={{ background: "#fff", borderRadius: "10px", border: "1px solid #e8eaed", marginBottom: "12px" }}>
          <button
            type="button"
            onClick={() => setShowResigned((v) => !v)}
            aria-expanded={showResigned}
            style={{
              width: "100%", padding: "11px 16px", display: "flex", alignItems: "center", gap: "8px",
              background: "none", border: "none", cursor: "pointer", textAlign: "left",
            }}
          >
            <span style={{ fontSize: "11px", fontWeight: 700, padding: "3px 9px", borderRadius: "99px", background: "#f3f4f6", color: "#6b7280" }}>
              퇴사자
            </span>
            <span style={{ fontSize: "12px", color: "#aaa" }}>{resigned.length}명 · 로그인 안 됨 · 기록은 그대로</span>
            <span style={{ marginLeft: "auto", fontSize: "12px", color: "#6b7280" }}>{showResigned ? "접기 ▲" : "보기 ▼"}</span>
          </button>
          {showResigned && (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px", tableLayout: "fixed" }}>
              <colgroup>
                <col style={{ width: "24%" }} />
                <col style={{ width: "24%" }} />
                <col style={{ width: "16%" }} />
                <col style={{ width: "16%" }} />
                <col style={{ width: "20%" }} />
              </colgroup>
              <thead>
                <tr style={{ background: "#fafafa" }}>
                  <th style={thStyle}>이름</th>
                  <th style={thStyle}>아이디</th>
                  <th style={thStyle}>역할</th>
                  <th style={thStyle}>퇴사일</th>
                  <th style={thStyle}></th>
                </tr>
              </thead>
              <tbody>
                {resigned.map((u) => (
                  <tr key={u.id} style={{ borderTop: "1px solid #f0f2f5", color: "#6b7280" }}>
                    <td style={tdStyle}>{u.name || "-"}</td>
                    <td style={{ ...tdStyle, fontFamily: "monospace", fontSize: "12px" }}>{u.username}</td>
                    <td style={tdStyle}>{getRoleMeta(u.role, allRoles).label}</td>
                    <td style={tdStyle}>{dotDate(u.resignedAt)}</td>
                    <td style={tdStyle}>
                      <div style={{ display: "flex", gap: "6px", justifyContent: "flex-end" }}>
                        <button onClick={() => handleRehire(u)} style={editBtnStyle}>
                          복귀
                        </button>
                        <button onClick={() => handleDelete(u)} className="delete-btn">
                          삭제
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* 역할 확인 팝업 – 만들기 / 역할 바꾸기 전에 */}
      {confirm && (() => {
        const isAdd = confirm.kind === "add";
        const role = isAdd ? addForm.role : editForm.role;
        const meta = getRoleMeta(role, allRoles);
        const who = isAdd ? addForm.name || addForm.username : editForm.name || editTarget?.username;
        return (
          <div className="modal-bg" style={{ zIndex: 1100 }}>
            <div className="modal" style={{ width: "380px" }} role="alertdialog" aria-label="역할 확인">
              <h3 className="modal-title" style={{ margin: "0 0 14px" }}>
                {isAdd ? "이 역할로 계정을 만들까요?" : "역할을 바꿀까요?"}
              </h3>
              <div style={{ border: "1px solid #e5e7eb", borderRadius: "8px", padding: "14px 16px", marginBottom: "14px", fontSize: "13px", color: "#4b5563", lineHeight: 1.9 }}>
                <div>이름 · <b style={{ color: "#111827" }}>{who || "-"}</b></div>
                {isAdd && <div>아이디 · <b style={{ color: "#111827", fontFamily: "monospace" }}>{addForm.username}</b></div>}
                {!isAdd && (
                  <div>지금 역할 · <b style={{ color: "#111827" }}>{getRoleMeta(editTarget.role, allRoles).label}</b></div>
                )}
                <div style={{ marginTop: "8px", padding: "12px", borderRadius: "6px", background: meta.bg, textAlign: "center" }}>
                  <div style={{ fontSize: "12px", color: meta.color }}>{isAdd ? "역할" : "바꿀 역할"}</div>
                  <div style={{ fontSize: "22px", fontWeight: 800, color: meta.color }}>{meta.label}</div>
                  <div style={{ fontSize: "12px", color: meta.color }}>{ROLE_DESC[role] || ""}</div>
                </div>
              </div>
              <p style={{ fontSize: "12px", color: "#b45309", margin: "0 0 14px" }}>역할이 맞는지 한 번 더 확인해 주세요.</p>
              <div className="modal-btns">
                <button type="button" className="btn-outline" onClick={() => setConfirm(null)}>
                  아니요, 다시 고를게요
                </button>
                <button type="button" className="btn-primary" onClick={isAdd ? doAdd : doEdit}>
                  {isAdd ? `네, ${meta.label}(으)로 만들기` : `네, ${meta.label}(으)로 바꾸기`}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 퇴사 처리 팝업 */}
      {resignTarget && (
        <div className="modal-bg">
          <div className="modal" style={{ width: "380px" }} role="dialog" aria-label="퇴사 처리">
            <div className="modal-header">
              <h3 className="modal-title" style={{ margin: 0 }}>
                {resignTarget.name || resignTarget.username} 님 퇴사 처리
              </h3>
              <button className="modal-close" onClick={() => setResignTarget(null)}>
                ✕
              </button>
            </div>
            <div className="modal-form">
              <div className="field">
                <label>퇴사일</label>
                <input type="date" value={resignDate} max={todayStr()} onChange={(e) => setResignDate(e.target.value)} />
              </div>
              <ul style={{ fontSize: "12px", color: "#4b5563", lineHeight: 1.8, margin: "0 0 14px", paddingLeft: "18px" }}>
                <li>바로 <b>로그인이 안 돼요.</b></li>
                <li>입력한 정산 기록은 <b>그대로 남아요.</b></li>
                <li>정산 목록에는 <b>퇴사한 달까지만</b> 나와요.</li>
                <li>맨 아래 퇴사자 목록에서 언제든 <b>복귀</b>시킬 수 있어요.</li>
              </ul>
              {error && <p className="field-error">⚠ {error}</p>}
              <div className="modal-btns">
                <button type="button" className="btn-outline" onClick={() => setResignTarget(null)}>
                  취소
                </button>
                <button type="button" className="btn-primary" style={{ background: "#b91c1c", borderColor: "#b91c1c" }} onClick={doResign}>
                  퇴사 처리
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 추가 모달 */}
      {showAdd && (
        <div className="modal-bg">
          <div className="modal" style={{ width: "460px" }}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ margin: 0 }}>
                계정 추가
              </h3>
              <button className="modal-close" onClick={() => setShowAdd(false)}>
                ✕
              </button>
            </div>
            <form onSubmit={handleAdd} className="modal-form">
              <div className="field">
                <label>역할 *</label>
                <RolePicker
                  roles={selectableRoles}
                  allRoles={allRoles}
                  value={addForm.role}
                  onChange={(role) => setAddForm({ ...addForm, role })}
                />
                {PRIVILEGED.includes(addForm.role) && (
                  <p style={privilegedNoteStyle}>
                    ⚠ {getRoleMeta(addForm.role, allRoles).label} 계정은 모든 정산 화면을 보고 고칠 수
                    있어요. 믿을 수 있는 사람에게만 만들어주세요.
                  </p>
                )}
              </div>
              <div className="field">
                <label>이름</label>
                <input
                  type="text"
                  placeholder="홍길동"
                  value={addForm.name}
                  onChange={(e) =>
                    setAddForm({ ...addForm, name: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>아이디 *</label>
                <input
                  type="text"
                  placeholder="한글 · 영문 · 숫자 2~20자"
                  value={addForm.username}
                  onChange={(e) =>
                    setAddForm({ ...addForm, username: e.target.value })
                  }
                  required
                />
              </div>
              <div className="field">
                <label>비밀번호 *</label>
                <input
                  type="password"
                  placeholder="초기 비밀번호"
                  value={addForm.password}
                  onChange={(e) =>
                    setAddForm({ ...addForm, password: e.target.value })
                  }
                  required
                />
              </div>
              {error && <p className="field-error">⚠ {error}</p>}
              <div className="modal-btns">
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setShowAdd(false)}
                >
                  취소
                </button>
                <button type="submit" className="btn-primary">
                  계정 생성
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 수정 모달 */}
      {showEdit && editTarget && (
        <div className="modal-bg">
          <div className="modal" style={{ width: "460px" }}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ margin: 0 }}>
                계정 수정
              </h3>
              <button
                className="modal-close"
                onClick={() => setShowEdit(false)}
              >
                ✕
              </button>
            </div>
            <div
              style={{
                background: "#f8f9fb",
                borderRadius: "8px",
                padding: "9px 14px",
                marginBottom: "16px",
                fontSize: "13px",
                color: "#555",
              }}
            >
              아이디:{" "}
              <strong style={{ color: "#1a1a2e" }}>
                {editTarget.username}
              </strong>
            </div>
            <form onSubmit={handleEdit} className="modal-form">
              <div className="field">
                <label>이름</label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) =>
                    setEditForm({ ...editForm, name: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>역할</label>
                <RolePicker
                  roles={selectableRoles}
                  allRoles={allRoles}
                  value={editForm.role}
                  disabled={editTarget.me}
                  onChange={(role) => setEditForm({ ...editForm, role })}
                />
              </div>
              <div className="field">
                <label>
                  새 비밀번호{" "}
                  <span style={{ color: "#aaa", fontWeight: 400 }}>
                    (변경 시에만)
                  </span>
                </label>
                <input
                  type="password"
                  placeholder="변경할 비밀번호"
                  value={editForm.newPassword}
                  onChange={(e) =>
                    setEditForm({ ...editForm, newPassword: e.target.value })
                  }
                />
              </div>
              {error && <p className="field-error">⚠ {error}</p>}
              <div className="modal-btns">
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setShowEdit(false)}
                >
                  취소
                </button>
                <button type="submit" className="btn-primary">
                  저장
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const thStyle = {
  padding: "9px 16px",
  textAlign: "left",
  fontSize: "11px",
  fontWeight: 600,
  color: "#999",
  textTransform: "uppercase",
  letterSpacing: "0.4px",
};
const tdStyle = { padding: "11px 16px" };
const meBadgeStyle = {
  marginLeft: "6px",
  padding: "1px 6px",
  borderRadius: "99px",
  background: "#e8f0fe",
  color: "#1557b0",
  fontSize: "10px",
  fontWeight: 700,
};
const privilegedNoteStyle = {
  margin: "6px 0 0",
  fontSize: "12px",
  color: "#b45309",
  lineHeight: 1.5,
};
const editBtnStyle = {
  padding: "5px 12px",
  background: "#f0f4ff",
  color: "#1557b0",
  border: "1px solid #c7d7f8",
  borderRadius: "6px",
  fontSize: "12px",
  cursor: "pointer",
  fontWeight: 500,
};
const resignBtnStyle = {
  padding: "5px 12px",
  background: "#fff",
  color: "#6b7280",
  border: "1px solid #d1d5db",
  borderRadius: "6px",
  fontSize: "12px",
  cursor: "pointer",
  fontWeight: 500,
};
