// 🌿 인삼 매출: 소수 합계, 활성 · 비활성 나눠 보기, 빈칸 = 기록 지우기, 가이드 삭제, 휴대폰 화면
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import GinsengContent from "./GinsengContent";
import * as api from "../../api/auth";

jest.mock("../../api/auth", () => ({
  fetchGinsengPrice: jest.fn(),
  saveGinsengPrice: jest.fn(),
  fetchAllGuides: jest.fn(),
  addGinsengGuide: jest.fn(),
  toggleGinsengGuide: jest.fn(),
  deleteGinsengGuide: jest.fn(),
  fetchGinsengMonthly: jest.fn(),
  saveGinsengRecord: jest.fn(),
  deleteGinsengRecord: jest.fn(),
}));

const ok = (data) => Promise.resolve({ data });
const now = new Date();
const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
const today = now.getDate();
const rec = (id, guideName, d, count) => ({
  id,
  guideName,
  date: `${ym}-${String(d).padStart(2, "0")}`,
  count,
  priceSnapshot: 5000,
});
let db;

beforeEach(() => {
  jest.clearAllMocks();
  window.innerWidth = 1024;
  db = [rec(1, "김하나", 1, 1.1), rec(2, "김하나", 2, 0.78), rec(3, "이두리", 1, 1.1), rec(4, "박쉼", 1, 7)];
  api.fetchGinsengPrice.mockImplementation(() => ok({ pricePerUnit: 5000 }));
  api.fetchAllGuides.mockImplementation(() =>
    ok([
      { id: 1, name: "김하나", active: true, hasRecord: true },
      { id: 2, name: "이두리", active: true, hasRecord: true },
      { id: 3, name: "새이름", active: true, hasRecord: false },
      { id: 4, name: "박쉼", active: false, hasRecord: true },
    ]),
  );
  api.fetchGinsengMonthly.mockImplementation(() => ok([...db]));
  api.saveGinsengRecord.mockImplementation(() => ok({}));
  api.deleteGinsengRecord.mockImplementation((id) => {
    db = db.filter((r) => r.id !== id);
    return ok({});
  });
  api.deleteGinsengGuide.mockImplementation(() => ok({}));
});

const foot = () => document.querySelector("tfoot")?.textContent || "";

test("합계는 2.98로 깔끔하게, 비활성은 합계에서 빠지고 따로 보임", async () => {
  render(<GinsengContent />);
  await waitFor(() => expect(foot()).toContain("2.98"));
  expect(foot()).not.toContain("2.980");
  expect(screen.queryByText("박쉼")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: /^전체/ }));
  expect(screen.getByText("박쉼")).toBeInTheDocument();
  expect(foot()).toContain("2.98");

  fireEvent.click(screen.getByRole("button", { name: /^비활성/ }));
  expect(screen.queryByText("김하나")).toBeNull();
  expect(foot()).toContain("비활성 합계");
  expect(foot()).toContain("35,000원");
});

test("칸을 비우면 기록 삭제, 이상한 글자는 되돌림, 안 바꾸면 저장 안 함", async () => {
  render(<GinsengContent />);
  const cell = await screen.findByLabelText("김하나 1일");
  await waitFor(() => expect(cell.value).toBe("1.1"));
  fireEvent.blur(cell);
  fireEvent.change(cell, { target: { value: "1.2.3" } });
  fireEvent.blur(cell);
  expect(cell.value).toBe("1.1");
  expect(api.saveGinsengRecord).not.toHaveBeenCalled();
  expect(api.deleteGinsengRecord).not.toHaveBeenCalled();
  fireEvent.change(cell, { target: { value: "" } });
  fireEvent.blur(cell);
  await waitFor(() => expect(api.deleteGinsengRecord).toHaveBeenCalledWith(1));
  await waitFor(() => expect(cell.className).not.toContain("saving"));
  expect(foot()).toContain("1.88");
});

test("저장하는 동안 다른 칸에 치던 숫자는 그대로", async () => {
  render(<GinsengContent />);
  const a = await screen.findByLabelText("김하나 1일");
  await waitFor(() => expect(a.value).toBe("1.1"));
  fireEvent.change(a, { target: { value: "3" } });
  fireEvent.blur(a);
  const b = screen.getByLabelText("이두리 2일");
  fireEvent.change(b, { target: { value: "4" } });
  await waitFor(() => expect(api.fetchGinsengMonthly).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(a.className).not.toContain("saving"));
  expect(b.value).toBe("4");
});

test("가이드 관리: 기록 있으면 삭제 없음, 없으면 확인 후 삭제", async () => {
  render(<GinsengContent />);
  await screen.findByText("김하나");
  fireEvent.click(screen.getByText("가이드 관리"));
  const box = within(screen.getByRole("dialog"));
  expect(box.queryByLabelText("김하나 삭제")).toBeNull();
  expect(box.getAllByText("판매 기록 있음")).toHaveLength(2);
  fireEvent.click(box.getByLabelText("새이름 삭제"));
  expect(api.deleteGinsengGuide).not.toHaveBeenCalled();
  fireEvent.click(box.getByText("네, 삭제"));
  await waitFor(() => expect(api.deleteGinsengGuide).toHaveBeenCalledWith(3));
  await waitFor(() => expect(box.queryByText("네, 삭제")).toBeNull());
  fireEvent.click(box.getByRole("button", { name: /^비활성 1/ }));
  expect(box.getByText("박쉼")).toBeInTheDocument();
  expect(box.queryByText("김하나")).toBeNull();
});

test("휴대폰: 오늘 날짜에 바로 입력하고 월 합계를 봄", async () => {
  window.innerWidth = 375;
  render(<GinsengContent />);
  const input = await screen.findByLabelText(`새이름 ${today}일`);
  fireEvent.change(input, { target: { value: "2.5" } });
  fireEvent.blur(input);
  await waitFor(() =>
    expect(api.saveGinsengRecord).toHaveBeenCalledWith("새이름", `${ym}-${String(today).padStart(2, "0")}`, 2.5),
  );
  await waitFor(() => expect(input.className).not.toContain("saving"));
  fireEvent.click(screen.getByRole("button", { name: /월 합계/ }));
  expect(foot()).toContain("2.98");
});
