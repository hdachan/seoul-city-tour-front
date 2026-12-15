// 📋 운행 기록 – PC 는 표, 휴대폰은 날짜별 카드 (수정 · 삭제 그대로)
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import RecordContent from "./RecordContent";
import * as api from "../../api/auth";

jest.mock("../../api/auth", () => ({
  addRecord: jest.fn(),
  removeRecord: jest.fn(),
  fetchCategories: jest.fn(),
  addCategory: jest.fn(),
  removeCategory: jest.fn(),
  fetchRecordsByMonth: jest.fn(),
  fetchStats: jest.fn(),
  updateRecord: jest.fn(),
}));

const ok = (data) => Promise.resolve({ data });
const c1 = { id: 1, name: "45인승", price: 300000 };
const c2 = { id: 2, name: "남이섬", price: 50000 };
const rec = (id, date, count, memo = "") => ({ id, date, category1: c1, category2: c2, count, total: 350000 * count, memo });

beforeEach(() => {
  jest.clearAllMocks();
  window.innerWidth = 1024;
  window.confirm = () => true;
  api.fetchCategories.mockImplementation((t) => ok(t === 1 ? [c1] : [c2]));
  api.fetchRecordsByMonth.mockImplementation(() =>
    ok([rec(1, "2026-12-09", 1, "오전 출발"), rec(2, "2026-12-09", 2), rec(3, "2026-12-10", 1)]),
  );
  api.updateRecord.mockImplementation(() => ok({}));
  api.removeRecord.mockImplementation(() => ok({}));
});

test("PC 는 표 그대로", async () => {
  const { container } = render(<RecordContent />);
  await screen.findByText("오전 출발");
  expect(container.querySelectorAll("tbody tr")).toHaveLength(3);
  expect(container.querySelector(".rc-day")).toBeNull();
});

test("휴대폰은 날짜별로 묶은 카드, ··· 로 수정 · 삭제", async () => {
  window.innerWidth = 375;
  const { container } = render(<RecordContent />);
  await screen.findByText("오전 출발");
  expect(container.querySelector("table")).toBeNull();
  const days = [...container.querySelectorAll(".rc-day-head")].map((x) => x.textContent);
  expect(days).toEqual(["12월 9일 (수)3대 · 1,050,000원", "12월 10일 (목)1대 · 350,000원"]);

  fireEvent.click(screen.getAllByLabelText("수정 · 삭제")[1]);
  fireEvent.click(screen.getByText("수정"));
  expect(screen.getByText("운행 기록 수정")).toBeInTheDocument();
  expect(container.querySelector("input[type=number]").value).toBe("2");
  fireEvent.click(screen.getByText("취소"));

  fireEvent.click(screen.getAllByLabelText("수정 · 삭제")[2]);
  fireEvent.click(screen.getByText("삭제"));
  await waitFor(() => expect(api.removeRecord).toHaveBeenCalledWith(3));
});
