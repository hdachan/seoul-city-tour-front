import { viewAsHttp } from "./salesViewAs";

// 👤 관리자가 가이드 한 명의 📝 가이드 정산 화면을 "그 사람 그대로" 쓸 때
//   가이드 본인과 같은 서버 주소(/guide-form)를 부르고, 머리에 X-View-As: 그 사람 아이디 를 붙임
//   → 서버가 그 사람으로 동작: 잠금 · 입력 규칙 · 오류가 가이드 본인과 완전히 같음 (추가 · 수정 · 삭제도 실제로 저장)
//   (서버는 가이드 정산관리 권한이 있는 사람만 허용)
//   함수 이름 · 인자는 api/auth.js 의 가이드 정산 함수와 같음 (GuideFormContent 가 그대로 씀)
const q = (year, month) => (year ? `?year=${year}&month=${month}` : "");

export function guideViewAsApi(username) {
  const http = viewAsHttp(username);
  return {
    fetchExpenseCategories: (tourNameId, tourName) =>
      http.get(
        `/guide-form/expense-categories${tourNameId ? `?tourNameId=${tourNameId}` : tourName ? `?tourName=${encodeURIComponent(tourName)}` : ""}`,
      ),
    fetchGuideStats: (_u, year, month) => http.get(`/guide-form/stats`, { params: { year, month } }),
    fetchTourNames: () => http.get(`/guide-form/tour-names`),
    fetchGuideLockStatus: (year, month) => http.get(`/guide-form/lock-status${q(year, month)}`),
    fetchGuideRecords: (year, month) => http.get(`/guide-form/records${q(year, month)}`),
    fetchGuideTourOptions: (tourName) => http.get(`/guide-form/tour-options`, { params: { tourName } }),
    addGuideRecord: (data) => http.post(`/guide-form/records`, data),
    addGuideWanbulRecords: (data) => http.post(`/guide-form/records/wanbul`, data),
    updateGuideRecord: (id, data) => http.put(`/guide-form/records/${id}`, data),
    deleteGuideRecord: (id) => http.delete(`/guide-form/records/${id}`),
    fetchGuideExpense: (year, month) => http.get(`/guide-form/expense${q(year, month)}`),
    addGuideExpense: (data) => http.post(`/guide-form/expense`, data),
    updateGuideExpense: (id, data) => http.put(`/guide-form/expense/${id}`, data),
    deleteGuideExpense: (id) => http.delete(`/guide-form/expense/${id}`),
    checkGuideExpenseCount: (id) => http.put(`/guide-form/expense/${id}/count-checked`),
    fetchGuideDailyFee: (year, month) => http.get(`/guide-form/daily-fee${q(year, month)}`),
    fetchGuideFeeOptions: () => http.get(`/guide-form/daily-fee-options`),
    addGuideDailyFee: (amount, date, options) => http.post(`/guide-form/daily-fee`, { amount, date, options }),
    updateGuideDailyFee: (id, amount, date, options) =>
      http.put(`/guide-form/daily-fee/${id}`, { amount, date, options }),
    deleteGuideDailyFee: (id) => http.delete(`/guide-form/daily-fee/${id}`),
    fetchGuideDailyMemo: (year, month) => http.get(`/guide-form/daily-memo`, { params: { year, month } }),
    saveGuideDailyMemo: (date, memo) => http.put(`/guide-form/daily-memo`, { date, memo }),
  };
}
