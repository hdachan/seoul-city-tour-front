// 💡 "기타"로 적었는데 이미 있는 항목과 맞을 때 띄우는 팝업
import "./ExpenseSuggestModal.css";

// 고르면 그 항목으로 저장, "기타로 그대로 저장"이면 그대로, 닫기면 지출 창으로 돌아감
export default function ExpenseSuggestModal({ memo, matches, onPick, onKeep, onClose }) {
  if (!matches || matches.length === 0) return null;
  return (
    <div className="es-bg" onClick={onClose}>
      <div
        className="es-box expense-suggest"
        role="dialog"
        aria-label="지출 항목 추천"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="es-title">💡 이미 있는 항목이에요</h3>
        <p className="es-text">
          비고: <b>{memo}</b>
          <br />
          찾은 말: <b>{matches.map((m) => m.word).join(", ")}</b>
          <br />
          아래 항목으로 저장할까요? 비고 글은 그대로 남아요.
        </p>
        <div className="es-picks">
          {matches.map((m) => (
            <button key={m.name} type="button" className="btn-primary" onClick={() => onPick(m.name)}>
              "{m.name}" 항목으로 저장
            </button>
          ))}
        </div>
        <div className="es-btns">
          <button type="button" className="btn-outline" onClick={onClose}>
            돌아가기
          </button>
          <button type="button" className="btn-outline" onClick={onKeep}>
            기타로 그대로 저장
          </button>
        </div>
      </div>
    </div>
  );
}
