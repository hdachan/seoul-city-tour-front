import client from "./client";

// 📜 변경 기록 · 🔐 접근 시도 (개발자만)
//   kind: "CHANGE" | "ACCESS", who: 아이디 (가이드 · 한 사람), type: 수입 / 지출 / 일비 / 잠금 / 계정
export const fetchAuditLogs = ({ kind, year, month, who, type }) =>
  client.get("/dev/audit", { params: { kind, year, month, who: who || undefined, type: type || undefined } });
