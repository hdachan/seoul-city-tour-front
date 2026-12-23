import { useEffect, useState } from "react";
import { fetchAdminStats, fetchAdminOptionStats, fetchAdminDetailStats } from "../../../api/auth";
import OptionStatsTable from "./OptionStatsTable";
import FeeOptionTable from "./FeeOptionTable";
import "./GuideDetailStatsTab.css";

const fmt = (n) => Number(n).toLocaleString();

// 📊 가이드 정산 통계 안의 두 탭 (년 · 월은 GuideStatsHub 에서 받음)
//  part="fee"    → 🧾 일비 · 3.3%: 가이드별 일비 · 3.3% 신고액 · 실수령 · 투어비용 + 아래 💵 일비옵션별
//  part="option" → 🎟 옵션별: 그 달 옵션 합계
export default function GuideAdminStatsTab({ year, month, part = "fee" }) {
  const [stats, setStats] = useState([]);
  const [optionStats, setOptionStats] = useState([]);
  const [feeDetail, setFeeDetail] = useState(null); // 일비옵션별 표에 쓸 상세 자료 (못 불러오면 null)
  const [optionDetail, setOptionDetail] = useState(null); // 옵션을 누르면 볼 가이드별 내역 (못 불러오면 합계 표만)
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    const req =
      part === "fee"
        ? Promise.all([
            fetchAdminStats(year, month),
            fetchAdminDetailStats(year, month).catch(() => ({ data: null })),
          ]).then(([r, d]) => {
            if (!alive) return;
            setStats(r.data);
            setFeeDetail(d.data);
          })
        : Promise.all([
            fetchAdminOptionStats(year, month),
            fetchAdminDetailStats(year, month).catch(() => ({ data: null })),
          ]).then(([r, d]) => {
            if (!alive) return;
            setOptionStats(r.data);
            setOptionDetail(d.data);
          });
    req
      .catch(() => alive && setError("데이터를 불러오지 못했습니다."))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [year, month, part]);

  return (
    <div style={{ padding: "8px 0" }}>
      {error && (
        <div style={{ color: "#dc2626", padding: "12px", textAlign: "center" }}>
          ⚠ {error}
        </div>
      )}
      {loading && (
        <div style={{ textAlign: "center", padding: "2rem", color: "#aaa" }}>
          불러오는 중...
        </div>
      )}

      {!loading && part === "fee" && (
        <div className="gds-table-wrap" style={{ maxWidth: 820 }}>
          <table className="gds-table">
            <thead>
              <tr>
                <th>성명</th>
                <th>일비</th>
                <th>3.3% 신고액</th>
                <th>실수령액 (일비)</th>
                <th>투어비용</th>
              </tr>
            </thead>
            <tbody>
              {stats.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: "2.5rem", color: "#9ca3af" }}>
                    데이터가 없습니다.
                  </td>
                </tr>
              ) : (
                stats.map((g, i) => (
                  <tr key={i}>
                    <td style={{ fontWeight: 600 }}>{g.name}</td>
                    <td>{fmt(g.dailyFee)}</td>
                    <td style={{ color: "#b91c1c" }}>- {fmt(g.tax)}</td>
                    <td style={{ fontWeight: 600 }}>{fmt(g.actualDailyFee)}</td>
                    <td style={{ fontWeight: 700, color: g.tourNet < 0 ? "#dc2626" : "#111827" }}>
                      {fmt(g.tourNet)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {stats.length > 0 && (
              <tfoot>
                <tr>
                  <td>합계</td>
                  <td>{fmt(stats.reduce((s, g) => s + g.dailyFee, 0))}</td>
                  <td style={{ color: "#b91c1c" }}>- {fmt(stats.reduce((s, g) => s + g.tax, 0))}</td>
                  <td>{fmt(stats.reduce((s, g) => s + g.actualDailyFee, 0))}</td>
                  <td>{fmt(stats.reduce((s, g) => s + g.tourNet, 0))}</td>
                </tr>
              </tfoot>
            )}
          </table>
          <div className="gds-note" style={{ margin: 0, padding: "8px 12px", borderTop: "1px solid #eef0f2" }}>
            단위: 원 · 실수령액 = 일비 − 3.3%
          </div>
        </div>
      )}
      {!loading && part === "fee" && <FeeOptionTable data={feeDetail} />}

      {!loading && part === "option" && <OptionStatsTable rows={optionStats} detail={optionDetail} />}
    </div>
  );
}
