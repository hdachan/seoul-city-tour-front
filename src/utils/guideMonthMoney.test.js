import { monthMoney } from "./guideMonthMoney";

test("💰 그 달 합계: 토탈 = 현금 − 현금 지출, 인삼 · 책은 따로", () => {
  const stats = {
    cashTotal: 125000,
    cardTotal: 1480000,
    expenseList: [
      { paymentType: "현금", totalAmount: 100000 },
      { paymentType: "현금", totalAmount: 3000 },
      { paymentType: "법인카드", totalAmount: 50000 },
    ],
  };
  const records = [
    { options: [{ optionName: "인삼", cashAmount: 30000, cardAmount: 0 }, { optionName: "케이블카", cashAmount: 9000 }] },
    { options: [{ optionName: " 책 ", cashAmount: 5000, cardAmount: 10000 }, { optionName: "인삼", cashAmount: 0, cardAmount: 20000 }] },
  ];
  const m = monthMoney(stats, records);
  expect(m).toMatchObject({ cash: 125000, card: 1480000, expCash: 103000, expOther: 50000, expAll: 153000, net: 22000 });
  expect(m.separate).toEqual([
    { name: "인삼", cash: 30000, card: 20000 },
    { name: "책", cash: 5000, card: 10000 },
  ]);
});

test("기록을 못 불러오면 인삼 · 책 칸 없음, 빈 달은 0", () => {
  expect(monthMoney({}, null)).toMatchObject({ cash: 0, card: 0, expCash: 0, net: 0, separate: null });
});
