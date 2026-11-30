import client from "./client";

// 📢 공지 · ✉️ 요청 (관리자 → 영업·가이드)
export const requestsApi = {
  // 관리자
  getTargets: () => client.get(`/requests/admin/targets`),
  getAll: () => client.get(`/requests/admin`),
  // type: "NOTICE" (📢 공지 – 제목 필수) / "REQUEST" (✉️ 요청)
  send: (toUsernames, content, { type = "REQUEST", title = "" } = {}) =>
    client.post(`/requests/admin`, { toUsernames, content, type, title }),
  remove: (id) => client.delete(`/requests/admin/${id}`),
  // 공지 한 건 (같이 보낸 사람 모두에게서) 삭제
  removeBatch: (batchId) => client.delete(`/requests/admin/batch/${batchId}`),
  // 받는 사람
  getMine: () => client.get(`/requests/mine`),
  markRead: (id) => client.post(`/requests/${id}/read`),
  markDone: (id) => client.post(`/requests/${id}/done`),
};
