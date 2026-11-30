// 요청사항 공용 값

export const STATUS = {
  SENT: { label: "안 읽음", className: "is-sent" },
  READ: { label: "확인", className: "is-read" },
  DONE: { label: "완료", className: "is-done" },
};

// "2026-10-28T09:05:12.123" → "10/28 09:05"
export const fmtDateTime = (s) => {
  if (!s) return "";
  const [d, t = ""] = s.split("T");
  const [, m, dd] = d.split("-");
  return `${m}/${dd} ${t.slice(0, 5)}`;
};

export const ROLE_LABEL = { ROLE_SALES: "영업", ROLE_GUIDE: "가이드" };

// 📢 공지인지 (예전 기록은 type 이 없음 = ✉️ 요청)
export const isNotice = (r) => r?.type === "NOTICE";

// 받는 사람 역할 → 영업 / 가이드 / 기타
export const roleGroup = (role) => ROLE_LABEL[role] || "기타";
