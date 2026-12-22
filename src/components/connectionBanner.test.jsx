import { render, screen, act, fireEvent } from "@testing-library/react";
import ConnectionBanner from "./ConnectionBanner";
import * as conn from "../utils/connection";

const res = (status, body) => Promise.resolve({ status, json: () => Promise.resolve(body) });
const tick = async (ms) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await act(async () => {}); // fetch · json 끝나기
};
let online = true;

beforeAll(() => {
  Object.defineProperty(window.navigator, "onLine", { configurable: true, get: () => online });
});
beforeEach(() => {
  jest.useFakeTimers();
  online = true;
  conn._resetConnection("http://api");
  global.fetch = jest.fn();
});
afterEach(() => {
  jest.useRealTimers();
});

const status = () => document.querySelector(".cb")?.dataset.status || "ok";

test("끊김 판단: 대답 없음 · 502~504 만, 취소 · 일반 오류는 아님", () => {
  expect(conn.isConnectionError({ request: {}, message: "Network Error" })).toBe(true);
  expect(conn.isConnectionError({ response: { status: 502 } })).toBe(true);
  expect(conn.isConnectionError({ response: { status: 504 } })).toBe(true);
  expect(conn.isConnectionError({ response: { status: 500 } })).toBe(false);
  expect(conn.isConnectionError({ response: { status: 401 } })).toBe(false);
  expect(conn.isConnectionError({ code: "ERR_CANCELED", request: {} })).toBe(false);
});

test("서버가 꺼졌다가 같은 서버로 돌아오면: 🔧 띠 → ✅ 다시 연결됨 → 사라짐", async () => {
  conn._setStartedAt("A");
  render(<ConnectionBanner />);
  expect(status()).toBe("ok");
  act(() => conn.reportDown());
  expect(status()).toBe("down");
  expect(screen.getByText(/서버 업데이트 중이거나 잠시 연결이 안 돼요/)).toBeInTheDocument();
  expect(screen.queryByText("새로고침")).toBeNull();
  global.fetch.mockImplementation(() => Promise.reject(new Error("down")));
  await tick(conn.RETRY_MS);
  expect(status()).toBe("down");
  global.fetch.mockImplementation(() => res(200, { ok: true, startedAt: "A" }));
  await tick(conn.RETRY_MS);
  expect(status()).toBe("back");
  expect(global.fetch).toHaveBeenLastCalledWith("http://api/public/health", expect.anything());
  await tick(conn.BACK_HIDE_MS);
  expect(status()).toBe("ok");
});

test("서버가 다시 켜졌으면(켜진 시각이 바뀜): ✅ 업데이트 끝 + 새로고침 버튼 (누를 때까지 그대로)", async () => {
  conn._setStartedAt("A");
  const reload = jest.spyOn(conn, "reloadPage").mockImplementation(() => {});
  render(<ConnectionBanner />);
  act(() => conn.reportDown());
  global.fetch.mockImplementation(() => res(502, {}));
  await tick(conn.RETRY_MS);
  expect(status()).toBe("down"); // 502 는 아직 꺼짐
  global.fetch.mockImplementation(() => res(200, { ok: true, startedAt: "B" }));
  await tick(conn.RETRY_MS);
  expect(status()).toBe("updated");
  expect(screen.getByText("서버 업데이트가 끝났어요.")).toBeInTheDocument();
  await tick(10000);
  expect(status()).toBe("updated");
  fireEvent.click(screen.getByText("새로고침"));
  reload.mockRestore();
});

test("30초 넘게 안 되면 ⚠ + 새로고침 버튼", async () => {
  render(<ConnectionBanner />);
  act(() => conn.reportDown());
  global.fetch.mockImplementation(() => Promise.reject(new Error("down")));
  for (let i = 0; i < 11; i++) await tick(conn.RETRY_MS);
  expect(status()).toBe("long");
  expect(screen.getByText("새로고침")).toBeInTheDocument();
});

test("📶 인터넷이 끊기면 인터넷 띠, 다시 되면 ✅", async () => {
  render(<ConnectionBanner />);
  online = false;
  act(() => conn.reportDown());
  expect(status()).toBe("offline");
  expect(screen.getByText("인터넷 연결이 끊겼어요.")).toBeInTheDocument();
  online = true;
  global.fetch.mockImplementation(() => res(200, { ok: true, startedAt: "A" }));
  await tick(conn.RETRY_MS);
  expect(status()).toBe("back");
});

test("예전 서버(확인 주소 없음 · 404)여도 대답이 오면 다시 연결됨", async () => {
  render(<ConnectionBanner />);
  act(() => conn.reportDown());
  global.fetch.mockImplementation(() => Promise.resolve({ status: 404, json: () => Promise.reject(new Error("x")) }));
  await tick(conn.RETRY_MS);
  expect(status()).toBe("back");
});
