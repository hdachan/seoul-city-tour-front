import {
  isBookExpense,
  expenseUnit,
  expenseAmountLabel,
  expenseCountLabel,
} from "./expenseUnit";

test("북한책만 권수로", () => {
  expect(isBookExpense("북한책")).toBe(true);
  expect(expenseUnit("북한책")).toBe("권");
  expect(expenseAmountLabel("북한책")).toBe("금액 (1권)");
  expect(expenseCountLabel("북한책")).toBe("권수");
});

test("다른 항목은 그대로 인원", () => {
  for (const t of ["북한관 입장료", "dmz입장료", "책", "DMZ책", "", undefined]) {
    expect(isBookExpense(t)).toBe(false);
    expect(expenseUnit(t)).toBe("명");
    expect(expenseAmountLabel(t)).toBe("금액 (1인)");
    expect(expenseCountLabel(t)).toBe("인원");
  }
});

test("기타 지출: 항목 끝에 한 번만 붙음", () => {
  const { withEtcExpense, isEtcExpense } = require("./expenseUnit");
  expect(withEtcExpense(["입장료"])).toEqual(["입장료", "기타"]);
  expect(withEtcExpense(["기타", "입장료"])).toEqual(["기타", "입장료"]);
  expect(withEtcExpense([])).toEqual(["기타"]);
  expect(isEtcExpense("기타")).toBe(true);
  expect(isEtcExpense("입장료")).toBe(false);
});
