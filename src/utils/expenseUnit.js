// 지출 항목별 수량 단위 (가이드 정산 · 가이드 정산관리 공용)
// "북한책" 항목만 인원 대신 권수로 보여줌. 저장은 그대로 headcount 칸 (금액 × 권수 = 합계)
export const isBookExpense = (expenseType) => expenseType === "북한책";

// "명" 또는 "권"
export const expenseUnit = (expenseType) => (isBookExpense(expenseType) ? "권" : "명");

// 입력창 칸 이름
export const expenseAmountLabel = (expenseType) =>
  isBookExpense(expenseType) ? "금액 (1권)" : "금액 (1인)";
export const expenseCountLabel = (expenseType) =>
  isBookExpense(expenseType) ? "권수" : "인원";

// 투어 · 항목은 필수 (항목은 투어를 골라야 나옴). 빠졌으면 안내 문구, 없으면 null
export const expenseRequiredError = (form) => {
  if (!form.tourName) return "투어를 선택해주세요.";
  if (!form.expenseType) return "지출 항목을 선택해주세요. 맞는 항목이 없으면 기타를 고르고 비고에 적어주세요.";
  return null;
};

// "기타" 지출: 어느 투어든 항목 맨 끝에 항상 나오고, 고르면 비고가 필수
export const ETC_EXPENSE = "기타";
export const isEtcExpense = (expenseType) => expenseType === ETC_EXPENSE;
export const withEtcExpense = (names) =>
  names.includes(ETC_EXPENSE) ? names : [...names, ETC_EXPENSE];
