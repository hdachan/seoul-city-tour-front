// 📜 변경 기록: 3,000건이어도 100건씩만 그림, 더 보기 · 조건 바꾸면 처음부터
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AuditLogTab from "./AuditLogTab";
import { fetchAuditLogs } from "../../api/audit";

jest.mock("../../api/audit");

const make = (n) =>
  Array.from({ length: n }, (_, i) => ({
    id: i + 1, createdAt: "2026-12-21 00:00", actor: "(시스템)", target: "kim", action: "잠금",
    type: "영업 잠금", summary: `기록 ${i + 1}번`, detail: "", ip: "",
  }));
const count = () => screen.getAllByText(/^기록 \d+번$/).length;

test("100건씩 보이고, 종류를 바꾸면 다시 100건부터", async () => {
  fetchAuditLogs.mockImplementation(() => Promise.resolve({ data: { rows: make(3000), limited: true } }));
  render(<AuditLogTab kind="CHANGE" />);
  await screen.findByText("기록 1번");
  expect(count()).toBe(100);
  fireEvent.click(screen.getByText("더 보기 (100 / 3,000건)"));
  expect(count()).toBe(200);
  fireEvent.change(screen.getByLabelText("종류"), { target: { value: "일비" } });
  await waitFor(() => expect(count()).toBe(100));
});

test("100건 이하면 더 보기 없음", async () => {
  fetchAuditLogs.mockImplementation(() => Promise.resolve({ data: { rows: make(100), limited: false } }));
  render(<AuditLogTab kind="CHANGE" />);
  await screen.findByText("기록 100번");
  expect(screen.queryByText(/더 보기/)).toBeNull();
});

test("보관 2개월: 이번 달부터 2개월 전까지만 고름", async () => {
  fetchAuditLogs.mockImplementation(() => Promise.resolve({ data: { rows: [], limited: false } }));
  render(<AuditLogTab kind="CHANGE" />);
  expect(await screen.findByText(/2개월 보관/)).toBeInTheDocument();
  expect(screen.getByLabelText("월").options).toHaveLength(3);
});
