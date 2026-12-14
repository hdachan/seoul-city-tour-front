import { useEffect, useRef, useState } from "react";
import { wdLabel } from "./DayStatus";

// 📅 영업 정산 날짜 고르기 – 입력함(초록) · 휴무(노랑) · 미입력(빨강) · 잠김(회색)
//   기본 드롭다운은 휴대폰에서 글자색이 안 나와서 직접 만듦
//   잠긴 날은 회색 – 눌러서 조회만 되고 입력은 안 됨 (화면 쪽에서 막음)
const STATUS_TEXT = { done: "입력함", off: "휴무", missing: "미입력" };

function DayLine({ date, status, today, locked }) {
  const [, m, d] = date.split("-").map(Number);
  return (
    <>
      <span className="sl-day-date">
        <span>{m}월</span>
        <span className="sl-day-num">{d}일</span>
        <span>({wdLabel(date)})</span>
      </span>
      <span className={`sl-day-st is-${status}`}>{STATUS_TEXT[status] || ""}</span>
      <span className="sl-day-tag">{date === today ? "오늘" : locked && date < today ? "잠김" : ""}</span>
    </>
  );
}

export default function DayPicker({ dates, value, onChange, statusOf, lockedOf, today }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    // 고른 날이 목록 가운데 보이게
    const list = listRef.current;
    const cur = list?.querySelector('[aria-selected="true"]');
    if (cur) list.scrollTop = cur.offsetTop - list.clientHeight / 2 + cur.offsetHeight / 2;
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const line = (d) => <DayLine date={d} status={statusOf(d)} today={today} locked={lockedOf(d)} />;

  return (
    <div className="sl-day sl-grow" ref={ref}>
      <button
        type="button"
        className="sl-day-btn"
        data-date={value}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {line(value)}
        <span className="sl-day-arrow" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="sl-day-list" role="listbox" aria-label="날짜" ref={listRef}>
          {dates.map((d) => (
            <button
              key={d}
              type="button"
              role="option"
              aria-selected={d === value}
              data-date={d}
              className={lockedOf(d) ? "is-locked" : ""}
              onClick={() => {
                setOpen(false);
                onChange(d);
              }}
            >
              {line(d)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
