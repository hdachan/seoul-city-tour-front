// 금액 칸 보조: 쉼표 찍기 · 숫자만 남기기

const digits = (v) => String(v ?? "").replace(/[^0-9]/g, "").replace(/^0+(?=d)/, "");

// "70000" → "70,000"
export const withComma = (v) => {
  const d = digits(v);
  return d ? Number(d).toLocaleString("ko-KR") : "";
};

// "70,000원" → "70000"
export const onlyDigits = digits;
