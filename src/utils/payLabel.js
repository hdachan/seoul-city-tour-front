// 가이드 수입 결제유형 – 화면에 보이는 글자 (DB 값은 그대로)
//   그외-교차 → 교차, (예전) 그외-현금 → 현금, 그외-카드 → 카드
//   새로 저장할 때도 교차는 "그외-교차" 로 저장 (서버 · 통계 계산 그대로)
export const CROSS = "그외-교차";
const LABEL = { "그외-교차": "교차", "그외-현금": "현금", "그외-카드": "카드" };
export const payLabel = (p) => LABEL[p] || p;

// 결제유형 버튼: 현금 / 카드 / 교차 / 완불
export const PAY_BUTTONS = ["현금", "카드", "교차", "완불"];
export const payButtonValue = (p) => (p === CROSS ? "교차" : p);
export const payFromButton = (v) => (v === "교차" ? CROSS : v);
