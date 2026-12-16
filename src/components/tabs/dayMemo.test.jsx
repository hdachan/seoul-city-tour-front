// 📝 하루 비고: 쓰기 · 수정 · 지우기, 잠긴 달은 보기만, 비고를 못 불러와도 정산 화면은 그대로
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import GuideFormContent from "./GuideFormContent";
import { onlyDate, onlyGuide, ledgerRows, dayStatus } from "./GuidadminecategoryTab/guideDetailStats";

const ok = (data) => Promise.resolve({ data });
const makeApi = (over = {}) => ({
  fetchTourNames: () => ok([]),
  fetchExpenseCategories: () => ok([]),
  fetchGuideLockStatus: () => ok({ locked: false }),
  fetchGuideRecords: () => ok([]),
  fetchGuideExpense: () => ok([]),
  fetchGuideDailyFee: () => ok([]),
  fetchGuideTourOptions: () => ok([]),
  fetchGuideDailyMemo: jest.fn(() => ok([{ date: "2026-12-01", memo: "비 와서 늦게 출발" }])),
  saveGuideDailyMemo: jest.fn(() => ok({})),
  ...over,
});
const show = (api, date) =>
  render(<GuideFormContent api={api} viewAs={{ username: "kim", name: "김가이드" }} initialDate={date} />);

beforeAll(() => jest.useFakeTimers("modern").setSystemTime(new Date("2026-12-16T12:00:00+09:00")));
afterAll(() => jest.useRealTimers());

test("비고 쓰기 → 저장하면 그 자리에 보이고, 어느 탭에서도 보임", async () => {
  const api = makeApi();
  show(api, "2026-12-02");
  fireEvent.click(await screen.findByText("＋ 비고 쓰기"));
  fireEvent.change(screen.getByLabelText("비고"), { target: { value: " 두 팀 합침 " } });
  fireEvent.click(screen.getByText("저장"));
  expect(await screen.findByText("두 팀 합침")).toBeInTheDocument();
  expect(api.saveGuideDailyMemo).toHaveBeenCalledWith("2026-12-02", "두 팀 합침");
  fireEvent.click(screen.getByText("지출 (0건)"));
  expect(screen.getByText("두 팀 합침")).toBeInTheDocument();
});

test("비워서 저장하면 지워짐, 실패하면 쓰던 글이 남음", async () => {
  const api = makeApi({
    saveGuideDailyMemo: jest
      .fn()
      .mockRejectedValueOnce({ response: { data: { error: "잠긴 달이라 입력 · 수정할 수 없습니다." } } })
      .mockResolvedValue({ data: {} }),
  });
  show(api, "2026-12-01");
  fireEvent.click(await screen.findByLabelText("비고 수정"));
  expect(screen.getByLabelText("비고").value).toBe("비 와서 늦게 출발");
  fireEvent.change(screen.getByLabelText("비고"), { target: { value: "" } });
  fireEvent.click(screen.getByText("저장"));
  expect(await screen.findByText(/잠긴 달이라/)).toBeInTheDocument();
  fireEvent.click(screen.getByText("저장"));
  expect(await screen.findByText("＋ 비고 쓰기")).toBeInTheDocument();
});

test("잠긴 달 · 앞으로 올 날은 쓰지 못함", async () => {
  const { unmount } = show(makeApi({ fetchGuideLockStatus: () => ok({ locked: true }) }), "2026-12-01");
  expect(await screen.findByText("비 와서 늦게 출발")).toBeInTheDocument();
  expect(screen.queryByLabelText("비고 수정")).toBeNull();
  unmount();
  const api = makeApi();
  show(api, "2026-12-30");
  await screen.findByText("총 인원수");
  await waitFor(() => expect(api.fetchGuideDailyMemo).toHaveBeenCalled());
  expect(screen.queryByText("＋ 비고 쓰기")).toBeNull();
});

test("비고를 못 불러와도 (예전 서버) 정산 화면은 오류 없이 나옴", async () => {
  show(makeApi({ fetchGuideDailyMemo: () => Promise.reject(new Error("404")) }), "2026-12-01");
  await screen.findByText(/수입 추가/);
  await waitFor(() => expect(screen.queryByText(/불러오지 못했습니다/)).toBeNull());
  expect(screen.queryByText("＋ 비고 쓰기")).toBeNull();
});

test("상세 통계: 비고만 있는 날은 입력한 날로 치지 않고, 눌러서 볼 수는 있음", () => {
  const part = onlyGuide(
    { incomes: [], expenses: [], dailyFees: [], dailyMemos: [{ guideUsername: "kim", date: "2026-12-03", memo: "휴무" }] },
    "kim",
  );
  expect(onlyDate(part, "2026-12-03").memo).toBe("휴무");
  expect(ledgerRows(part, 2026, 12)[2]).toMatchObject({ has: false, memo: "휴무" });
  expect(dayStatus(part, "2026-12-03", "2026-12-16")).toBe("none");
});
