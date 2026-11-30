/* eslint-disable testing-library/no-node-access -- 버튼 · 배지 상태를 직접 확인 */
// 📢 공지 · ✉️ 요청: 관리자 보내기 · 목록 / 받는 사람 팝업 · 공지함 · 확인 · 수정 완료
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import RequestsContent from "./RequestsContent";
import RequestNotice from "./RequestNotice";
import { requestsApi } from "../../../api/requests";

jest.mock("../../../api/requests", () => ({
  requestsApi: Object.fromEntries(
    ["getTargets", "getAll", "send", "remove", "removeBatch", "getMine", "markRead", "markDone"].map((n) => [n, jest.fn()]),
  ),
}));

const ok = (data) => Promise.resolve({ data });
const req = (over) => ({
  id: 1, fromName: "관리자", toName: "김영업", toUsername: "kim", content: "10/27 미터기 확인해주세요",
  status: "SENT", createdAt: "2026-10-28T09:05:00", readAt: "", doneAt: "", ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  window.confirm = jest.fn(() => true);
  requestsApi.getTargets.mockImplementation(() =>
    ok([
      { username: "kim", name: "김영업", role: "ROLE_SALES" },
      { username: "lee", name: "이영업", role: "ROLE_SALES" },
      { username: "park", name: "박가이드", role: "ROLE_GUIDE" },
    ]),
  );
  requestsApi.getAll.mockImplementation(() =>
    ok([
      req({ id: 3, status: "DONE", readAt: "2026-10-28T10:00:00", doneAt: "2026-10-28T11:00:00" }),
      req({ id: 2, status: "READ", toName: "이영업", readAt: "2026-10-28T10:00:00" }),
      req({ id: 1 }),
    ]),
  );
  requestsApi.send.mockImplementation(() => ok({ message: "2명에게 보냈습니다." }));
  requestsApi.remove.mockImplementation(() => ok({}));
  requestsApi.removeBatch.mockImplementation(() => ok({}));
  requestsApi.markRead.mockImplementation(() => ok({}));
  requestsApi.markDone.mockImplementation(() => ok({}));
});

const notice = (over) =>
  req({ type: "NOTICE", title: "영업 정산 업데이트 안내", content: "1. 날짜 오류 수정", batchId: "b1", toRole: "ROLE_SALES", ...over });

describe("관리자 – 요청 보내기 · 목록", () => {
  test("받는 사람을 고르고 내용을 적어 보내기", async () => {
    render(<RequestsContent />);
    fireEvent.click(await screen.findByText("✉️ 요청", { selector: ".rq-type" }));
    fireEvent.click(screen.getByText("김영업", { selector: "button" }));
    fireEvent.click(screen.getByText("박가이드"));
    expect(screen.getByText("(2명 선택)")).toBeInTheDocument();

    // 내용 없으면 안 보냄
    fireEvent.click(screen.getByText("요청 보내기"));
    expect(requestsApi.send).not.toHaveBeenCalled();
    expect(screen.getByText("⚠ 내용을 입력해주세요.")).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/미터기가 오전보다/), { target: { value: "  오후 미터기 확인  " } });
    fireEvent.click(screen.getByText("요청 보내기"));
    await waitFor(() =>
      expect(requestsApi.send).toHaveBeenCalledWith(["kim", "park"], "오후 미터기 확인", { type: "REQUEST", title: "" }),
    );
    expect(await screen.findByText("✓ 2명에게 보냈습니다.")).toBeInTheDocument();
  });

  test("상태별로 보이고, 필터 · 삭제", async () => {
    render(<RequestsContent />);
    fireEvent.click(await screen.findByText("✉️ 요청", { selector: ".rq-filter" }));
    expect(await screen.findByText("안 읽음", { selector: ".rq-badge" })).toBeInTheDocument();
    expect(screen.getByText("확인", { selector: ".rq-badge" })).toBeInTheDocument();
    expect(screen.getByText("완료 10/28 11:00")).toBeInTheDocument();

    fireEvent.click(screen.getByText("완료", { selector: ".rq-filter" }));
    expect(document.querySelectorAll(".rq-item")).toHaveLength(1);

    fireEvent.click(screen.getByText("삭제"));
    await waitFor(() => expect(requestsApi.remove).toHaveBeenCalledWith(3));
  });
});

describe("관리자 – 📢 공지", () => {
  test("제목 필수, [영업 전체] 로 한 번에 고르고 공지로 보냄", async () => {
    render(<RequestsContent />);
    fireEvent.click(await screen.findByText("영업 전체"));
    expect(screen.getByText("(2명 선택)")).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText("공지 내용을 적어주세요."), { target: { value: "내용" } });
    fireEvent.click(screen.getByText("공지 보내기"));
    expect(screen.getByText("⚠ 제목을 입력해주세요.")).toBeInTheDocument();
    expect(requestsApi.send).not.toHaveBeenCalled();

    fireEvent.change(screen.getByPlaceholderText(/업데이트 안내/), { target: { value: " 12월 일정 " } });
    fireEvent.click(screen.getByText("공지 보내기"));
    await waitFor(() =>
      expect(requestsApi.send).toHaveBeenCalledWith(["kim", "lee"], "내용", { type: "NOTICE", title: "12월 일정" }),
    );
    // [전체] 다시 누르면 다 빠짐
    fireEvent.click(screen.getByText("전체", { selector: ".rq-chip" }));
    expect(screen.getByText("(3명 선택)")).toBeInTheDocument();
    fireEvent.click(screen.getByText("전체", { selector: ".rq-chip" }));
    expect(screen.getByText("(0명 선택)")).toBeInTheDocument();
  });

  test("같이 보낸 공지는 1줄 · 몇 명 읽었는지 · 영업 / 가이드로 거르기 · 삭제는 묶음째", async () => {
    requestsApi.getAll.mockImplementation(() =>
      ok([
        notice({ id: 11, toName: "김영업", status: "READ" }),
        notice({ id: 12, toName: "이영업" }),
        notice({ id: 13, toName: "박가이드", toRole: "ROLE_GUIDE" }),
        notice({ id: 21, batchId: "b2", title: "영업만 공지", toName: "김영업" }),
        req({ id: 1 }),
      ]),
    );
    render(<RequestsContent />);
    expect(await screen.findByText("영업 정산 업데이트 안내")).toBeInTheDocument();
    expect(document.querySelectorAll(".rq-item")).toHaveLength(2);
    expect(screen.getByText("1명 읽음")).toBeInTheDocument();
    expect(screen.getByText(/영업 2 · 가이드 1 · 3명 중/)).toBeInTheDocument();

    fireEvent.click(screen.getByText(/영업 2 · 가이드 1/));
    expect(screen.getByText(/이영업, 박가이드/)).toBeInTheDocument();

    // 가이드만 → 가이드가 받은 공지만
    fireEvent.click(screen.getByText("가이드", { selector: ".rq-filter" }));
    expect(document.querySelectorAll(".rq-item")).toHaveLength(1);
    expect(screen.queryByText("영업만 공지")).toBeNull();

    fireEvent.click(screen.getByText("삭제"));
    expect(window.confirm.mock.calls[0][0]).toContain("3명의 공지함에서 모두 사라집니다");
    await waitFor(() => expect(requestsApi.removeBatch).toHaveBeenCalledWith("b1"));
  });
});

describe("받는 사람 – 📢 공지함", () => {
  test("새 공지 → 팝업, 확인하면 숫자는 없어지고 📢 공지 버튼은 남음 (수정 완료 없음)", async () => {
    let mine = [notice({ id: 7 })];
    requestsApi.getMine.mockImplementation(() => ok(mine));
    requestsApi.markRead.mockImplementation(() => {
      mine = mine.map((r) => ({ ...r, status: "READ" }));
      return ok({});
    });
    render(<RequestNotice />);
    expect(await screen.findByText("📢 공지사항이 왔어요 (1)")).toBeInTheDocument();
    expect(screen.getByText("영업 정산 업데이트 안내")).toBeInTheDocument();
    expect(screen.getByText("1", { selector: ".rq-header-count" })).toBeInTheDocument();

    fireEvent.click(screen.getByText("확인"));
    await waitFor(() => expect(screen.queryByText(/공지사항이 왔어요/)).toBeNull());
    expect(requestsApi.markRead).toHaveBeenCalledWith(7);
    expect(document.querySelector(".rq-header-count")).toBeNull();

    fireEvent.click(screen.getByText("📢 공지"));
    expect(screen.getByText("📢 공지함 (1)")).toBeInTheDocument();
    expect(screen.getByText("1. 날짜 오류 수정")).toBeInTheDocument();
    expect(screen.queryByText("✓ 수정 완료")).toBeNull();
    expect(screen.queryByText("삭제")).toBeNull();
  });

  test("이미 읽은 공지는 ● 없이 공지함에 그대로 남음 (다시 읽음 처리 안 함)", async () => {
    let mine = [notice({ id: 8, status: "READ", title: "지난 공지" })];
    requestsApi.getMine.mockImplementation(() => ok(mine));
    render(<RequestNotice />);
    fireEvent.click(await screen.findByText("📢 공지"));
    expect(document.querySelector(".rq-dot")).toBeNull();
    expect(requestsApi.markRead).not.toHaveBeenCalled();
    expect(screen.getByText("지난 공지")).toBeInTheDocument();
  });
});

describe("받는 사람 – 팝업", () => {
  test("안 읽은 요청 → 팝업, 확인 누르면 닫히고 머리글 버튼에 남음", async () => {
    let mine = [req({ id: 1 }), req({ id: 2, content: "영수증 다시 올려주세요" })];
    requestsApi.getMine.mockImplementation(() => ok(mine));
    requestsApi.markRead.mockImplementation(() => {
      mine = mine.map((r) => ({ ...r, status: "READ" }));
      return ok({});
    });
    render(<RequestNotice />);
    expect(await screen.findByText("✉️ 요청사항이 왔어요 (2)")).toBeInTheDocument();
    expect(screen.getByText("영수증 다시 올려주세요")).toBeInTheDocument();
    // 닫기 버튼 없음
    expect(document.querySelector(".rq-modal-close")).toBeNull();

    fireEvent.click(screen.getByText("확인"));
    await waitFor(() => expect(screen.queryByText(/요청사항이 왔어요/)).toBeNull());
    expect(requestsApi.markRead).toHaveBeenCalledTimes(2);
    expect(screen.getByText("2", { selector: ".rq-header-count" })).toBeInTheDocument();
  });

  test("머리글 버튼 → 수정 완료", async () => {
    let mine = [req({ id: 5, status: "READ" })];
    requestsApi.getMine.mockImplementation(() => ok(mine));
    requestsApi.markDone.mockImplementation(() => {
      mine = [];
      return ok({});
    });
    render(<RequestNotice />);
    fireEvent.click(await screen.findByText(/요청/, { selector: ".rq-header-btn" }));
    expect(screen.getByText("✉️ 받은 요청 (1)")).toBeInTheDocument();
    fireEvent.click(screen.getByText("✓ 수정 완료"));
    await waitFor(() => expect(requestsApi.markDone).toHaveBeenCalledWith(5));
    await waitFor(() => expect(document.querySelector(".rq-header-btn")).toBeNull());
  });

  test("요청이 없으면 아무것도 안 보임", async () => {
    requestsApi.getMine.mockImplementation(() => ok([]));
    const { container } = render(<RequestNotice />);
    await waitFor(() => expect(requestsApi.getMine).toHaveBeenCalled());
    expect(container.innerHTML).toBe("");
  });
});
