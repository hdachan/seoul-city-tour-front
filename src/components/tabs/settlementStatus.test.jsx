// 💰 업체별 정산: 인보이스 · 결제 여부 바로 저장, 국적 표시, 금액 칸 쉼표
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SettlementContent from "./SettlementContent";
import * as api from "../../api/auth";

jest.mock("../../api/auth", () => ({
  fetchPlatforms: jest.fn(),
  addPlatform: jest.fn(),
  removePlatform: jest.fn(),
  fetchMonthlySettlement: jest.fn(),
  saveSettlement: jest.fn(),
  fetchYearlySettlement: jest.fn(),
  updatePlatform: jest.fn(),
  saveSettlementStatus: jest.fn(),
}));

const ok = (data) => Promise.resolve({ data });

beforeEach(() => {
  jest.clearAllMocks();
  window.innerWidth = 1024;
  api.fetchPlatforms.mockImplementation(() => ok([{ id: 1, name: "클룩", region: "해외", country: "홍콩", memo: "" }]));
  api.fetchMonthlySettlement.mockImplementation(() =>
    ok([{ platformId: 1, name: "클룩", region: "해외", country: "홍콩", memo: "", amount: 0, hasData: false, invoiceIssued: false, paid: true }]),
  );
  api.saveSettlementStatus.mockImplementation(() => ok({}));
  api.saveSettlement.mockImplementation(() => ok({}));
});

test("인보이스 · 결제 버튼을 누르면 바로 저장, 국적이 보임", async () => {
  render(<SettlementContent />);
  await screen.findByText("클룩");
  expect(screen.getByText("홍콩")).toBeInTheDocument();
  expect(screen.getByText("✓ 결제됨")).toBeInTheDocument();
  fireEvent.click(screen.getByText("미발행"));
  expect(screen.getByText("✓ 발행")).toBeInTheDocument();
  const now = new Date();
  await waitFor(() =>
    expect(api.saveSettlementStatus).toHaveBeenCalledWith(1, now.getFullYear(), now.getMonth() + 1, "invoiceIssued", true),
  );
});

test("금액 칸은 쉼표로 보이고 저장은 숫자만", async () => {
  render(<SettlementContent />);
  await screen.findByText("클룩");
  fireEvent.click(screen.getByText("수정"));
  const input = screen.getByLabelText("클룩 금액");
  fireEvent.change(input, { target: { value: "1250000" } });
  expect(input.value).toBe("1,250,000");
  fireEvent.click(screen.getByText("저장"));
  await waitFor(() => expect(api.saveSettlement).toHaveBeenCalled());
  expect(api.saveSettlement.mock.calls[0][3]).toBe("1250000");
});

test("휴대폰은 표 대신 카드: 인보이스 · 결제 · 금액 저장, 업체 관리", async () => {
  window.innerWidth = 375;
  const { container } = render(<SettlementContent />);
  await screen.findByText("클룩");
  expect(container.querySelector("table")).toBeNull();
  expect(container.querySelectorAll(".st-card")).toHaveLength(1);

  fireEvent.click(screen.getByText("인보이스 미발행"));
  expect(screen.getByText("✓ 인보이스 발행")).toBeInTheDocument();
  await waitFor(() => expect(api.saveSettlementStatus.mock.calls[0].slice(3)).toEqual(["invoiceIssued", true]));

  fireEvent.click(screen.getByText("수정"));
  fireEvent.change(screen.getByLabelText("클룩 금액"), { target: { value: "980000" } });
  fireEvent.change(screen.getByLabelText("비고"), { target: { value: "11월분" } });
  fireEvent.click(screen.getByText("저장"));
  await waitFor(() => expect(api.saveSettlement.mock.calls[0].slice(3)).toEqual(["980000", "11월분"]));

  await waitFor(() => expect(screen.queryByLabelText("클룩 금액")).toBeNull());
  fireEvent.click(screen.getByText("⚙️ 업체 관리"));
  expect(container.querySelector("table")).toBeNull();
  fireEvent.click(screen.getByText("수정"));
  expect(screen.getByText("업체 수정")).toBeInTheDocument();
});
