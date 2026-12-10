/* eslint-disable testing-library/no-node-access -- 입력칸 · 버튼을 직접 찾음 */
// 👥 계정 관리 (개발자만 관리자 · 개발자 계정) / 🔑 내 비밀번호 변경
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AdminContent from "./tabs/AdminContent";
import PasswordModal from "./PasswordModal";
import * as authApi from "../api/auth";
import { getRoleFromToken } from "../utils/tokenUtils";

jest.mock("../api/auth", () => ({
  fetchAdminUsers: jest.fn(),
  fetchRoles: jest.fn(),
  createUser: jest.fn(),
  updateUser: jest.fn(),
  deleteUser: jest.fn(),
  resignUser: jest.fn(),
  changeMyPassword: jest.fn(),
}));
jest.mock("../utils/tokenUtils", () => ({ getRoleFromToken: jest.fn() }));

const ok = (data) => Promise.resolve({ data });
// 역할 고르기 버튼들의 이름 (첫 줄)
const roleButtons = () => [...document.querySelectorAll(".modal button[aria-pressed]")];
const roleNames = () => roleButtons().map((b) => b.firstChild.textContent.replace("✓ ", ""));
const ROLES = [
  { roleKey: "ROLE_ADMIN", displayName: "관리자" },
  { roleKey: "ROLE_DEV", displayName: "개발자" },
  { roleKey: "ROLE_SALES", displayName: "영업" },
  { roleKey: "ROLE_GUIDE", displayName: "가이드" },
];

beforeEach(() => {
  jest.clearAllMocks();
  window.confirm = jest.fn(() => true);
  authApi.fetchRoles.mockImplementation(() => ok(ROLES));
  authApi.createUser.mockImplementation(() => ok({}));
});

describe("계정 관리", () => {
  test("관리자 → 관리자·개발자 역할은 고를 수 없음", async () => {
    getRoleFromToken.mockReturnValue("ROLE_ADMIN");
    authApi.fetchAdminUsers.mockImplementation(() =>
      ok([{ id: 3, username: "kim", name: "김영업", role: "ROLE_SALES", me: false }]),
    );
    render(<AdminContent />);
    await screen.findByText("김영업");
    expect(screen.queryByText("🔒 개발자만 보임")).toBeNull();
    fireEvent.click(screen.getByText("+ 계정 추가"));
    expect(roleNames()).toEqual(["영업", "가이드"]);
  });

  test("개발자 → 관리자 칸이 맨 위, 사장님 관리자 계정 만들기", async () => {
    getRoleFromToken.mockReturnValue("ROLE_DEV");
    authApi.fetchAdminUsers.mockImplementation(() =>
      ok([
        { id: 3, username: "kim", name: "김영업", role: "ROLE_SALES", me: false },
        { id: 1, username: "admin", name: "관리자", role: "ROLE_ADMIN", me: false },
        { id: 2, username: "devv", name: "개발자", role: "ROLE_DEV", me: true },
      ]),
    );
    render(<AdminContent />);
    await screen.findByText("김영업");
    expect(screen.getAllByText("🔒 개발자만 보임")).toHaveLength(2);
    // 내 계정: "나" 표시 · 삭제 버튼 없음 (삭제 버튼은 나머지 2명만)
    expect(screen.getByText("나")).toBeInTheDocument();
    expect(screen.getAllByText("삭제")).toHaveLength(2);

    fireEvent.click(screen.getByText("+ 계정 추가"));
    expect(roleNames()).toEqual(["관리자", "개발자", "영업", "가이드"]);
    fireEvent.click(roleButtons()[0]);
    expect(screen.getByText(/믿을 수 있는 사람에게만/)).toBeInTheDocument();
    const inputs = document.querySelectorAll(".modal input");
    fireEvent.change(inputs[0], { target: { value: "사장님" } });
    fireEvent.change(inputs[1], { target: { value: "boss" } });
    fireEvent.change(inputs[2], { target: { value: "boss1234" } });
    fireEvent.click(screen.getByText("계정 생성"));
    // 역할 확인 팝업 – 확인 전에는 안 만들어짐
    expect(screen.getByText("이 역할로 계정을 만들까요?")).toBeInTheDocument();
    expect(authApi.createUser).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("네, 관리자(으)로 만들기"));
    await waitFor(() =>
      expect(authApi.createUser).toHaveBeenCalledWith("boss", "boss1234", "ROLE_ADMIN", "사장님"),
    );
  });
});

describe("역할 확인 · 퇴사", () => {
  test("역할 확인 팝업에서 아니요 → 안 만들어짐", async () => {
    getRoleFromToken.mockReturnValue("ROLE_ADMIN");
    authApi.fetchAdminUsers.mockImplementation(() => ok([]));
    render(<AdminContent />);
    await waitFor(() => expect(authApi.fetchRoles).toHaveBeenCalled());
    fireEvent.click(await screen.findByText("+ 계정 추가"));
    fireEvent.click(roleButtons()[1]); // 가이드
    const inputs = document.querySelectorAll(".modal input");
    fireEvent.change(inputs[1], { target: { value: "hong" } });
    fireEvent.change(inputs[2], { target: { value: "hong1234" } });
    fireEvent.click(screen.getByText("계정 생성"));
    expect(screen.getByText("네, 가이드(으)로 만들기")).toBeInTheDocument();
    fireEvent.click(screen.getByText("아니요, 다시 고를게요"));
    expect(screen.queryByText("이 역할로 계정을 만들까요?")).toBeNull();
    expect(authApi.createUser).not.toHaveBeenCalled();
  });

  test("퇴사 처리 → 퇴사일과 함께 보냄, 퇴사자는 아래에 따로 · 복귀", async () => {
    getRoleFromToken.mockReturnValue("ROLE_ADMIN");
    authApi.resignUser.mockImplementation(() => ok({}));
    authApi.fetchAdminUsers.mockImplementation(() =>
      ok([
        { id: 3, username: "kim", name: "김영업", role: "ROLE_SALES", me: false, resignedAt: "" },
        { id: 4, username: "lee", name: "이가이드", role: "ROLE_GUIDE", me: false, resignedAt: "2026-11-30" },
      ]),
    );
    render(<AdminContent />);
    await screen.findByText("김영업");
    expect(screen.getByText(/재직 1명 · 퇴사 1명/)).toBeInTheDocument();
    expect(screen.queryByText("이가이드")).toBeNull(); // 퇴사자 목록은 접혀 있음
    fireEvent.click(screen.getByText("보기 ▼"));
    expect(screen.getByText("이가이드")).toBeInTheDocument();
    expect(screen.getByText("2026. 11. 30")).toBeInTheDocument();

    fireEvent.click(screen.getByText("퇴사"));
    fireEvent.change(document.querySelector(".modal input[type=date]"), { target: { value: "2026-12-01" } });
    fireEvent.click(screen.getByText("퇴사 처리"));
    await waitFor(() => expect(authApi.resignUser).toHaveBeenCalledWith(3, "2026-12-01"));

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "퇴사 처리" })).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "복귀" }));
    await waitFor(() => expect(authApi.resignUser).toHaveBeenCalledWith(4, null));
  });
});

describe("내 비밀번호 변경", () => {
  test("새 비밀번호 확인이 다르면 안 보냄, 맞으면 변경", async () => {
    authApi.changeMyPassword.mockImplementation(() => ok({}));
    const onDone = jest.fn();
    render(<PasswordModal onClose={() => {}} onDone={onDone} />);
    const [cur, next, confirm] = document.querySelectorAll(".modal input");
    fireEvent.change(cur, { target: { value: "1234" } });
    fireEvent.change(next, { target: { value: "abcd5678" } });
    fireEvent.change(confirm, { target: { value: "abcd567" } });
    fireEvent.click(screen.getByText("변경"));
    expect(screen.getByText("⚠ 새 비밀번호가 서로 다릅니다.")).toBeInTheDocument();
    expect(authApi.changeMyPassword).not.toHaveBeenCalled();

    fireEvent.change(confirm, { target: { value: "abcd5678" } });
    fireEvent.click(screen.getByText("변경"));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(authApi.changeMyPassword).toHaveBeenCalledWith("1234", "abcd5678");
  });

  test("현재 비밀번호가 틀리면 서버 안내 표시", async () => {
    authApi.changeMyPassword.mockImplementation(() =>
      Promise.reject({ response: { data: { error: "현재 비밀번호가 맞지 않습니다." } } }),
    );
    render(<PasswordModal onClose={() => {}} onDone={() => {}} />);
    const [cur, next, confirm] = document.querySelectorAll(".modal input");
    fireEvent.change(cur, { target: { value: "wrong" } });
    fireEvent.change(next, { target: { value: "abcd5678" } });
    fireEvent.change(confirm, { target: { value: "abcd5678" } });
    fireEvent.click(screen.getByText("변경"));
    expect(await screen.findByText("⚠ 현재 비밀번호가 맞지 않습니다.")).toBeInTheDocument();
  });
});
