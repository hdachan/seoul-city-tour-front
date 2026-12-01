import { fmtWon, isPersonal } from "./salesShared";
import "./sales.css";

// ──── 법인카드 표 (+ 합계) ────
export default function ReceiptTable({ receipts, showMenu, renderMenu }) {
  const sum = (key) => receipts.reduce((s, r) => s + (r[key] || 0), 0);
  return (
    <div className="sac-table-wrap sl-tab-panel sl-scroll-x">
      <table className="sac-table sl-min-600">
        <thead>
          <tr>
            <th>날짜</th>
            <th>신용카드 번호</th>
            <th className="sl-num">총금액</th>
            <th className="sl-num">공급가액</th>
            <th className="sl-num">VAT</th>
            <th>사업자</th>
            <th>상호</th>
            <th>사용 이유</th>
            {showMenu && <th></th>}
          </tr>
        </thead>
        <tbody>
          {receipts.length === 0 ? (
            <tr>
              <td colSpan={9} className="sl-empty-cell is-tall">
                내역 없음
              </td>
            </tr>
          ) : (
            receipts.map((r) => (
              <tr key={r.id} className={isPersonal(r) ? "is-personal-row" : ""}>
                <td className="sl-cell-date">
                  {r.date}
                  {isPersonal(r) && <span className="sl-personal-tag">개인</span>}
                </td>
                <td className="sl-cell-ellipsis">{r.content || "-"}</td>
                <td className="sl-num sl-cell-amount">
                  {r.totalAmount ? fmtWon(r.totalAmount) : "-"}
                </td>
                <td className="sl-num sl-cell-supply">
                  {r.supplyAmount ? fmtWon(r.supplyAmount) : "-"}
                </td>
                <td className="sl-num sl-cell-vat">{r.vat ? fmtWon(r.vat) : "-"}</td>
                <td className="sl-small">{r.businessNumber || "-"}</td>
                <td className="sl-cell-ellipsis is-narrow sl-small">{r.companyName || "-"}</td>
                <td className="sl-cell-ellipsis sl-small">{r.note || "-"}</td>
                {showMenu && <td className="sl-cell-menu">{renderMenu(r)}</td>}
              </tr>
            ))
          )}
        </tbody>
        {receipts.length > 0 && (
          <tfoot>
            <tr>
              <td colSpan={2} className="sl-text-blue">
                합계
              </td>
              <td className="sl-num sl-nowrap sl-text-blue">{fmtWon(sum("totalAmount"))}</td>
              <td className="sl-num sl-nowrap sl-text-sub">{fmtWon(sum("supplyAmount"))}</td>
              <td className="sl-num sl-nowrap sl-text-green">{fmtWon(sum("vat"))}</td>
              <td colSpan={showMenu ? 4 : 3}></td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
