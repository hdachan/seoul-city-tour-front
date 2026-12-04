import { withComma, onlyDigits } from "../../utils/moneyText";
import "./MoneyInput.css";

// 금액 칸 (가이드 정산 · 정산관리 공용)
//  - 폰에서 숫자 키패드만 뜸, 쉼표 찍어서 보여줌, 뒤에 "원"
//  - 저장 값은 지금처럼 숫자 글자 ("70000")
export default function MoneyInput({ value, onChange, placeholder = "금액", ariaLabel }) {
  return (
    <div className="money-input">
      <input
        type="text"
        inputMode="numeric"
        aria-label={ariaLabel}
        autoComplete="off"
        placeholder={placeholder}
        value={withComma(value)}
        onChange={(e) => onChange(onlyDigits(e.target.value))}
      />
      <span className="money-won">원</span>
    </div>
  );
}
