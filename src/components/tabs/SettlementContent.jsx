import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  fetchPlatforms,
  addPlatform,
  removePlatform,
  fetchMonthlySettlement,
  saveSettlement,
  fetchYearlySettlement,
  updatePlatform,
  saveSettlementStatus,
} from "../../api/auth";
import MoneyInput from "./MoneyInput";
import "./SettlementContent.css";

// 국적 고르기 칸에 뜨는 보기 (직접 적어도 됨)
const COUNTRIES = ["한국", "일본", "중국", "대만", "홍콩", "미국", "싱가포르", "태국", "베트남", "필리핀", "말레이시아", "인도네시아"];

const PIE_COLORS = [
  "#1d4ed8",
  "#059669",
  "#e53e3e",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#84cc16",
  "#f97316",
  "#14b8a6",
];

export default function SettlementContent() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [subTab, setSubTab] = useState("monthly");
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const [platforms, setPlatforms] = useState([]);
  const [rows, setRows] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editValues, setEditValues] = useState({});
  const [yearlyData, setYearlyData] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [formData, setFormData] = useState({ name: "", region: "국내", country: "" });

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);

  const loadPlatforms = async () => {
    const r = await fetchPlatforms();
    setPlatforms(r.data);
  };
  const loadMonthly = async () => {
    const r = await fetchMonthlySettlement(year, month);
    setRows(r.data);
    setEditingId(null);
  };
  const loadYearly = async () => {
    const r = await fetchYearlySettlement(year);
    setYearlyData(r.data);
  };

  useEffect(() => {
    loadPlatforms();
  }, []);
  useEffect(() => {
    loadMonthly();
  }, [year, month]);
  useEffect(() => {
    if (subTab === "stats") loadYearly();
  }, [subTab, year]);

  const startEdit = (row) => {
    setEditingId(row.platformId);
    setEditValues({ amount: row.amount ? String(row.amount) : "", memo: row.memo || "" });
  };

  // 인보이스 · 결제 여부 – 누르면 바로 저장 (금액 수정 안 눌러도 됨)
  const toggleStatus = async (row, field) => {
    const next = !row[field];
    setRows((rs) => rs.map((x) => (x.platformId === row.platformId ? { ...x, [field]: next } : x)));
    try {
      await saveSettlementStatus(row.platformId, year, month, field, next);
    } catch (err) {
      setRows((rs) => rs.map((x) => (x.platformId === row.platformId ? { ...x, [field]: !next } : x)));
      setError(err.response?.data?.error || "저장 실패");
    }
  };
  const handleSave = async (row) => {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await saveSettlement(
        row.platformId,
        year,
        month,
        editValues.amount,
        editValues.memo,
      );
      setSuccess(`${row.name} 저장 완료!`);
      setEditingId(null);
      loadMonthly();
    } catch (err) {
      setError(err.response?.data?.error || "저장 실패");
    } finally {
      setSaving(false);
    }
  };

  const openAdd = () => {
    setFormData({ name: "", region: "국내", country: "" });
    setEditTarget(null);
    setShowModal(true);
  };
  const openEdit = (p) => {
    setFormData({ name: p.name, region: p.region || "국내", country: p.country || "" });
    setEditTarget(p);
    setShowModal(true);
  };
  const handleSubmitPlatform = async (e) => {
    e.preventDefault();
    setError("");
    try {
      if (editTarget) {
        await updatePlatform(editTarget.id, formData);
        setSuccess("수정되었습니다.");
      } else {
        await addPlatform(formData.name, formData.region, "", formData.country);
        setSuccess("추가되었습니다.");
      }
      setShowModal(false);
      loadPlatforms();
      loadMonthly();
    } catch (err) {
      setError(err.response?.data?.error || "처리 실패");
    }
  };
  const handleDeletePlatform = async (id, name) => {
    if (!window.confirm(`${name}을(를) 삭제할까요?`)) return;
    try {
      await removePlatform(id);
      setSuccess("삭제되었습니다.");
      loadPlatforms();
      loadMonthly();
    } catch {
      setError("삭제 실패");
    }
  };

  const fmt = (n) => Number(n || 0).toLocaleString() + "원";
  const totalAmount = rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const regionBadge = (region) =>
    region === "해외"
      ? { background: "#dbeafe", color: "#1e40af" }
      : { background: "#d1fae5", color: "#065f46" };

  const regionTag = (region) => (
    <span
      style={{
        fontSize: "11px",
        fontWeight: 600,
        padding: "3px 8px",
        borderRadius: "99px",
        ...regionBadge(region),
      }}
    >
      {region || "국내"}
    </span>
  );

  // 휴대폰: 업체 하나 = 카드 하나
  const monthlyCard = (r) => {
    const isEditing = editingId === r.platformId;
    return (
      <div key={r.platformId} className={`st-card${isEditing ? " editing" : ""}`}>
        <div className="st-card-top">
          <div style={{ minWidth: 0 }}>
            <div className="st-card-name">{r.name}</div>
            <div className="st-card-region">
              {regionTag(r.region)}
              {r.country && <span style={{ marginLeft: "6px" }}>{r.country}</span>}
            </div>
          </div>
          {!isEditing && (
            <div className={`st-card-money${r.amount ? "" : " none"}`}>
              {r.amount ? fmt(r.amount) : "미입력"}
            </div>
          )}
        </div>
        {isEditing ? (
          <div className="st-form">
            <div>
              <label>금액</label>
              <MoneyInput
                value={editValues.amount}
                ariaLabel={`${r.name} 금액`}
                onChange={(amount) => setEditValues((v) => ({ ...v, amount }))}
              />
            </div>
            <div>
              <label htmlFor={`st-memo-${r.platformId}`}>비고</label>
              <input
                id={`st-memo-${r.platformId}`}
                className="st-memo-input"
                type="text"
                value={editValues.memo}
                placeholder="메모 (선택)"
                onChange={(e) => setEditValues((v) => ({ ...v, memo: e.target.value }))}
              />
            </div>
            <div className="st-card-btns" style={{ marginTop: 0 }}>
              <button type="button" className="st-cancel" onClick={() => setEditingId(null)}>
                취소
              </button>
              <button type="button" className="st-save" disabled={saving} onClick={() => handleSave(r)}>
                저장
              </button>
            </div>
          </div>
        ) : (
          <>
            {r.memo && <div className="st-card-memo">{r.memo}</div>}
            <div className="st-card-btns">
              <button
                type="button"
                className="st-status"
                aria-pressed={!!r.invoiceIssued}
                onClick={() => toggleStatus(r, "invoiceIssued")}
              >
                {r.invoiceIssued ? "✓ 인보이스 발행" : "인보이스 미발행"}
              </button>
              <button
                type="button"
                className="st-status"
                aria-pressed={!!r.paid}
                onClick={() => toggleStatus(r, "paid")}
              >
                {r.paid ? "✓ 결제됨" : "미결제"}
              </button>
              <button type="button" className="st-edit" onClick={() => startEdit(r)}>
                수정
              </button>
            </div>
          </>
        )}
      </div>
    );
  };

  // 통계 - 월별 × 업체별 스택 데이터
  const platformNames = platforms.map((p) => p.name);
  const monthlyChartData = Array.from({ length: 12 }, (_, i) => {
    const m = i + 1;
    const obj = { month: `${m}월` };
    platformNames.forEach((name) => {
      const found = yearlyData.find((d) => d.month === m && d.name === name);
      obj[name] = found ? found.amount || 0 : 0;
    });
    return obj;
  });

  const platformTotals = platforms
    .map((p, i) => ({
      name: p.name,
      region: p.region,
      value: yearlyData
        .filter((d) => d.name === p.name)
        .reduce((s, d) => s + (d.amount || 0), 0),
      color: PIE_COLORS[i % PIE_COLORS.length],
    }))
    .filter((p) => p.value > 0);
  const grandTotal = platformTotals.reduce((s, p) => s + p.value, 0);

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const total = payload.reduce((s, p) => s + p.value, 0);
    return (
      <div
        style={{
          background: "#fff",
          border: "1px solid #e0e0e0",
          borderRadius: "8px",
          padding: "10px 14px",
          fontSize: "12px",
        }}
      >
        <p style={{ fontWeight: 600, marginBottom: "6px", color: "#1a1a1a" }}>
          {label}
        </p>
        {payload
          .filter((p) => p.value > 0)
          .map((p) => (
            <div
              key={p.name}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "16px",
                marginBottom: "2px",
              }}
            >
              <span style={{ color: p.fill }}>■ {p.name}</span>
              <span style={{ fontWeight: 600 }}>{fmt(p.value)}</span>
            </div>
          ))}
        {payload.length > 1 && (
          <div
            style={{
              borderTop: "1px solid #f0f0f0",
              marginTop: "6px",
              paddingTop: "6px",
              display: "flex",
              justifyContent: "space-between",
              fontWeight: 700,
              color: "#1a1a1a",
            }}
          >
            <span>합계</span>
            <span>{fmt(total)}</span>
          </div>
        )}
      </div>
    );
  };

  const subTabs = [
    { id: "monthly", label: "💰 월별 정산" },
    { id: "manage", label: "⚙️ 업체 관리" },
    { id: "stats", label: "📊 통계" },
  ];

  return (
    <div className="st">
      {/* PC: 왼쪽 메뉴 / 휴대폰: 위쪽 탭 */}
      <div className="st-side">
        <div className="st-side-box">
          {subTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={subTab === t.id}
              onClick={() => setSubTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* 컨텐츠 */}
      <div className="st-main">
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

        {/* 월별 정산 */}
        {subTab === "monthly" && (
          <div>
            <div className="st-filter">
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                style={selStyle}
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}년
                  </option>
                ))}
              </select>
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                style={selStyle}
              >
                {months.map((m) => (
                  <option key={m} value={m}>
                    {m}월
                  </option>
                ))}
              </select>
              <span className="st-count">
                {rows.filter((r) => r.hasData).length}/{rows.length}개 입력됨
              </span>
              {rows.length > 0 && (
                <span className="st-left">
                  인보이스 미발행{" "}
                  <b style={{ color: rows.some((r) => !r.invoiceIssued) ? "#b45309" : "#059669" }}>
                    {rows.filter((r) => !r.invoiceIssued).length}곳
                  </b>{" "}
                  · 미결제{" "}
                  <b style={{ color: rows.some((r) => !r.paid) ? "#b91c1c" : "#059669" }}>
                    {rows.filter((r) => !r.paid).length}곳
                  </b>
                </span>
              )}
            </div>
            {totalAmount > 0 && (
              <div
                style={{
                  background: "#eff6ff",
                  border: "1px solid #bfdbfe",
                  borderRadius: "10px",
                  padding: "10px 16px",
                  marginBottom: "1rem",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span
                  style={{
                    fontSize: "13px",
                    color: "#1e40af",
                    fontWeight: 500,
                  }}
                >
                  {year}년 {month}월 합계
                </span>
                <span
                  style={{
                    fontSize: "18px",
                    fontWeight: 700,
                    color: "#1d4ed8",
                  }}
                >
                  {fmt(totalAmount)}
                </span>
              </div>
            )}
            {isMobile && rows.length === 0 && (
              <div className="st-empty">업체를 먼저 추가해주세요.</div>
            )}
            {isMobile && rows.map(monthlyCard)}
            {!isMobile && (
            <div
              style={{
                background: "#fff",
                borderRadius: "12px",
                overflow: "hidden",
                boxShadow: "0 1px 4px rgba(0,0,0,0.07)",
              }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "13px",
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: "#fafafa",
                      borderBottom: "1px solid #f0f0f0",
                    }}
                  >
                    <th style={thStyle}>업체명</th>
                    <th style={thStyle}>지역 · 국적</th>
                    <th style={{ ...thStyle, width: "180px" }}>금액</th>
                    <th style={{ ...thStyle, width: "92px" }}>인보이스</th>
                    <th style={{ ...thStyle, width: "92px" }}>결제</th>
                    <th style={thStyle}>비고</th>
                    <th style={{ ...thStyle, width: "100px" }}></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        style={{
                          textAlign: "center",
                          padding: "3rem",
                          color: "#aaa",
                        }}
                      >
                        업체를 먼저 추가해주세요.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => {
                      const isEditing = editingId === r.platformId;
                      return (
                        <tr
                          key={r.platformId}
                          style={{
                            borderBottom: "1px solid #f9f9f9",
                            background: isEditing ? "#fafeff" : "#fff",
                          }}
                        >
                          <td style={tdStyle}>
                            <span style={{ fontWeight: 500 }}>{r.name}</span>
                            {r.hasData && !isEditing && (
                              <span
                                style={{
                                  marginLeft: "6px",
                                  fontSize: "10px",
                                  color: "#059669",
                                  background: "#d1fae5",
                                  padding: "2px 6px",
                                  borderRadius: "99px",
                                }}
                              >
                                저장됨
                              </span>
                            )}
                          </td>
                          <td style={tdStyle}>
                            <span
                              style={{
                                fontSize: "11px",
                                fontWeight: 600,
                                padding: "3px 8px",
                                borderRadius: "99px",
                                ...regionBadge(r.region),
                              }}
                            >
                              {r.region}
                            </span>
                            {r.country && <span style={countryStyle}>{r.country}</span>}
                          </td>
                          <td style={tdStyle}>
                            {isEditing ? (
                              <MoneyInput
                                value={editValues.amount}
                                ariaLabel={`${r.name} 금액`}
                                onChange={(amount) => setEditValues((v) => ({ ...v, amount }))}
                              />
                            ) : (
                              <span
                                style={{
                                  fontWeight: r.amount ? 600 : 400,
                                  color: r.amount ? "#1a1a1a" : "#ccc",
                                }}
                              >
                                {r.amount ? fmt(r.amount) : "미입력"}
                              </span>
                            )}
                          </td>
                          <td style={tdStyle}>
                            <button
                              type="button"
                              aria-pressed={!!r.invoiceIssued}
                              onClick={() => toggleStatus(r, "invoiceIssued")}
                              style={statusBtn(r.invoiceIssued)}
                              title="누르면 바뀌어요"
                            >
                              {r.invoiceIssued ? "✓ 발행" : "미발행"}
                            </button>
                          </td>
                          <td style={tdStyle}>
                            <button
                              type="button"
                              aria-pressed={!!r.paid}
                              onClick={() => toggleStatus(r, "paid")}
                              style={statusBtn(r.paid)}
                              title="누르면 바뀌어요"
                            >
                              {r.paid ? "✓ 결제됨" : "미결제"}
                            </button>
                          </td>
                          <td style={tdStyle}>
                            {isEditing ? (
                              <input
                                type="text"
                                value={editValues.memo}
                                onChange={(e) =>
                                  setEditValues((v) => ({
                                    ...v,
                                    memo: e.target.value,
                                  }))
                                }
                                placeholder="비고"
                                style={{
                                  width: "100%",
                                  padding: "6px 10px",
                                  border: "1.5px solid #1d4ed8",
                                  borderRadius: "7px",
                                  fontSize: "13px",
                                  outline: "none",
                                }}
                              />
                            ) : (
                              <span
                                style={{ color: r.memo ? "#1a1a1a" : "#ccc" }}
                              >
                                {r.memo || "-"}
                              </span>
                            )}
                          </td>
                          <td style={tdStyle}>
                            {isEditing ? (
                              <div style={{ display: "flex", gap: "4px" }}>
                                <button
                                  onClick={() => handleSave(r)}
                                  disabled={saving}
                                  style={{
                                    padding: "5px 10px",
                                    background: "#1d4ed8",
                                    color: "#fff",
                                    border: "none",
                                    borderRadius: "6px",
                                    fontSize: "12px",
                                    cursor: "pointer",
                                    fontWeight: 600,
                                  }}
                                >
                                  저장
                                </button>
                                <button
                                  onClick={() => setEditingId(null)}
                                  style={{
                                    padding: "5px 8px",
                                    background: "#f0f0f0",
                                    color: "#555",
                                    border: "none",
                                    borderRadius: "6px",
                                    fontSize: "12px",
                                    cursor: "pointer",
                                  }}
                                >
                                  취소
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => startEdit(r)}
                                style={{
                                  padding: "5px 12px",
                                  background: "#eff6ff",
                                  color: "#1d4ed8",
                                  border: "1px solid #bfdbfe",
                                  borderRadius: "6px",
                                  fontSize: "12px",
                                  cursor: "pointer",
                                  fontWeight: 500,
                                }}
                              >
                                수정
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            )}
          </div>
        )}

        {/* 업체 관리 */}
        {subTab === "manage" && (
          <div>
            <div className="st-add">
              <button onClick={openAdd} className="btn-primary">
                ＋ 업체 추가
              </button>
            </div>
            {isMobile && platforms.length === 0 && (
              <div className="st-empty">등록된 업체가 없습니다.</div>
            )}
            {isMobile &&
              platforms.map((p) => (
                <div key={p.id} className="st-card">
                  <div className="st-card-top" style={{ alignItems: "center" }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="st-card-name">{p.name}</div>
                      <div className="st-card-region">
                        {regionTag(p.region)}
                        {p.country && <span style={{ marginLeft: "6px" }}>{p.country}</span>}
                      </div>
                    </div>
                    <div className="st-card-btns" style={{ marginTop: 0 }}>
                      <button type="button" className="st-edit" onClick={() => openEdit(p)}>
                        수정
                      </button>
                      <button type="button" className="st-del" onClick={() => handleDeletePlatform(p.id, p.name)}>
                        삭제
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            {!isMobile && (
            <div
              style={{
                background: "#fff",
                borderRadius: "12px",
                overflow: "hidden",
                boxShadow: "0 1px 4px rgba(0,0,0,0.07)",
              }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "13px",
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: "#fafafa",
                      borderBottom: "1px solid #f0f0f0",
                    }}
                  >
                    <th style={thStyle}>업체명</th>
                    <th style={thStyle}>지역</th>
                    <th style={thStyle}>국적</th>
                    <th style={thStyle}></th>
                  </tr>
                </thead>
                <tbody>
                  {platforms.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        style={{
                          textAlign: "center",
                          padding: "3rem",
                          color: "#aaa",
                        }}
                      >
                        등록된 업체가 없습니다.
                      </td>
                    </tr>
                  ) : (
                    platforms.map((p) => (
                      <tr
                        key={p.id}
                        style={{ borderBottom: "1px solid #f9f9f9" }}
                      >
                        <td style={{ ...tdStyle, fontWeight: 500 }}>
                          {p.name}
                        </td>
                        <td style={tdStyle}>
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              padding: "3px 8px",
                              borderRadius: "99px",
                              ...regionBadge(p.region),
                            }}
                          >
                            {p.region || "국내"}
                          </span>
                        </td>
                        <td style={tdStyle}>{p.country || <span style={{ color: "#ccc" }}>-</span>}</td>
                        <td style={tdStyle}>
                          <div style={{ display: "flex", gap: "4px" }}>
                            <button
                              onClick={() => openEdit(p)}
                              style={editBtnStyle}
                            >
                              수정
                            </button>
                            <button
                              onClick={() => handleDeletePlatform(p.id, p.name)}
                              className="delete-btn"
                            >
                              삭제
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            )}
          </div>
        )}

        {/* 통계 */}
        {subTab === "stats" && (
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                marginBottom: "1.2rem",
              }}
            >
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                style={selStyle}
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}년
                  </option>
                ))}
              </select>
            </div>
            <div
              style={{
                background: "#eff6ff",
                border: "1px solid #bfdbfe",
                borderRadius: "12px",
                padding: "1rem 1.4rem",
                marginBottom: "1.2rem",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: "12px",
                    color: "#888",
                    marginBottom: "4px",
                  }}
                >
                  {year}년 총 정산
                </div>
                <div
                  style={{
                    fontSize: "22px",
                    fontWeight: 700,
                    color: "#1d4ed8",
                  }}
                >
                  {fmt(grandTotal)}
                </div>
              </div>
              <div style={{ fontSize: "13px", color: "#888" }}>
                {platformTotals.length}개 업체
              </div>
            </div>

            {/* 월별 업체별 스택 바 */}
            <div
              style={{
                background: "#fff",
                borderRadius: "12px",
                padding: "1.2rem",
                boxShadow: "0 1px 4px rgba(0,0,0,0.07)",
                marginBottom: "16px",
              }}
            >
              <p
                style={{
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "#1a1a1a",
                  marginBottom: "1rem",
                }}
              >
                📅 월별 업체별 정산 금액
              </p>
              {yearlyData.length === 0 ? (
                <div
                  style={{
                    textAlign: "center",
                    color: "#aaa",
                    padding: "3rem",
                    fontSize: "13px",
                  }}
                >
                  데이터 없음
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart
                      data={monthlyChartData}
                      margin={{ top: 0, right: 10, left: 0, bottom: 0 }}
                    >
                      <XAxis
                        dataKey="month"
                        tick={{ fontSize: 11 }}
                        interval={0}
                        tickFormatter={(v) => (isMobile ? v.replace("월", "") : v)}
                      />
                      <YAxis
                        tickFormatter={(v) =>
                          v >= 10000 ? (v / 10000).toFixed(0) + "만" : v
                        }
                        tick={{ fontSize: 11 }}
                        width={50}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      {platformNames.map((name, i) => (
                        <Bar
                          key={name}
                          dataKey={name}
                          stackId="a"
                          fill={PIE_COLORS[i % PIE_COLORS.length]}
                          radius={
                            i === platformNames.length - 1
                              ? [4, 4, 0, 0]
                              : [0, 0, 0, 0]
                          }
                        />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "10px",
                      marginTop: "10px",
                    }}
                  >
                    {platformNames.map((name, i) => (
                      <div
                        key={name}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "5px",
                          fontSize: "12px",
                        }}
                      >
                        <div
                          style={{
                            width: "10px",
                            height: "10px",
                            borderRadius: "3px",
                            background: PIE_COLORS[i % PIE_COLORS.length],
                          }}
                        />
                        <span style={{ color: "#555" }}>{name}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="st-charts">
              {/* 파이 */}
              <div
                style={{
                  background: "#fff",
                  borderRadius: "12px",
                  padding: "1.2rem",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.07)",
                }}
              >
                <p
                  style={{
                    fontSize: "13px",
                    fontWeight: 600,
                    color: "#1a1a1a",
                    marginBottom: "1rem",
                  }}
                >
                  🏢 업체별 비율
                </p>
                {platformTotals.length === 0 ? (
                  <div
                    style={{
                      textAlign: "center",
                      color: "#aaa",
                      paddingTop: "3rem",
                      fontSize: "13px",
                    }}
                  >
                    데이터 없음
                  </div>
                ) : (
                  <>
                    <ResponsiveContainer width="100%" height={210}>
                      <PieChart>
                        <Pie
                          data={platformTotals}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          outerRadius={66}
                          label={({ percent }) =>
                            `${(percent * 100).toFixed(0)}%`
                          }
                          labelLine={false}
                        >
                          {platformTotals.map((p, i) => (
                            <Cell key={i} fill={p.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v) => fmt(v)} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "6px",
                        marginTop: "8px",
                      }}
                    >
                      {platformTotals.map((p) => (
                        <div
                          key={p.name}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "4px",
                            fontSize: "11px",
                          }}
                        >
                          <div
                            style={{
                              width: "8px",
                              height: "8px",
                              borderRadius: "50%",
                              background: p.color,
                            }}
                          />
                          <span style={{ color: "#555" }}>{p.name}</span>
                          <span style={{ color: "#888" }}>
                            (
                            {grandTotal > 0
                              ? ((p.value / grandTotal) * 100).toFixed(1)
                              : 0}
                            %)
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* 업체별 바 */}
              <div
                style={{
                  background: "#fff",
                  borderRadius: "12px",
                  padding: "1.2rem",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.07)",
                }}
              >
                <p
                  style={{
                    fontSize: "13px",
                    fontWeight: 600,
                    color: "#1a1a1a",
                    marginBottom: "1rem",
                  }}
                >
                  📋 업체별 연간 합계
                </p>
                {platformTotals.length === 0 ? (
                  <div
                    style={{
                      textAlign: "center",
                      color: "#aaa",
                      paddingTop: "3rem",
                      fontSize: "13px",
                    }}
                  >
                    데이터 없음
                  </div>
                ) : (
                  platformTotals
                    .sort((a, b) => b.value - a.value)
                    .map((p) => (
                      <div key={p.name} style={{ marginBottom: "12px" }}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            marginBottom: "4px",
                          }}
                        >
                          <span style={{ fontSize: "12px", fontWeight: 500 }}>
                            {p.name}
                          </span>
                          <span
                            style={{
                              fontSize: "12px",
                              fontWeight: 600,
                              color: p.color,
                            }}
                          >
                            {fmt(p.value)}
                          </span>
                        </div>
                        <div
                          style={{
                            height: "6px",
                            background: "#f0f0f0",
                            borderRadius: "99px",
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              width: `${grandTotal > 0 ? (p.value / grandTotal) * 100 : 0}%`,
                              height: "100%",
                              background: p.color,
                              borderRadius: "99px",
                            }}
                          />
                        </div>
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 모달 */}
      {showModal && (
        <div className="modal-bg" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">업체 {editTarget ? "수정" : "추가"}</h3>
            <form onSubmit={handleSubmitPlatform} className="modal-form">
              <div className="field">
                <label>업체명 *</label>
                <input
                  type="text"
                  placeholder="업체명 입력"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                />
              </div>
              <div className="field">
                <label>지역 *</label>
                <div style={{ display: "flex", gap: "8px" }}>
                  {["국내", "해외"].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setFormData({ ...formData, region: r })}
                      style={{
                        flex: 1,
                        padding: "10px",
                        border: "1.5px solid",
                        borderRadius: "8px",
                        fontSize: "13px",
                        cursor: "pointer",
                        fontWeight: formData.region === r ? 600 : 400,
                        ...(formData.region === r
                          ? regionBadge(r)
                          : {
                              background: "#fff",
                              color: "#555",
                              borderColor: "#e0e0e0",
                            }),
                      }}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <label>국적</label>
                <input
                  type="text"
                  list="settle-countries"
                  placeholder="예: 일본 (고르거나 직접 적기)"
                  value={formData.country}
                  maxLength={30}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                />
                <datalist id="settle-countries">
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              {error && <p className="field-error">⚠ {error}</p>}
              <div className="modal-btns">
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setShowModal(false)}
                >
                  취소
                </button>
                <button type="submit" className="btn-primary">
                  {editTarget ? "수정" : "추가"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const selStyle = {
  padding: "8px 12px",
  border: "1.5px solid #e0e0e0",
  borderRadius: "8px",
  fontSize: "14px",
  outline: "none",
  background: "#fff",
};
const thStyle = {
  padding: "12px 14px",
  textAlign: "left",
  fontSize: "12px",
  color: "#888",
  fontWeight: 500,
};
const tdStyle = { padding: "12px 14px" };
const editBtnStyle = {
  padding: "4px 10px",
  background: "#eff6ff",
  color: "#1d4ed8",
  border: "1px solid #bfdbfe",
  borderRadius: "6px",
  fontSize: "12px",
  cursor: "pointer",
};
const countryStyle = {
  marginLeft: "6px",
  fontSize: "12px",
  color: "#374151",
};
const statusBtn = (on) => ({
  padding: "4px 10px",
  borderRadius: "6px",
  fontSize: "12px",
  fontWeight: 600,
  cursor: "pointer",
  whiteSpace: "nowrap",
  border: on ? "1px solid #a7f3d0" : "1px solid #e5e7eb",
  background: on ? "#ecfdf5" : "#fff",
  color: on ? "#047857" : "#9ca3af",
});
