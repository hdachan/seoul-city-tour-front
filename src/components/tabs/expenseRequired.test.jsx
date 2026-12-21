// 💸 지출: 투어 · 항목을 안 고르면 저장되지 않음
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import GuideFormContent from "./GuideFormContent";
import { expenseRequiredError } from "../../utils/expenseUnit";

const ok = (data) => Promise.resolve({ data });
beforeAll(() => jest.useFakeTimers("modern").setSystemTime(new Date("2026-12-16T12:00:00+09:00")));
afterAll(() => jest.useRealTimers());

test("투어 → 항목 → 저장", async () => {
  const api = {
    fetchTourNames: () => ok([{ id: 1, name: "오후땅굴" }]),
    fetchExpenseCategories: () => ok([{ id: 1, name: "dmz입장료" }]),
    fetchGuideLockStatus: () => ok({ locked: false }),
    fetchGuideRecords: () => ok([]),
    fetchGuideExpense: () => ok([]),
    fetchGuideDailyFee: () => ok([]),
    fetchGuideTourOptions: () => ok([]),
    fetchGuideDailyMemo: () => ok([]),
    addGuideExpense: jest.fn(() => ok({})),
  };
  render(<GuideFormContent api={api} viewAs={{ username: "kim", name: "김가이드" }} initialDate="2026-12-15" />);
  fireEvent.click(await screen.findByText("지출 (0건)"));
  fireEvent.click(screen.getByText(/＋ 지출 추가/));
  document.querySelectorAll(".modal input[inputmode]").forEach((i) => fireEvent.change(i, { target: { value: "5" } }));
  document.querySelectorAll(".modal input[type=number]").forEach((i) => fireEvent.change(i, { target: { value: "1" } }));
  const submit = () => fireEvent.click(document.querySelector(".modal button[type=submit]"));
  submit();
  expect((await screen.findAllByText(/투어를 선택해주세요/)).length).toBeGreaterThan(0);
  fireEvent.change(document.querySelector(".modal select"), { target: { value: "오후땅굴" } });
  await screen.findByText("dmz입장료");
  submit();
  expect((await screen.findAllByText(/지출 항목을 선택해주세요/)).length).toBeGreaterThan(0);
  expect(api.addGuideExpense).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("dmz입장료"));
  submit();
  await waitFor(() => expect(api.addGuideExpense).toHaveBeenCalledTimes(1));
  expect(api.addGuideExpense.mock.calls[0][0]).toMatchObject({ tourName: "오후땅굴", expenseType: "dmz입장료" });
});

test("둘 다 고르면 통과", () => {
  expect(expenseRequiredError({ tourName: "", expenseType: "" })).toMatch(/투어/);
  expect(expenseRequiredError({ tourName: "A", expenseType: "" })).toMatch(/항목/);
  expect(expenseRequiredError({ tourName: "A", expenseType: "기타" })).toBeNull();
});
