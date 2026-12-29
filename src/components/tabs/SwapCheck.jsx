// 🔁 지출 금액 · 인원이 바뀐 것 같을 때
//  SwapCheckModal : 저장 전에 물어봄 ([바꿔서 저장] · [그대로 저장] · 돌아가기)
//  SwapLiveWarning: 지출 창에서 적는 중에 바로 경고
//  SwapIssues     : 정산 화면 위 빨간 상자 – 그 달 바뀐 것 같은 지출 (누르면 그날 지출로 감)
import { expenseUnit } from "../../utils/expenseUnit";
import { needsSwapCheck, MAX_PEOPLE } from "../../utils/swapCheck";
import "./ExpenseSuggestModal.css";
import "./SwapCheck.css";

const n0 = (v) => (Number(String(v ?? "").replace(/,/g, "")) || 0).toLocaleString();
const md = (date) => {
  const [, m, d] = String(date).split("-").map(Number);
  return `${m}/${d}`;
};

export function SwapCheckModal({ form, level, onSwap, onKeep, onClose }) {
  if (!form || !level) return null;
  const unit = expenseUnit(form.expenseType);
  return (
    <div className="es-bg" onClick={onClose}>
      <div className="es-box" role="dialog" aria-label="금액 인원 확인" onClick={(e) => e.stopPropagation()}>
        <h3 className="es-title">{level === "swap" ? "🔁 금액과 인원이 바뀐 것 같아요" : "🔎 인원이 맞나요?"}</h3>
        <p className="es-text">
          항목: <b>{form.expenseType}</b>
          <br />
          금액 <b>{n0(form.amount)}원</b> × 인원{" "}
          <b>
            {n0(form.headcount)}
            {unit}
          </b>
          <br />
          {level === "swap"
            ? "금액이 너무 작고 인원이 너무 많아요. 두 칸이 바뀌지 않았나요?"
            : "한 팀 인원으로는 너무 많아요. 금액 칸에 적을 숫자가 아닌지 확인해 주세요."}
        </p>
        {level === "swap" && (
          <div className="es-picks">
            <button type="button" className="btn-primary" onClick={onSwap}>
              바꿔서 저장 ({n0(form.headcount)}원 × {n0(form.amount)}
              {unit})
            </button>
          </div>
        )}
        <div className="es-btns">
          <button type="button" className="btn-outline" onClick={onClose}>
            돌아가기
          </button>
          <button type="button" className="btn-outline" onClick={onKeep}>
            그대로 저장
          </button>
        </div>
      </div>
    </div>
  );
}

// 적는 중에 바로 보이는 경고 (지출 창 금액 · 인원 칸 아래)
export function SwapLiveWarning({ form, row = null }) {
  const level = needsSwapCheck(form, row);
  if (!level) return null;
  return (
    <p className="swap-live" role="alert">
      ⚠{" "}
      {level === "swap"
        ? "인원이 너무 많고 금액이 너무 작아요. 금액 칸과 인원 칸이 바뀌지 않았나요?"
        : `인원이 ${MAX_PEOPLE}명이 넘어요. 금액 칸에 적을 숫자가 아닌지 확인해 주세요.`}
    </p>
  );
}

// 위 상자에는 🔴 바뀐 것 같음만 (🟠 인원 확인은 진짜일 수도 있어서 저장할 때만 물어봄)
//  onCheck: [✔ 맞아요] – 제대로 적은 거면 확인 표시 (서버에 저장 → 가이드 · 관리자 둘 다 빠짐)
export function SwapIssues({ issues: all, onPick, onCheck }) {
  const issues = (all || []).filter((e) => e.level === "swap");
  if (issues.length === 0) return null;
  return (
    <div className="swap-box" role="status">
      <div className="swap-title">확인할 지출이 {issues.length}건 있어요</div>
      <div className="swap-list">
        {issues.map((e, i) => (
          <div key={e.id ?? i} className={`swap-item is-${e.level}`}>
            <div className="swap-what">
              <b>{md(e.date)}</b> {e.expenseType} · 인원 <b>{n0(e.headcount)}
              {expenseUnit(e.expenseType)}</b> × 금액 <b>{n0(e.amount)}원</b>
            </div>
            <div className="swap-ask">
              <span className="swap-q">인원과 금액을 반대로 적으셨나요?</span>
              <span className="swap-btns">
                <button
                  type="button"
                  className="swap-yes"
                  aria-label={`${md(e.date)} ${e.expenseType} 네, 반대로 적었어요`}
                  onClick={() => onPick(e)}
                >
                  네, 고칠게요
                </button>
                {onCheck && e.id != null && (
                  <button
                    type="button"
                    className="swap-no"
                    aria-label={`${md(e.date)} ${e.expenseType} 아니요, 제대로 적었어요`}
                    onClick={() => onCheck(e)}
                  >
                    아니요, 맞게 적었어요
                  </button>
                )}
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="swap-hint">[네, 고칠게요]를 누르면 그날 지출로 가요. 수정을 눌러 두 칸을 바꿔 주세요. 제대로 적은 거면 [아니요, 맞게 적었어요]를 눌러 주세요.</div>
    </div>
  );
}
