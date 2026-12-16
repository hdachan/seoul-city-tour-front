import { render, screen, fireEvent } from "@testing-library/react";
import OptionStatsTable from "./OptionStatsTable";

const rows = [
  { name: "케이블카", count: 3, cash: 20000, card: 40000, total: 60000 },
  {
    name: "기타",
    count: 3,
    cash: 15000,
    card: 10000,
    total: 25000,
    details: [
      { name: "우산", count: 1, cash: 11000, card: 10000, total: 21000 },
      { name: "콜라", count: 2, cash: 4000, card: 0, total: 4000 },
    ],
  },
];

test("옵션별 합계, 기타는 누르면 적은 이름이 펼쳐짐", () => {
  render(<OptionStatsTable rows={rows} />);
  expect(screen.getByText("케이블카")).toBeInTheDocument();
  expect(screen.getByText("85,000")).toBeInTheDocument(); // 전체 합계
  expect(screen.getByText("6건")).toBeInTheDocument();
  expect(screen.queryByText("└ 콜라")).toBeNull();
  fireEvent.click(screen.getByText(/기타/));
  expect(screen.getByText("└ 콜라")).toBeInTheDocument();
  expect(screen.getByText("└ 우산")).toBeInTheDocument();
  fireEvent.click(screen.getByText(/기타/));
  expect(screen.queryByText("└ 콜라")).toBeNull();
});

const inc = (id, guideUsername, date, rep, optionName, cash, card) => ({
  id, guideUsername, date, representativeName: rep, tourName: "남이섬투어",
  options: [{ optionName, cashAmount: cash, cardAmount: card, paymentType: cash && card ? "교차" : cash ? "현금" : "카드" }],
});
const detail = {
  guides: [{ username: "kim", name: "김가이드" }, { username: "lee", name: "이가이드" }],
  incomes: [
    inc(3, "lee", "2026-12-09", "CHEN", "케이블카", 10000, 30000),
    inc(1, "kim", "2026-12-03", "TANAKA", "케이블카", 10000, 0),
    inc(2, "lee", "2026-12-01", "WANG", "케이블카", 0, 10000),
    inc(4, "kim", "2026-12-05", "SATO", "우산", 11000, 10000),
  ],
};

test("옵션을 누르면 가이드별 (금액 큰 순) · 날짜순 내역, 다시 누르거나 닫기로 닫힘", () => {
  const { container } = render(<OptionStatsTable rows={rows} detail={detail} />);
  fireEvent.click(screen.getByText("케이블카"));
  expect(container.querySelector(".ost-sum").textContent).toBe("가이드 2명 · 3건 · 합계 60,000원");
  expect([...container.querySelectorAll(".gds-group-head")].map((x) => x.textContent)).toEqual([
    "이가이드2건현금 10,000카드 40,000",
    "김가이드1건현금 10,000",
  ]);
  expect([...container.querySelectorAll(".gds-group-row")].map((x) => x.textContent)).toEqual([
    "12/1 (화)WANG 남이섬투어카드 10,000",
    "12/9 (수)CHEN 남이섬투어현금 10,000카드 30,000",
    "12/3 (목)TANAKA 남이섬투어현금 10,000",
  ]);
  fireEvent.click(screen.getByText("닫기"));
  expect(container.querySelector(".ost-detail")).toBeNull();

  // 기타는 펼친 뒤 적은 이름을 누름
  fireEvent.click(screen.getByText(/기타/));
  expect(container.querySelector(".ost-detail")).toBeNull();
  fireEvent.click(screen.getByText("└ 우산"));
  expect(container.querySelector(".gds-detail-title").textContent).toBe("우산");
  expect(container.querySelectorAll(".gds-group-row")).toHaveLength(1);
});

test("옵션 기록이 없으면 안내", () => {
  render(<OptionStatsTable rows={[]} />);
  expect(screen.getByText("이번 달 옵션 기록이 없어요.")).toBeInTheDocument();
});
