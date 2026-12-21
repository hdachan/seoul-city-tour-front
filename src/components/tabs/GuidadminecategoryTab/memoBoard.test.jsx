// 📝 비고 모아보기: 모으기 · 묶기 · 자주 나온 단어 · 검색
import { render, screen, fireEvent } from "@testing-library/react";
import GuideStatsHub from "./GuideStatsHub";
import { groupEntries, memoEntries, monthsBack, topWords } from "./memoBoard";
import { fetchAdminDetailStats, fetchAdminOptionStats } from "../../../api/auth";

jest.mock("../../../api/auth");

const data = {
  guides: [{ username: "kim", name: "김가이드" }],
  expenses: [
    { id: 1, guideUsername: "kim", date: "2026-12-01", tourName: "오후땅굴", expenseType: "기타", memo: "외부기사님 주차비", totalAmount: 5000 },
    { id: 2, guideUsername: "kim", date: "2026-12-02", tourName: "오후땅굴", expenseType: "기타", memo: "외부기사님  주차비", totalAmount: 7000 },
    { id: 3, guideUsername: "kim", date: "2026-12-03", tourName: "", expenseType: "", memo: "가이드 식비", totalAmount: 10000 },
    { id: 4, guideUsername: "kim", date: "2026-12-03", tourName: "오후땅굴", expenseType: "dmz입장료", memo: "", totalAmount: 1 },
  ],
  incomes: [
    { id: 1, guideUsername: "kim", date: "2026-12-01", tourName: "투어 24번", note: "", memo: "늦게 도착", totalAmount: 99999,
      options: [{ optionName: "점심", amount: 1 }, { optionName: "우산 대여", amount: 3000 }] },
  ],
  dailyFees: [{ id: 1, guideUsername: "kim", date: "2026-12-01", amount: 50000, options: ["야간", "기타: 공항 대기"] }],
  dailyMemos: [{ guideUsername: "kim", date: "2026-12-05", memo: "두 팀 합침" }],
};
const custom = new Set(["우산 대여"]);

test("직접 적은 글만 모으고, 같은 글은 한 줄로", () => {
  const entries = memoEntries(data, custom);
  expect(entries.map((e) => e.kind).sort()).toEqual(["수입", "옵션 기타", "일비 기타", "지출", "지출", "지출", "하루 비고"].sort());
  const [first] = groupEntries(entries);
  expect(first).toMatchObject({ kind: "지출", tour: "오후땅굴", item: "기타", count: 2, amount: 12000 });
  expect(first.memos).toHaveLength(1);
  expect(first.memos[0].uses[0]).toEqual({ date: "2026-12-02", guide: "김가이드" });
  expect(groupEntries(entries).find((g) => g.item === "(항목 없음)")).toMatchObject({ tour: "(투어 없음)", count: 1 });
  expect(groupEntries(entries).find((g) => g.kind === "수입").amount).toBeNull();
  expect(topWords(entries)).toEqual([["외부기사님", 2], ["주차비", 2]]);
});

test("최근 달은 해를 넘어감", () => {
  expect(monthsBack(2027, 1, 3)).toEqual([{ year: 2026, month: 11 }, { year: 2026, month: 12 }, { year: 2027, month: 1 }]);
});

test("화면: 기본 3개월, 펼치기 · 단어 누르면 찾기 · 불러오기 실패 안내", async () => {
  const empty = { guides: [], incomes: [], expenses: [], dailyFees: [], dailyMemos: [] };
  let n = 0;
  fetchAdminDetailStats.mockImplementation(() => Promise.resolve({ data: empty }));
  fetchAdminOptionStats.mockImplementation(() => Promise.resolve({ data: [{ name: "기타", details: [{ name: "우산 대여" }] }] }));
  render(<GuideStatsHub />);
  fetchAdminDetailStats.mockImplementation(() => Promise.resolve({ data: n++ === 0 ? data : empty }));
  fireEvent.click(screen.getByText("비고 모아보기"));
  expect(await screen.findByText(/적은 글 7건 · 지출 22,000원/)).toBeInTheDocument();
  expect(n).toBe(3);
  expect(screen.queryByText("가이드 식비")).toBeNull();
  fireEvent.click(screen.getByText("(항목 없음)"));
  expect(screen.getByText("가이드 식비")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "주차비 2" }));
  expect(screen.getByText(/"주차비" 2건 · 지출 12,000원/)).toBeInTheDocument();
  expect(screen.getByText("외부기사님 주차비")).toBeInTheDocument();
  fetchAdminDetailStats.mockImplementation(() => Promise.reject(new Error("x")));
  fireEvent.change(screen.getByLabelText("기간"), { target: { value: "6" } });
  expect(await screen.findByText(/불러오지 못했습니다/)).toBeInTheDocument();
});
