import { offNote } from "./TotalStats";

const u = { workDates: ["2026-12-21"], personalKmByDate: { "2026-12-20": 1234 } };

test("휴무 칸 설명 – 기록 종류에 따라", () => {
  expect(offNote(u, "2026-12-20", false)).toBe("");
  expect(offNote(u, "2026-12-20", true)).toBe(" · 개인사용 1,234km");
  expect(offNote(u, "2026-12-21", true)).toBe(" · ⚠ 업무 기록 있음");
  expect(offNote(u, "2026-12-22", true)).toBe(" · 개인 기록 있음"); // 개인주유만
  expect(offNote({}, "2026-12-20", true)).toBe(" (기록 있음)"); // 예전 서버
});
