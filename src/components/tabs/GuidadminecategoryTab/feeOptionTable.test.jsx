// 💵 일비옵션별: 옵션마다 건수 · 가이드 수 · 금액, 기타는 적은 내용별, 옵션 없음, 누르면 내역
import { render, screen, fireEvent } from "@testing-library/react";
import FeeOptionTable from "./FeeOptionTable";
import { feeOptionStats, feeTotal } from "./feeOptionStats";

const data = {
  guides: [{ username: "kim", name: "김가이드" }, { username: "lee", name: "이가이드" }],
  dailyFees: [
    { guideUsername: "kim", date: "2026-12-03", amount: 150000, options: ["야간"] },
    { guideUsername: "lee", date: "2026-12-05", amount: 100000, options: ["야간", "기타: 공항 픽업"] },
    { guideUsername: "kim", date: "2026-12-07", amount: 80000, options: ["기타: 공항 픽업"] },
    { guideUsername: "lee", date: "2026-12-09", amount: 50000, options: [] },
  ],
};

test("옵션별로 묶고, 여러 개 고른 일비는 옵션마다 셈", () => {
  const list = feeOptionStats(data);
  expect(list.map((g) => g.name)).toEqual(["야간", "기타", "옵션 없음"]);
  expect(list[0]).toMatchObject({ count: 2, guideCount: 2, amount: 250000 });
  expect(list[1]).toMatchObject({ count: 2, amount: 180000 });
  expect(list[1].details).toEqual([expect.objectContaining({ name: "공항 픽업", count: 2 })]);
  expect(list[2]).toMatchObject({ count: 1, amount: 50000 });
  expect(feeTotal(data)).toBe(380000);
});

test("표: 누르면 날짜 · 가이드 내역, 기타는 적은 내용 → 내역", () => {
  render(<FeeOptionTable data={data} />);
  expect(screen.getByText("💵 일비옵션별")).toBeInTheDocument();
  expect(screen.getByText("380,000")).toBeInTheDocument(); // 실제 일비 합계
  expect(screen.queryByText("12/3 (목)")).toBeNull();
  fireEvent.click(screen.getByText(/야간/));
  expect(screen.getByText("12/3 (목)")).toBeInTheDocument();
  expect(screen.getAllByText("김가이드").length).toBe(1);
  fireEvent.click(screen.getByText(/▶ 기타/));
  fireEvent.click(screen.getByRole("button", { name: /└ 공항 픽업/ }));
  expect(screen.getByText("12/7 (월)")).toBeInTheDocument();
});

test("자료가 없으면 안내", () => {
  const { rerender } = render(<FeeOptionTable data={null} />);
  expect(screen.getByText("일비옵션 내역을 불러오지 못했어요.")).toBeInTheDocument();
  rerender(<FeeOptionTable data={{ guides: [], dailyFees: [] }} />);
  expect(screen.getByText("이번 달 일비 기록이 없어요.")).toBeInTheDocument();
});
