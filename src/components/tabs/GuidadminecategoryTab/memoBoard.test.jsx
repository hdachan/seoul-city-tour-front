// 📝 비고 모아보기: 모으기 · 묶기 · 자주 나온 단어 · 검색
import { render, screen, fireEvent, within } from "@testing-library/react";
import GuideStatsHub from "./GuideStatsHub";
import { groupByTour, isCandidate, memoEntries, monthsBack, topWords } from "./memoBoard";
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
  const groups = groupByTour(entries.filter((e) => e.kind === "지출"));
  expect(groups.map((g) => g.tour)).toEqual(["오후땅굴", "(투어 없음)"]);
  expect(groups[0]).toMatchObject({ count: 2, amount: 12000 });
  expect(groups[0].memos).toHaveLength(1);
  expect(groups[0].memos[0]).toMatchObject({ item: "기타", count: 2 });
  expect(groups[0].memos[0].uses[0]).toEqual({ date: "2026-12-02", guide: "김가이드" });
  expect(entries.find((e) => e.kind === "수입").amount).toBeNull();
  expect(["기타", "(항목 없음)", "dmz입장료"].map((item) => isCandidate({ kind: "지출", item }))).toEqual([true, true, false]);
  expect(topWords(entries)).toEqual([["외부기사님", 2], ["주차비", 2]]);
});

test("최근 달은 해를 넘어감", () => {
  expect(monthsBack(2027, 1, 3)).toEqual([{ year: 2026, month: 11 }, { year: 2026, month: 12 }, { year: 2027, month: 1 }]);
});

test("화면: 지출 · 수입 따로, 투어마다 상자, 글이 바로 보임", async () => {
  const empty = { guides: [], incomes: [], expenses: [], dailyFees: [], dailyMemos: [] };
  const more = Array.from({ length: 7 }, (_, i) => ({
    id: 10 + i, guideUsername: "kim", date: "2026-12-09", tourName: "DMZ하프", expenseType: "dmz입장료", memo: `메모 ${i}`, totalAmount: 1000,
  }));
  let n = 0;
  fetchAdminDetailStats.mockImplementation(() => Promise.resolve({ data: empty }));
  fetchAdminOptionStats.mockImplementation(() => Promise.resolve({ data: [{ name: "기타", details: [{ name: "우산 대여" }] }] }));
  render(<GuideStatsHub />);
  fetchAdminDetailStats.mockImplementation(() =>
    Promise.resolve({ data: n++ === 0 ? { ...data, expenses: [...data.expenses, ...more] } : empty }),
  );
  fireEvent.click(screen.getByText("비고 모아보기"));

  // 지출: 투어 상자 안에 글이 바로 보이고 수입 글은 안 섞임
  const box = await screen.findByRole("region", { name: "오후땅굴" });
  expect(n).toBe(3);
  expect(within(box).getByText("외부기사님 주차비")).toBeInTheDocument();
  expect(within(box).getByText("12,000원", { selector: ".mb-box-head *" })).toBeInTheDocument();
  expect(screen.queryByText("늦게 도착")).toBeNull();

  // 5줄까지만, 더 보기
  const dmz = screen.getByRole("region", { name: "DMZ하프" });
  expect(within(dmz).getAllByText(/^메모/)).toHaveLength(5);
  fireEvent.click(within(dmz).getByText("더 보기 (2줄)"));
  expect(within(dmz).getAllByText(/^메모/)).toHaveLength(7);

  // 새 카테고리 후보만
  fireEvent.click(screen.getByLabelText(/항목 없음 · 기타만 보기/));
  expect(screen.queryByRole("region", { name: "DMZ하프" })).toBeNull();
  expect(screen.getByText("가이드 식비")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "주차비 2" }));
  expect(screen.queryByText("가이드 식비")).toBeNull();

  // 수입 탭: 투어를 골라 보기, 검색은 비워짐
  fireEvent.click(screen.getByRole("tab", { name: "수입 2" }));
  const tour24 = screen.getByRole("region", { name: "투어 24번" });
  expect(within(tour24).getByText("늦게 도착")).toBeInTheDocument();
  expect(within(tour24).getByText("우산 대여")).toBeInTheDocument();
  expect(screen.queryByText("외부기사님 주차비")).toBeNull();

  fetchAdminDetailStats.mockImplementation(() => Promise.reject(new Error("x")));
  fireEvent.change(screen.getByLabelText("기간"), { target: { value: "6" } });
  expect(await screen.findByText(/불러오지 못했습니다/)).toBeInTheDocument();
});
