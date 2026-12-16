import { useLayoutEffect, useRef, useState } from "react";
import "./DayMemo.css";

const MAX = 500;

// 📝 하루 비고 – 그날 전체에 대한 글 하나 (수입 · 지출 한 건마다 있는 비고와 다름)
//   memo: 저장된 글 ("" = 없음) / canEdit: 쓰기 가능한 날인지 / onSave(글): 저장 (빈 글 = 지우기)
//   날짜 · 사람이 바뀌면 부르는 쪽에서 key 를 바꿔 새로 그림
export default function DayMemo({ memo, canEdit, onSave }) {
  const [draft, setDraft] = useState(null); // null = 보는 중, 글자 = 쓰는 중
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false); // 긴 글 펼침
  const [long, setLong] = useState(false);
  const textRef = useRef(null);

  // 3줄을 넘으면 [더보기]
  useLayoutEffect(() => {
    const el = textRef.current;
    if (el && !open) setLong(el.scrollHeight > el.clientHeight + 1);
  }, [memo, open, draft]);

  const start = () => {
    setError("");
    setDraft(memo);
  };
  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await onSave(draft.trim());
      setDraft(null);
      setOpen(false);
    } catch (err) {
      setError(err.response?.data?.error || "저장하지 못했습니다. 다시 눌러주세요.");
    } finally {
      setSaving(false);
    }
  };

  if (draft !== null && canEdit) {
    return (
      <div className="dm editing">
        <div className="dm-head">📝 비고</div>
        <div className="dm-body">
          <textarea
            className="dm-input"
            aria-label="비고"
            autoFocus
            maxLength={MAX}
            placeholder="그날 있었던 일을 적어주세요"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <div className="dm-count">
            {draft.length} / {MAX}자
          </div>
          {error && <div className="dm-err">⚠ {error}</div>}
          <div className="dm-btns">
            <button type="button" disabled={saving} onClick={() => setDraft(null)}>
              취소
            </button>
            <button type="button" className="dm-save" disabled={saving} onClick={save}>
              {saving ? "저장 중…" : "저장"}
            </button>
          </div>
        </div>
      </div>
    );
  }
  if (!memo) {
    return canEdit ? (
      <button type="button" className="dm-add" onClick={start}>
        ＋ 비고 쓰기
      </button>
    ) : null;
  }
  return (
    <div className="dm">
      <div className="dm-head">
        📝 비고
        {canEdit && (
          <button type="button" aria-label="비고 수정" onClick={start}>
            수정
          </button>
        )}
      </div>
      <div className="dm-body">
        <div ref={textRef} className={`dm-text${open ? "" : " clamp"}`}>
          {memo}
        </div>
        {long && (
          <button type="button" className="dm-more" onClick={() => setOpen(!open)}>
            {open ? "접기 ▴" : "더보기 ▾"}
          </button>
        )}
      </div>
    </div>
  );
}
