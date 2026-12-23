import { useState } from "react";
import TourOptionEditor from "./TourOptionEditor";
import {
  fetchTourNames,
  addTourName,
  deleteTourName,
  fetchAdminExpenseCategories,
  addExpenseCategory,
  deleteExpenseCategory,
  updateExpenseCategoryKeywords,
} from "../../../api/auth";
import { splitKeywords } from "../../../utils/expenseSuggest";
import "./GuideCategoryTab.css";

export default function GuideCategoryTab({
  activeMainTab,
  tourNames,
  setTourNames,
  expenseCategories,
  setExpenseCategories,
  setSuccess,
  setError,
}) {
  const [newTourName, setNewTourName] = useState("");
  const [newExpenseCategory, setNewExpenseCategory] = useState("");
  const [selectedTourForExpense, setSelectedTourForExpense] = useState("");
  const [newExpenseKeywords, setNewExpenseKeywords] = useState("");
  // 💸 지출 카테고리를 투어별로 묶음 (투어 목록 순서, 투어를 골랐으면 그 투어만, 전체면 항목 없는 투어도 보여줌)
  const expenseGroups = (() => {
    const shown = selectedTourForExpense
      ? tourNames.filter((t) => String(t.id) === String(selectedTourForExpense))
      : tourNames;
    const groups = shown.map((t) => ({
      key: t.id,
      name: t.name,
      items: expenseCategories.filter((c) => c.tourNameId === t.id),
    }));
    const known = new Set(tourNames.map((t) => t.id));
    const orphan = expenseCategories.filter((c) => !known.has(c.tourNameId));
    if (orphan.length) groups.push({ key: "none", name: "(투어 없음)", items: orphan });
    return groups;
  })();
  // 💡 찾는 말 고치는 중인 줄 { id, text, sameName }
  const [kwEdit, setKwEdit] = useState(null);

  const reloadExpenseCategories = () =>
    fetchAdminExpenseCategories(
      selectedTourForExpense ? Number(selectedTourForExpense) : null,
    ).then((r) => setExpenseCategories(r.data));

  const saveKeywords = () => {
    if (!kwEdit) return;
    updateExpenseCategoryKeywords(kwEdit.id, kwEdit.text, kwEdit.sameName)
      .then((r) => {
        setKwEdit(null);
        reloadExpenseCategories();
        const n = r.data?.count || 1;
        setSuccess(n > 1 ? `찾는 말을 저장했어요 (같은 이름 항목 ${n}개).` : "찾는 말을 저장했어요.");
      })
      .catch((err) => setError(err.response?.data?.error || "저장 실패"));
  };

  return (
    <>
      {activeMainTab === "category" && (
        <div>
          <div
            style={{
              background: "#fff",
              borderRadius: "10px",
              border: "1px solid #e8eaed",
              padding: "16px",
              marginBottom: "12px",
            }}
          >
            <h3
              style={{
                fontSize: "14px",
                fontWeight: 600,
                marginBottom: "12px",
              }}
            >
              투어 카테고리 추가
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTourName.trim()) return;
                addTourName(newTourName.trim())
                  .then(() => {
                    setNewTourName("");
                    fetchTourNames().then((r) => setTourNames(r.data));
                    setSuccess("추가되었습니다.");
                  })
                  .catch((err) =>
                    setError(err.response?.data?.error || "추가 실패"),
                  );
              }}
              style={{ display: "flex", gap: "8px", alignItems: "center" }}
            >
              <input
                type="text"
                placeholder="투어 이름"
                value={newTourName}
                onChange={(e) => setNewTourName(e.target.value)}
                style={{
                  flex: 1,
                  padding: "9px 12px",
                  border: "1.5px solid #d8dce3",
                  borderRadius: "8px",
                  fontSize: "13px",
                  outline: "none",
                }}
              />
              <button type="submit" className="btn-primary">
                추가
              </button>
            </form>
          </div>
          <div className="gf-table-wrap">
            <table className="gf-table ga-fit-table">
              <thead>
                <tr>
                  <th>투어명</th>
                  <th style={{ width: "70px" }}></th>
                </tr>
              </thead>
              <tbody>
                {tourNames.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="empty">
                      없음
                    </td>
                  </tr>
                ) : (
                  tourNames.map((t) => (
                    <tr key={t.id}>
                      <td style={{ fontWeight: 500 }}>
                        {t.name}
                        <TourOptionEditor
                          tour={t}
                          setSuccess={setSuccess}
                          setError={setError}
                        />
                      </td>
                      <td>
                        <button
                          className="delete-btn"
                          onClick={() => {
                            if (window.confirm("삭제할까요?"))
                              deleteTourName(t.id)
                                .then(() => {
                                  fetchTourNames().then((r) =>
                                    setTourNames(r.data),
                                  );
                                  setSuccess("삭제되었습니다.");
                                })
                                .catch((err) =>
                                  setError(
                                    err.response?.data?.error || "삭제 실패",
                                  ),
                                );
                          }}
                        >
                          삭제
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeMainTab === "expense-category" && (
        <div>
          <div
            style={{
              background: "#fff",
              borderRadius: "10px",
              border: "1px solid #e8eaed",
              padding: "16px",
              marginBottom: "12px",
            }}
          >
            <h3
              style={{
                fontSize: "14px",
                fontWeight: 600,
                marginBottom: "12px",
              }}
            >
              지출 카테고리 추가
            </h3>
            <div style={{ marginBottom: "10px" }}>
              <label
                style={{
                  fontSize: "13px",
                  fontWeight: 500,
                  color: "#444",
                  display: "block",
                  marginBottom: "6px",
                }}
              >
                투어 선택 *
              </label>
              <select
                value={selectedTourForExpense}
                onChange={(e) => {
                  setSelectedTourForExpense(e.target.value);
                  fetchAdminExpenseCategories(
                    e.target.value ? Number(e.target.value) : null,
                  )
                    .then((r) => setExpenseCategories(r.data))
                    .catch(() => {});
                }}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  border: "1.5px solid #e0e0e0",
                  borderRadius: "8px",
                  fontSize: "13px",
                  outline: "none",
                }}
              >
                <option value="">투어를 선택하세요</option>
                {tourNames.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newExpenseCategory.trim()) return;
                if (!selectedTourForExpense) {
                  setError("투어를 먼저 선택해주세요.");
                  return;
                }
                addExpenseCategory(
                  newExpenseCategory.trim(),
                  Number(selectedTourForExpense),
                  newExpenseKeywords,
                )
                  .then(() => {
                    setNewExpenseCategory("");
                    setNewExpenseKeywords("");
                    fetchAdminExpenseCategories(
                      Number(selectedTourForExpense),
                    ).then((r) => setExpenseCategories(r.data));
                    setSuccess("추가되었습니다.");
                  })
                  .catch((err) =>
                    setError(err.response?.data?.error || "추가 실패"),
                  );
              }}
              style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}
            >
              <input
                type="text"
                placeholder="카테고리 이름"
                value={newExpenseCategory}
                onChange={(e) => setNewExpenseCategory(e.target.value)}
                style={{
                  flex: 1,
                  padding: "9px 12px",
                  border: "1.5px solid #d8dce3",
                  borderRadius: "8px",
                  fontSize: "13px",
                  outline: "none",
                }}
              />
              <input
                type="text"
                aria-label="찾는 말"
                placeholder="찾는 말 (선택) 예: 식대, 식비, 점심"
                value={newExpenseKeywords}
                onChange={(e) => setNewExpenseKeywords(e.target.value)}
                className="kw-input"
                style={{ flex: "1 1 200px" }}
              />
              <button type="submit" className="btn-primary">
                추가
              </button>
            </form>
          </div>
          <p className="kw-help">
            💡 <b>찾는 말</b>: 가이드가 항목을 "기타"로 고르고 비고에 이 말을 적으면, 저장할 때
            "이 항목으로 저장할까요?"라고 물어봐요. 항목 이름은 따로 안 적어도 찾아요. 쉼표로
            나눠 적고, 띄어쓰기는 무시해요. "가이드"처럼 어디에나 나오는 말은 넣지 마세요.
          </p>
          <div className="gf-table-wrap">
            <table className="gf-table ga-fit-table">
              <thead>
                <tr>
                  <th>카테고리명</th>
                  <th>찾는 말</th>
                  <th style={{ width: "70px" }}></th>
                </tr>
              </thead>
              <tbody>
                {expenseGroups.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="empty">
                      없음
                    </td>
                  </tr>
                ) : (
                  expenseGroups.flatMap((g) => [
                    <tr key={`g-${g.key}`} className="cat-group">
                      <td colSpan={3}>
                        🚌 {g.name}
                        <span className="cat-group-count">
                          {g.items.length ? `${g.items.length}개` : "항목 없음"}
                        </span>
                      </td>
                    </tr>,
                    ...g.items.map((c) => (
                    <tr key={c.id}>
                      <td className="cat-name">{c.name}</td>
                      <td className="kw-cell">
                        {kwEdit?.id === c.id ? (
                          <div className="kw-edit">
                            <input
                              type="text"
                              aria-label={`${c.name} 찾는 말`}
                              className="kw-input"
                              autoFocus
                              placeholder="예: 식대, 식비, 점심, 저녁"
                              value={kwEdit.text}
                              onChange={(e) => setKwEdit({ ...kwEdit, text: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") saveKeywords();
                                if (e.key === "Escape") setKwEdit(null);
                              }}
                            />
                            <label className="kw-same">
                                <input
                                  type="checkbox"
                                  checked={kwEdit.sameName}
                                  onChange={(e) => setKwEdit({ ...kwEdit, sameName: e.target.checked })}
                                />
                                다른 투어의 "{c.name}"에도 똑같이
                              </label>
                            <div className="kw-btns">
                              <button type="button" className="btn-primary" onClick={saveKeywords}>
                                저장
                              </button>
                              <button type="button" className="btn-outline" onClick={() => setKwEdit(null)}>
                                취소
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="kw-show"
                            aria-label={`${c.name} 찾는 말 고치기`}
                            onClick={() => setKwEdit({ id: c.id, text: c.keywords || "", sameName: true })}
                          >
                            {splitKeywords(c.keywords).length > 0 ? (
                              splitKeywords(c.keywords).map((w) => (
                                <span key={w} className="kw-chip">{w}</span>
                              ))
                            ) : (
                              <span className="kw-empty">없음</span>
                            )}
                            <span className="kw-pen">✏️</span>
                          </button>
                        )}
                      </td>
                      <td>
                        <button
                          className="delete-btn"
                          onClick={() => {
                            if (window.confirm("삭제할까요?"))
                              deleteExpenseCategory(c.id)
                                .then(() => {
                                  fetchAdminExpenseCategories(
                                    selectedTourForExpense
                                      ? Number(selectedTourForExpense)
                                      : null,
                                  ).then((r) => setExpenseCategories(r.data));
                                  setSuccess("삭제되었습니다.");
                                })
                                .catch((err) =>
                                  setError(
                                    err.response?.data?.error || "삭제 실패",
                                  ),
                                );
                          }}
                        >
                          삭제
                        </button>
                      </td>
                    </tr>
                    )),
                  ])
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
