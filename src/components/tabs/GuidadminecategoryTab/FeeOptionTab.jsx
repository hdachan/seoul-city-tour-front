// 💵 일비 관리: 일비 추가할 때 고르는 옵션 추가 / 삭제 (금액은 일비 입력할 때 직접 적음)
import { useCallback, useEffect, useState } from "react";
import { fetchAdminFeeOptions, addAdminFeeOption, deleteAdminFeeOption } from "../../../api/auth";

export default function FeeOptionTab({ setSuccess, setError }) {
  const [options, setOptions] = useState([]);
  const [name, setName] = useState("");

  const load = useCallback(
    () =>
      fetchAdminFeeOptions()
        .then((r) => setOptions(r.data))
        .catch(() => setError("일비 옵션을 불러오지 못했습니다.")),
    [setError],
  );
  useEffect(() => {
    load();
  }, [load]);

  const done = (msg) => {
    setError("");
    setSuccess(msg);
    load();
  };
  const add = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    addAdminFeeOption(name.trim())
      .then(() => {
        setName("");
        done("추가되었습니다.");
      })
      .catch((err) => setError(err.response?.data?.error || "추가 실패"));
  };
  const remove = (o) => {
    if (!window.confirm(`일비 옵션 "${o.name}"을 삭제할까요? (이미 저장된 일비의 기록은 남아요)`)) return;
    deleteAdminFeeOption(o.id)
      .then(() => done("삭제되었습니다."))
      .catch((err) => setError(err.response?.data?.error || "삭제 실패"));
  };

  return (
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
        <h3 style={{ fontSize: "14px", fontWeight: 600, marginBottom: "12px" }}>일비 옵션 추가</h3>
        <form onSubmit={add} style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <input
            type="text"
            aria-label="일비 옵션 이름"
            placeholder="옵션 이름"
            maxLength={50}
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{
              flex: 1,
              minWidth: 0,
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
              <th>일비 옵션</th>
              <th style={{ width: "70px" }}></th>
            </tr>
          </thead>
          <tbody>
            {options.map((o) => (
              <tr key={o.id}>
                <td style={{ fontWeight: 500 }}>{o.name}</td>
                <td>
                  <button className="delete-btn" aria-label={`${o.name} 삭제`} onClick={() => remove(o)}>
                    삭제
                  </button>
                </td>
              </tr>
            ))}
            <tr>
              <td style={{ color: "#888" }}>기타 (내용 직접 입력)</td>
              <td style={{ color: "#888", fontSize: "12px" }}>기본</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
