// 💼 영업 정산 – 안 쓴 날 (지난달 1일 ~ 어제) 판단 · 알림 · 날짜 목록 글자
import { render, screen, fireEvent, renderHook, waitFor } from "@testing-library/react";
import { dayStatus, missingDays, MissingDays, useRecentDays } from "./DayStatus";
import DayPicker from "./DayPicker";

const today = "2026-12-14"; // 월요일
const recent = {
  from: "2026-11-28",
  entered: new Set(["2026-11-28", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-09"]),
  holidays: { "2026-12-07": "", "2026-12-08": "병원" },
  locks: {
    "2026-11": { locked: false, weekLocks: { 1: true, 2: true, 3: true, 4: true, 5: true, 6: true } },
    "2026-12": { locked: false, weekLocks: { 1: true, 2: false, 3: false } },
  },
};

test("지난달부터 어제까지 안 쓴 날 – 주말도 나오고, 잠긴 날(11/29)은 안 나옴", () => {
  expect(missingDays(recent, today)).toEqual(["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]);
  const unlocked = { ...recent, locks: { ...recent.locks, "2026-11": { locked: false, weekLocks: { 5: false } } } };
  expect(missingDays(unlocked, today)[0]).toBe("2026-11-29");
  expect(missingDays(null, today)).toEqual([]);
});

test("날짜 목록: 상태마다 글자 · 색, 고르면 닫힘", () => {
  const onChange = jest.fn();
  render(
    <DayPicker
      dates={["2026-12-01", "2026-12-07", "2026-12-12", "2026-12-14", "2026-12-21"]}
      value="2026-12-14"
      onChange={onChange}
      statusOf={(d) => dayStatus(d, { ...recent, today })}
      lockedOf={(d) => d <= "2026-12-06" || d > "2026-12-20"}
      today={today}
    />,
  );
  fireEvent.click(screen.getByRole("button"));
  const rows = screen.getAllByRole("option");
  expect(rows.map((x) => x.textContent)).toEqual([
    "12월1일(화)입력함잠김", "12월7일(월)휴무", "12월12일(토)미입력", "12월14일(월)오늘", "12월21일(월)",
  ]);
  expect(rows.map((x) => x.querySelector(".sl-day-st").className)).toEqual([
    "sl-day-st is-done", "sl-day-st is-off", "sl-day-st is-missing", "sl-day-st is-today", "sl-day-st is-none",
  ]);
  fireEvent.click(rows[2]);
  expect(onChange).toHaveBeenCalledWith("2026-12-12");
  expect(screen.queryByRole("listbox")).toBeNull();
});

test("새로 온 사람은 처음 쓴 날부터, 예전부터 쓰던 사람은 지난달 1일부터", async () => {
  let old = [];
  const api = {
    getDriving: jest.fn((y, m) => Promise.resolve({ data: m === 12 ? [{ date: "2026-12-10" }] : m === 10 ? old : [] })),
    getLockStatus: jest.fn(() => Promise.resolve({ data: { locked: false, weekLocks: {} } })),
  };
  const holidayApi = { getMine: jest.fn(() => Promise.resolve({ data: [] })) };
  const { result } = renderHook(() => useRecentDays({ api, holidayApi, today }));
  await waitFor(() => expect(result.current.recent?.from).toBe("2026-12-10"));
  old = [{ date: "2026-10-30" }];
  result.current.reload();
  await waitFor(() => expect(result.current.recent.from).toBe("2026-11-01"));
});

test("알림: 누르면 그날로, 많으면 모두 보기, 없으면 안 나옴", () => {
  const onPick = jest.fn();
  const dates = [...Array.from({ length: 9 }, (_, i) => `2026-11-${i + 10}`), "2026-12-10"];
  const { rerender, container } = render(<MissingDays dates={dates} onPick={onPick} />);
  expect(screen.getByText("안 쓴 날이 10일 있어요")).toBeInTheDocument();
  fireEvent.click(screen.getByText("12/10 (목)"));
  expect(onPick).toHaveBeenCalledWith("2026-12-10");
  expect(screen.queryByText("11/10 (화)")).toBeNull();
  fireEvent.click(screen.getByText("모두 보기"));
  expect(screen.getByText("11/10 (화)")).toBeInTheDocument();
  rerender(<MissingDays dates={[]} onPick={onPick} />);
  expect(container).toBeEmptyDOMElement();
});
