// 💡 "기타"로 적은 지출 비고가 이미 있는 항목과 맞는지 찾기
// 항목 이름 + 관리자가 적어 둔 "찾는 말" 중 하나라도 비고에 들어 있으면 그 항목을 추천
// 띄어쓰기 · 기호 · 대소문자는 무시 ("가이드 식대" = "가이드식대")
import { ETC_EXPENSE, isBookExpense } from "./expenseUnit";

export const normalizeWord = (s) =>
  String(s || "").toLowerCase().replace(/[^0-9a-z\u3131-\u318e\uac00-\ud7a3]/g, "");

// "식대, 식비\n점심" → ["식대","식비","점심"] (빈 칸 · 중복 제거)
export const splitKeywords = (text) => [
  ...new Set(
    String(text || "")
      .split(/[,，\n]/)
      .map((w) => w.trim())
      .filter(Boolean),
  ),
];

// 반환: [{ name, word }] — word는 비고에서 찾은 말. 긴 말로 맞은 항목이 앞
// 기타 자신과 북한책(권수만 적는 항목)은 추천하지 않음
export const suggestExpenseCategories = (memo, categories) => {
  const text = normalizeWord(memo);
  if (!text) return [];
  const found = [];
  const seen = new Set();
  for (const c of categories || []) {
    const name = c?.name;
    if (!name || name === ETC_EXPENSE || isBookExpense(name) || seen.has(name)) continue;
    let best = "";
    for (const w of [name, ...splitKeywords(c.keywords)]) {
      const n = normalizeWord(w);
      if (n && text.includes(n) && n.length > normalizeWord(best).length) best = w;
    }
    if (best) {
      seen.add(name);
      found.push({ name, word: best });
    }
  }
  return found.sort((a, b) => normalizeWord(b.word).length - normalizeWord(a.word).length);
};
