// 🔁 금액·인원 확인 탭: 아직 확인 안 함 / 맞아요 한 것 (누가 · 언제) / 인원 많음
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SwapCheckTab, { swapGroups } from "./SwapCheckTab";
import * as api from "../../../api/auth";

jest.mock("../../../api/auth", () => ({
  fetchAdminDetailStats: jest.fn(),
  checkAdminExpenseCount: jest.fn(() => Promise.resolve({ data: {} })),
}));

const data = {
  guides: [{ username: "kim", name: "김가이드" }, { username: "lee", name: "이가이드" }],
  expenses: [
    { id: 1, guideUsername: "kim", date: "2026-12-20", expenseType: "남산 케이블카 입장료", amount: 1, headcount: 191500, totalAmount: 191500 },
    { id: 2, guideUsername: "lee", date: "2026-12-16", expenseType: "생수", amount: 500, headcount: 120, totalAmount: 60000, countChecked: true, countCheckedBy: "lee", countCheckedAt: "2026-12-29T15:40:00" },
    { id: 3, guideUsername: "lee", date: "2026-12-10", expenseType: "주차비", amount: 5000, headcount: 120, totalAmount: 600000 },
    { id: 4, guideUsername: "kim", date: "2026-12-03", expenseType: "경복궁 입장료", amount: 3000, headcount: 19, totalAmount: 57000 },
  ],
};

test("세 묶음으로 나눔", () => {
  const g = swapGroups(data);
  expect(g.open.map((e) => e.id)).toEqual([1]);
  expect(g.checked.map((e) => e.id)).toEqual([2]);
  expect(g.many.map((e) => e.id)).toEqual([3]);
});

test("화면: 누가 · 언제 맞아요 했는지, 열기 · 맞아요 버튼", async () => {
  api.fetchAdminDetailStats.mockResolvedValue({ data });
  const onOpen = jest.fn();
  jest.spyOn(window, "confirm").mockReturnValue(true);
  render(<SwapCheckTab year={2026} month={12} onOpen={onOpen} />);
  expect(await screen.findByText("🔴 아직 확인 안 함")).toBeInTheDocument();
  expect(screen.getByText(/✔ 이가이드/)).toBeInTheDocument();
  expect(screen.getByText("12/29 15:40")).toBeInTheDocument();
  fireEvent.click(screen.getAllByText("열기")[0]);
  expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 1, guideName: "김가이드" }));
  fireEvent.click(screen.getAllByText("✔ 맞게 적음")[0]);
  await waitFor(() => expect(api.checkAdminExpenseCount).toHaveBeenCalledWith(1));
});
