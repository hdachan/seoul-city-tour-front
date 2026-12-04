import { withComma, onlyDigits } from "./moneyText";

test("쉼표 찍기 · 숫자만 남기기", () => {
  expect(withComma("70000")).toBe("70,000");
  expect(withComma("")).toBe("");
  expect(withComma("007")).toBe("7");
  expect(onlyDigits("70,000원")).toBe("70000");
});
