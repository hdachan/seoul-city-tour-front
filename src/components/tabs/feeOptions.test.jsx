// 💵 일비옵션: 여러 개 고르기 · 기타 직접 입력 · 안 골라도 됨 · 수정 때 그대로 나옴 · 일비 관리 탭
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import GuideFormContent from "./GuideFormContent";
import FeeOptionTab from "./GuidadminecategoryTab/FeeOptionTab";
import * as auth from "../../api/auth";

jest.mock("../../api/auth");

const ok = (data) => Promise.resolve({ data });
const makeApi = (over = {}) => ({
  fetchTourNames: () => ok([]),
  fetchExpenseCategories: () => ok([]),
  fetchGuideLockStatus: () => ok({ locked: false }),
  fetchGuideRecords: () => ok([]),
  fetchGuideExpense: () => ok([]),
  fetchGuideDailyFee: () => ok([]),
  fetchGuideTourOptions: () => ok([]),
  fetchGuideDailyMemo: () => ok([]),
  fetchGuideFeeOptions: () => ok([{ id: 1, name: "DMZ 종일" }, { id: 2, name: "야간" }]),
  addGuideDailyFee: jest.fn(() => ok({})),
  updateGuideDailyFee: jest.fn(() => ok({})),
  ...over,
});
const show = (api) => {
  render(<GuideFormContent api={api} viewAs={{ username: "kim", name: "김가이드" }} initialDate="2026-12-15" />);
};
const openAdd = async () => {
  fireEvent.click(await screen.findByText(/^일비 \(/));
  fireEvent.click(screen.getByText(/＋ 일비 추가/));
  await screen.findByText("DMZ 종일");
  fireEvent.change(document.querySelector(".modal .field input[inputmode]"), { target: { value: "150000" } });
};
const submit = () => fireEvent.click(document.querySelector(".modal button[type=submit]"));

beforeAll(() => jest.useFakeTimers("modern").setSystemTime(new Date("2026-12-16T12:00:00+09:00")));
afterAll(() => jest.useRealTimers());

test("여러 개 + 기타 직접 입력, 기타를 비우면 저장 안 됨", async () => {
  const api = makeApi();
  show(api);
  await openAdd();
  fireEvent.click(screen.getByText("DMZ 종일"));
  fireEvent.click(screen.getByText("야간"));
  fireEvent.click(screen.getByText("기타"));
  submit();
  expect(await screen.findAllByText(/기타 내용을 입력해주세요/)).not.toHaveLength(0);
  expect(api.addGuideDailyFee).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("기타 내용"), { target: { value: "공항 대기" } });
  submit();
  await waitFor(() =>
    expect(api.addGuideDailyFee).toHaveBeenCalledWith(150000, "2026-12-15", ["DMZ 종일", "야간", "기타: 공항 대기"]),
  );
});

test("안 골라도 저장됨", async () => {
  const api = makeApi();
  show(api);
  await openAdd();
  submit();
  await waitFor(() => expect(api.addGuideDailyFee).toHaveBeenCalledWith(150000, "2026-12-15", []));
});

test("목록에 보이고, 수정 때 지운 옵션도 그대로 남음", async () => {
  const api = makeApi({
    fetchGuideDailyFee: () => ok([{ id: 7, amount: 180000, date: "2026-12-15", options: ["옛 옵션", "기타: 대기"] }]),
  });
  show(api);
  fireEvent.click(await screen.findByText("일비 (1건)"));
  expect(screen.getByText("옛 옵션, 기타: 대기")).toBeInTheDocument();
  fireEvent.click(screen.getByText("수정"));
  await screen.findByText("야간");
  expect(screen.getByText("옛 옵션")).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByLabelText("기타 내용").value).toBe("대기");
  fireEvent.click(screen.getByText("야간"));
  submit();
  await waitFor(() =>
    expect(api.updateGuideDailyFee).toHaveBeenCalledWith(7, 180000, "2026-12-15", ["옛 옵션", "기타: 대기", "야간"]),
  );
});

test("일비 관리: 추가 · 삭제", async () => {
  auth.fetchAdminFeeOptions.mockImplementation(() => ok([{ id: 1, name: "DMZ 종일" }]));
  auth.addAdminFeeOption.mockImplementation(() => ok({}));
  auth.deleteAdminFeeOption.mockImplementation(() => ok({}));
  jest.spyOn(window, "confirm").mockReturnValue(true);
  const setSuccess = jest.fn();
  const setError = jest.fn();
  render(<FeeOptionTab setSuccess={setSuccess} setError={setError} />);
  await screen.findByText("DMZ 종일");
  fireEvent.change(screen.getByLabelText("일비 옵션 이름"), { target: { value: " 야간 " } });
  fireEvent.click(screen.getByText("추가"));
  await waitFor(() => expect(setSuccess).toHaveBeenCalledWith("추가되었습니다."));
  expect(auth.addAdminFeeOption).toHaveBeenCalledWith("야간");
  fireEvent.click(screen.getByLabelText("DMZ 종일 삭제"));
  await waitFor(() => expect(auth.deleteAdminFeeOption).toHaveBeenCalledWith(1));
});
