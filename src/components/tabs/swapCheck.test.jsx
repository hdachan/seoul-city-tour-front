// 🔁 지출 금액 · 인원이 바뀐 것 같은 줄: 규칙 · 저장 전 팝업 · 위 빨간 상자
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import GuideFormContent from "./GuideFormContent";
import { swapLevel, swapIssues, swapped } from "../../utils/swapCheck";

const ok = (data) => Promise.resolve({ data });
beforeAll(() => jest.useFakeTimers("modern").setSystemTime(new Date("2026-12-16T12:00:00+09:00")));
afterAll(() => jest.useRealTimers());

describe("규칙", () => {
  test("인원 100명 이상 + 금액 1,000원 미만 → 바뀐 것 같음", () => {
    expect(swapLevel({ expenseType: "남산 케이블카 입장료", amount: 1, headcount: 191500 })).toBe("swap");
    expect(swapLevel({ expenseType: "가이드&기사 식대", amount: "1", headcount: "13,000" })).toBe("swap");
  });
  test("인원만 많거나 돈처럼 생긴 인원 → 인원 확인", () => {
    expect(swapLevel({ expenseType: "경복궁 입장료", amount: 3000, headcount: 150 })).toBe("check");
    expect(swapLevel({ expenseType: "주차비", amount: 5000, headcount: 99 })).toBe(null);
  });
  test("보통 줄 · 북한책 · 0원은 안 봄", () => {
    expect(swapLevel({ expenseType: "경복궁 입장료", amount: 3000, headcount: 19 })).toBe(null);
    expect(swapLevel({ expenseType: "북한책", amount: 0, headcount: 300 })).toBe(null);
    expect(swapLevel({ expenseType: "기타", amount: 0, headcount: 500 })).toBe(null);
  });
  test("한 달 목록 · 바꾸기", () => {
    const list = swapIssues([
      { id: 2, date: "2026-12-20", expenseType: "a", amount: 1, headcount: 13000 },
      { id: 1, date: "2026-12-03", expenseType: "b", amount: 3000, headcount: 2 },
      { id: 3, date: "2026-12-01", expenseType: "c", amount: 2000, headcount: 300 },
    ]);
    expect(list.map((e) => [e.id, e.level])).toEqual([[3, "check"], [2, "swap"]]);
    expect(swapped({ amount: "1", headcount: "13000", memo: "x" })).toEqual({ amount: "13000", headcount: "1", memo: "x" });
  });
});

const makeApi = (expenses = []) => ({
  fetchTourNames: () => ok([{ id: 1, name: "투어 24번" }]),
  fetchExpenseCategories: () => ok([{ id: 1, name: "주차비", keywords: "" }]),
  fetchGuideLockStatus: () => ok({ locked: false }),
  fetchGuideRecords: () => ok([]),
  fetchGuideExpense: () => ok(expenses),
  fetchGuideDailyFee: () => ok([]),
  fetchGuideTourOptions: () => ok([]),
  fetchGuideDailyMemo: () => ok([]),
  addGuideExpense: jest.fn(() => ok({})),
});

async function fill(api, amount, people) {
  render(<GuideFormContent api={api} viewAs={{ username: "kim", name: "김가이드" }} initialDate="2026-12-15" />);
  fireEvent.click(await screen.findByText(/^지출 \(\d+건\)$/));
  fireEvent.click(screen.getByText(/＋ 지출 추가/));
  fireEvent.change(document.querySelector(".modal select"), { target: { value: "투어 24번" } });
  fireEvent.click(await screen.findByText("주차비"));
  document.querySelectorAll(".modal input[inputmode]").forEach((i) => fireEvent.change(i, { target: { value: amount } }));
  document.querySelectorAll(".modal input[type=number]").forEach((i) => fireEvent.change(i, { target: { value: people } }));
  fireEvent.click(document.querySelector(".modal button[type=submit]"));
}

test("1원 × 13000명 → 팝업, 바꿔서 저장하면 13000원 × 1명", async () => {
  const api = makeApi();
  await fill(api, "1", "13000");
  expect(await screen.findByText("🔁 금액과 인원이 바뀐 것 같아요")).toBeInTheDocument();
  expect(api.addGuideExpense).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText(/바꿔서 저장/));
  await waitFor(() => expect(api.addGuideExpense).toHaveBeenCalledTimes(1));
  expect(api.addGuideExpense.mock.calls[0][0]).toMatchObject({ expenseType: "주차비", amount: "13000", headcount: "1" });
});

test("그대로 저장 · 돌아가기 · 보통 줄은 팝업 없음", async () => {
  const api = makeApi();
  await fill(api, "1", "13000");
  fireEvent.click(await screen.findByText("돌아가기"));
  expect(api.addGuideExpense).not.toHaveBeenCalled();
  fireEvent.click(document.querySelector(".modal button[type=submit]"));
  fireEvent.click(await screen.findByText("그대로 저장"));
  await waitFor(() => expect(api.addGuideExpense).toHaveBeenCalledTimes(1));
  expect(api.addGuideExpense.mock.calls[0][0]).toMatchObject({ amount: "1", headcount: "13000" });
});

test("그 달에 바뀐 것 같은 지출이 있으면 위에 빨간 상자, 누르면 그날 지출로", async () => {
  const api = makeApi([
    { id: 7, date: "2026-12-10", tourName: "투어 24번", expenseType: "주차비", paymentType: "현금", amount: 1, headcount: 191500, totalAmount: 191500 },
  ]);
  render(<GuideFormContent api={api} viewAs={{ username: "kim", name: "김가이드" }} initialDate="2026-12-15" />);
  expect(await screen.findByText("확인할 지출이 1건 있어요")).toBeInTheDocument();
  fireEvent.click(screen.getAllByText("네, 고칠게요")[0]);
  expect(await screen.findByText("지출 (1건)")).toBeInTheDocument();
});

describe("✔ 맞아요 (확인함)", () => {
  test("확인한 줄은 상자에서 빠지고, 금액 · 인원을 안 바꾸면 다시 안 물어봄", () => {
    const { needsSwapCheck } = require("../../utils/swapCheck");
    const row = { id: 1, date: "2026-12-10", expenseType: "생수", amount: 500, headcount: 120, countChecked: true };
    expect(swapIssues([row])).toEqual([]);
    expect(needsSwapCheck({ amount: "500", headcount: "120" }, row)).toBe(null);
    expect(needsSwapCheck({ amount: "1", headcount: "120" }, row)).toBe("swap");
    expect(needsSwapCheck({ amount: "500", headcount: "120" }, null)).toBe("swap");
  });

  test("그대로 저장하면 확인함(countChecked)도 같이 저장", async () => {
    const api = makeApi();
    await fill(api, "1", "13000");
    fireEvent.click(await screen.findByText("그대로 저장"));
    await waitFor(() => expect(api.addGuideExpense).toHaveBeenCalledTimes(1));
    expect(api.addGuideExpense.mock.calls[0][0]).toMatchObject({ countChecked: true });
  });

  test("상자에서 [✔ 맞아요] → 확인 후 서버에 저장하고 다시 불러옴", async () => {
    const rows = [
      { id: 7, date: "2026-12-10", tourName: "투어 24번", expenseType: "생수", paymentType: "현금", amount: 500, headcount: 120, totalAmount: 60000 },
    ];
    const api = { ...makeApi(rows), checkGuideExpenseCount: jest.fn(() => ok({})) };
    const confirm = jest.spyOn(window, "confirm").mockReturnValue(true);
    render(<GuideFormContent api={api} viewAs={{ username: "kim", name: "김가이드" }} initialDate="2026-12-15" />);
    fireEvent.click(await screen.findByText("아니요, 맞게 적었어요"));
    await waitFor(() => expect(api.checkGuideExpenseCount).toHaveBeenCalledWith(7));
    confirm.mockRestore();
  });
});
