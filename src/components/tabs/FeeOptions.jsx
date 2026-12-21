// 일비옵션 – 일비 금액이 왜 나왔는지 고르는 칸 (가이드 정산 · 가이드 정산관리 공용)
// 옵션은 정산관리 > 일비 관리에서 만들고, 여러 개 고를 수 있음 (안 골라도 됨). 금액은 따로 직접 적음.
// 기타는 늘 있고 내용을 직접 적음 → "기타: 내용" 으로 저장됨.
import { useEffect, useState } from "react";

const ETC = "기타";
const isEtc = (name) => name.startsWith(`${ETC}:`);
const etcText = (name) => name.slice(ETC.length + 1).trimStart();

// 저장 전 검사: 문제 있으면 안내 문구, 없으면 null
export const feeOptionsError = (options = []) =>
  options.some((o) => isEtc(o) && !etcText(o).trim()) ? "기타 내용을 입력해주세요." : null;

const chip = (on) => ({
  minHeight: "38px",
  padding: "7px 12px",
  fontSize: "14px",
  borderRadius: "8px",
  cursor: "pointer",
  border: on ? "1.5px solid #1557b0" : "1.5px solid #b8bfca",
  background: on ? "#eff6ff" : "#fff",
  color: on ? "#1557b0" : "#555",
  fontWeight: on ? 600 : 400,
});

export default function FeeOptions({ value = [], onChange, fetcher }) {
  const [names, setNames] = useState([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    fetcher()
      .then((r) => live && setNames(r.data.map((o) => o.name)))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [fetcher]);

  const etc = value.find(isEtc);
  // 목록에서 지운 옵션도 이미 고른 것이면 보여줌
  const shown = [...names, ...value.filter((v) => !isEtc(v) && !names.includes(v))];
  const toggle = (name) =>
    onChange(value.includes(name) ? value.filter((v) => v !== name) : [...value, name]);

  return (
    <div className="field">
      <label>일비옵션 (선택 · 여러 개 가능)</label>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
        {shown.map((n) => (
          <button key={n} type="button" aria-pressed={value.includes(n)} onClick={() => toggle(n)} style={chip(value.includes(n))}>
            {n}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={etc !== undefined}
          onClick={() => onChange(etc !== undefined ? value.filter((v) => !isEtc(v)) : [...value, `${ETC}: `])}
          style={chip(etc !== undefined)}
        >
          {ETC}
        </button>
      </div>
      {etc !== undefined && (
        <input
          type="text"
          aria-label="기타 내용"
          placeholder="기타 내용 입력"
          maxLength={200}
          value={etcText(etc)}
          onChange={(e) => onChange(value.map((v) => (isEtc(v) ? `${ETC}: ${e.target.value}` : v)))}
          style={{ width: "100%", boxSizing: "border-box", marginTop: "8px" }}
        />
      )}
      {failed && (
        <div style={{ marginTop: "6px", fontSize: "12px", color: "#c0392b" }}>옵션 목록을 불러오지 못했습니다.</div>
      )}
    </div>
  );
}

// 표 · 카드에 보여주는 글자 (없으면 "")
export const feeOptionsText = (options) => (options || []).join(", ");
