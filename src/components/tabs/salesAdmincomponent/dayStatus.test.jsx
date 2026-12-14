// 💼 영업 정산 – 안 쓴 날 판단 · 알림
import { render, screen, fireEvent } from "@testing-library/react";
import { dayStatus, MissingDays } from "./DayStatus";

// 2026-12-14 = 월요일
const ctx = {
  today: "2026-12-14",
  entered: new Set(["2026-12-07", "2026-12-12"]),
  holidays: { "2026-12-07": "", "2026-12-09": "병원" },
};

test.each([
  ["2026-12-07", "done"], // 휴무여도 기록이 있으면 입력함
  ["2026-12-08", "missing"],
  ["2026-12-09", "off"],
  ["2026-12-12", "done"], // 주말이어도 쓴 날
  ["2026-12-13", "none"], // 안 쓴 일요일
  ["2026-12-14", "today"], // 오늘은 아직 빠진 날 아님
  ["2026-12-15", "none"],
])("%s → %s", (d, want) => expect(dayStatus(d, ctx)).toBe(want));

test("안 쓴 날을 누르면 그날로, 없으면 알림 없음", () => {
  const onPick = jest.fn();
  const { rerender, container } = render(<MissingDays dates={["2026-12-08", "2026-12-10"]} onPick={onPick} />);
  expect(screen.getByText("❗ 안 쓴 날이 2일 있어요")).toBeInTheDocument();
  fireEvent.click(screen.getByText("12월 8일 (화)"));
  expect(onPick).toHaveBeenCalledWith("2026-12-08");
  rerender(<MissingDays dates={[]} onPick={onPick} />);
  expect(container).toBeEmptyDOMElement();
});
