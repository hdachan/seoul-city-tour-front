import { render, screen, fireEvent } from "@testing-library/react";
import AppLayout, { NAV_COLLAPSED_KEY } from "./AppLayout";

jest.mock("../utils/tokenUtils", () => ({
  getRoleFromToken: () => "ROLE_DEV",
  isTokenExpired: () => false,
  clearSession: jest.fn(),
  expireSession: jest.fn(),
}));
jest.mock("../api/auth", () => ({
  fetchTabPermissions: jest.fn(() => Promise.resolve({ data: { allowedTabs: ["record", "settlement"] } })),
}));
// 탭 화면은 이 테스트와 상관없어서 빈 화면으로
const stub = () => () => <div />;
jest.mock("./tabs/AdminContent", () => stub());
jest.mock("./tabs/RecordContent", () => stub());
jest.mock("./tabs/SettlementContent", () => stub());
jest.mock("./tabs/GinsengContent", () => stub());
jest.mock("./tabs/GuideAdminContent", () => stub());
jest.mock("./tabs/GuidadminecategoryTab/GuideStatsHub", () => stub());
jest.mock("./tabs/salesAdmincomponent/SalesAdminContent", () => stub());
jest.mock("./tabs/salesAdmincomponent/SalesAdminStatsTab", () => stub());
jest.mock("./tabs/salesAdmincomponent/SalesContent", () => stub());
jest.mock("./tabs/salesAdmincomponent/SalesHolidayTab", () => stub());
jest.mock("./tabs/GuideFormTabs", () => stub());
jest.mock("./tabs/DevContent", () => stub());
jest.mock("./tabs/requests/RequestsContent", () => stub());
jest.mock("./tabs/requests/RequestNotice", () => stub());

beforeEach(() => localStorage.clear());

const sidebar = () => document.querySelector(".al-sidebar");

test("☰ 누르면 메뉴가 아이콘만 남고, 마우스 올리면 이름 · 다시 누르면 펼침 · 기억함", async () => {
  const { unmount } = render(<AppLayout />);
  await screen.findAllByText("업체별 정산");
  expect(sidebar().className).not.toContain("is-collapsed");

  fireEvent.click(screen.getByLabelText("메뉴 접기"));
  expect(sidebar().className).toContain("is-collapsed");
  expect(localStorage.getItem(NAV_COLLAPSED_KEY)).toBe("1");

  // 접힌 메뉴에 마우스 → 이름 풍선, 눌러서 탭 이동도 됨
  const item = sidebar().querySelectorAll(".al-nav-item")[1];
  fireEvent.mouseEnter(item);
  expect(screen.getByRole("tooltip").textContent).toBe("업체별 정산");
  fireEvent.mouseLeave(item);
  expect(screen.queryByRole("tooltip")).toBeNull();

  // 다시 열어도 접힌 채
  unmount();
  render(<AppLayout />);
  await screen.findAllByText("업체별 정산");
  expect(sidebar().className).toContain("is-collapsed");
  fireEvent.click(screen.getByLabelText("메뉴 펼치기"));
  expect(sidebar().className).not.toContain("is-collapsed");
  expect(localStorage.getItem(NAV_COLLAPSED_KEY)).toBe("0");
});
