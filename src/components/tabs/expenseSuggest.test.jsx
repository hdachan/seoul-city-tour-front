// 💡 기타로 적었는데 이미 있는 항목과 맞으면 저장 전에 물어봄
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import GuideFormContent from "./GuideFormContent";
import { suggestExpenseCategories, splitKeywords, normalizeWord } from "../../utils/expenseSuggest";

const ok = (data) => Promise.resolve({ data });
beforeAll(() => jest.useFakeTimers("modern").setSystemTime(new Date("2026-12-16T12:00:00+09:00")));
afterAll(() => jest.useRealTimers());

const CATS = [
  { id: 1, name: "가이드&기사 식대", keywords: "식대, 식비, 점심, 저녁" },
  { id: 2, name: "남산 케이블카 입장료", keywords: "" },
  { id: 3, name: "북한책", keywords: "책" },
];

describe("찾기 규칙", () => {
  test("찾는 말이 들어 있으면 추천 (띄어쓰기 무시)", () => {
    expect(suggestExpenseCategories("가이드 점심 식비", CATS)).toEqual([
      { name: "가이드&기사 식대", word: "식비" },
    ]);
    expect(suggestExpenseCategories("가이드식대", CATS)[0].name).toBe("가이드&기사 식대");
  });
  test("항목 이름 자체도 찾음", () => {
    expect(suggestExpenseCategories("남산케이블카 입장료 5명", CATS)).toEqual([
      { name: "남산 케이블카 입장료", word: "남산 케이블카 입장료" },
    ]);
  });
  test("안 맞으면 빈 목록 · 북한책과 기타는 추천 안 함", () => {
    expect(suggestExpenseCategories("남산골 주차비", CATS)).toEqual([]);
    expect(suggestExpenseCategories("책 2권", CATS)).toEqual([]);
    expect(suggestExpenseCategories("기타", [{ id: 9, name: "기타" }])).toEqual([]);
    expect(suggestExpenseCategories("", CATS)).toEqual([]);
  });
  test("쉼표 · 줄바꿈으로 나누고 중복 제거", () => {
    expect(splitKeywords("식대, 식비\n식대,, ")).toEqual(["식대", "식비"]);
    expect(normalizeWord("Gaide & 식대!")).toBe("gaide식대");
  });
});

const makeApi = () => ({
  fetchTourNames: () => ok([{ id: 1, name: "투어 24번" }]),
  fetchExpenseCategories: () => ok(CATS),
  fetchGuideLockStatus: () => ok({ locked: false }),
  fetchGuideRecords: () => ok([]),
  fetchGuideExpense: () => ok([]),
  fetchGuideDailyFee: () => ok([]),
  fetchGuideTourOptions: () => ok([]),
  fetchGuideDailyMemo: () => ok([]),
  addGuideExpense: jest.fn(() => ok({})),
});

async function fillEtc(api, memo) {
  render(<GuideFormContent api={api} viewAs={{ username: "kim", name: "김가이드" }} initialDate="2026-12-15" />);
  fireEvent.click(await screen.findByText("지출 (0건)"));
  fireEvent.click(screen.getByText(/＋ 지출 추가/));
  fireEvent.change(document.querySelector(".modal select"), { target: { value: "투어 24번" } });
  fireEvent.click(await screen.findByText("기타"));
  document.querySelectorAll(".modal input[inputmode]").forEach((i) => fireEvent.change(i, { target: { value: "10000" } }));
  document.querySelectorAll(".modal input[type=number]").forEach((i) => fireEvent.change(i, { target: { value: "1" } }));
  fireEvent.change(screen.getByPlaceholderText(/무엇에 쓴 돈인지/), { target: { value: memo } });
  fireEvent.click(document.querySelector(".modal button[type=submit]"));
}

test("기타 + '가이드 식대' → 팝업에서 항목 고르면 그 항목으로 저장", async () => {
  const api = makeApi();
  await fillEtc(api, "가이드 식대");
  expect(await screen.findByText("💡 이미 있는 항목이에요")).toBeInTheDocument();
  expect(api.addGuideExpense).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('"가이드&기사 식대" 항목으로 저장'));
  await waitFor(() => expect(api.addGuideExpense).toHaveBeenCalledTimes(1));
  expect(api.addGuideExpense.mock.calls[0][0]).toMatchObject({
    expenseType: "가이드&기사 식대",
    memo: "가이드 식대",
  });
});

test("기타로 그대로 저장을 누르면 기타 그대로", async () => {
  const api = makeApi();
  await fillEtc(api, "기사님 저녁");
  fireEvent.click(await screen.findByText("기타로 그대로 저장"));
  await waitFor(() => expect(api.addGuideExpense).toHaveBeenCalledTimes(1));
  expect(api.addGuideExpense.mock.calls[0][0]).toMatchObject({ expenseType: "기타", memo: "기사님 저녁" });
});

test("돌아가기는 저장 안 함 · 안 맞는 비고는 팝업 없이 저장", async () => {
  const api = makeApi();
  await fillEtc(api, "점심");
  fireEvent.click(await screen.findByText("돌아가기"));
  expect(screen.queryByText("💡 이미 있는 항목이에요")).not.toBeInTheDocument();
  expect(api.addGuideExpense).not.toHaveBeenCalled();
  fireEvent.change(screen.getByPlaceholderText(/무엇에 쓴 돈인지/), { target: { value: "남산골 주차비" } });
  fireEvent.click(document.querySelector(".modal button[type=submit]"));
  await waitFor(() => expect(api.addGuideExpense).toHaveBeenCalledTimes(1));
  expect(screen.queryByText("💡 이미 있는 항목이에요")).not.toBeInTheDocument();
  expect(api.addGuideExpense.mock.calls[0][0]).toMatchObject({ expenseType: "기타" });
});
