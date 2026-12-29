// 🔁 지출 금액 · 인원이 바뀐 것 같은 줄 찾기 (화면 없이 테스트 가능)
//  1원 × 191,500명 처럼 적어도 합계는 같아서 돈은 맞지만, 인원 · 단가 통계가 틀어짐
//  "swap"  🔴 바뀐 것 같음 : 인원 100명 이상 + 금액 1,000원 미만
//  "check" 🟠 인원 확인    : 인원 100명 이상, 또는 인원이 1000 이상이면서 00으로 끝남 (돈처럼 생김)
//  북한책(권수만 · 0원)과 금액 0원 줄은 안 봄
export const MAX_PEOPLE = 100;
const num = (v) => Number(String(v ?? "").replace(/,/g, "")) || 0;

export function swapLevel(e) {
  if (!e || String(e.expenseType || "").trim() === "북한책") return null;
  const amount = num(e.amount);
  const people = num(e.headcount);
  if (amount <= 0) return null;
  if (people >= MAX_PEOPLE && amount < 1000) return "swap";
  if (people >= MAX_PEOPLE || (people >= 1000 && people % 100 === 0)) return "check";
  return null;
}

// "맞아요" 한 줄인데 금액 · 인원을 안 바꿨으면 다시 안 물어봄
const keptChecked = (form, row) =>
  !!row?.countChecked && num(form?.amount) === num(row.amount) && num(form?.headcount) === num(row.headcount);
// 저장 전 · 적는 중에 물어볼지 (row: 수정 중인 원래 지출, 추가면 null)
export const needsSwapCheck = (form, row = null) => (keptChecked(form, row) ? null : swapLevel(form));

// 한 달 지출 → 확인할 줄 [{ ...지출, level }] (날짜 순, "맞아요" 한 줄은 뺌)
export const swapIssues = (expenses = []) =>
  expenses
    .filter((e) => !e.countChecked)
    .map((e) => ({ ...e, level: swapLevel(e) }))
    .filter((e) => e.level)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));

// 금액 ↔ 인원 바꾸기 (저장 전 팝업에서 [바꿔서 저장])
export const swapped = (form) => ({ ...form, amount: form.headcount, headcount: form.amount });
