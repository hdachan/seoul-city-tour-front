import * as XLSX from "xlsx";
import { toDateStr } from "../../../utils/dateUtils";
import "./sales.css";

// 전체 통계 인쇄 – 비고 칸에 적을 내용 (성명 기준)
const PRINT_NOTES = { 김성원: "경유", 김윤식: "bus" };

// 휴무인 날 달력 칸 설명 뒤에 붙는 글
//   업무 · 주유(법인) 기록 있음 → " · ⚠ 업무 기록 있음"
//   개인사용만 → " · 개인사용 12km" (거리 0이면 " · 개인 기록 있음")
//   예전 서버(workDates 없음) → 예전처럼 " (기록 있음)"
export const offNote = (u, date, hasEntry) => {
  if (!hasEntry) return "";
  if (!Array.isArray(u.workDates)) return " (기록 있음)";
  if (u.workDates.includes(date)) return " · ⚠ 업무 기록 있음";
  const km = Number(u.personalKmByDate?.[date]) || 0;
  return km > 0 ? ` · 개인사용 ${km.toLocaleString()}km` : " · 개인 기록 있음";
};

export default function TotalStats({
  summary,
  year,
  month,
  years,
  months,
  onYearChange,
  onMonthChange,
  onUserClick,
  renderTop, // 맨 위에 그릴 것 ({ downloadExcel, printReport } 를 받음 – 📥 엑셀 · 인쇄 받기 칸)
}) {
  const fmt = (n) => Number(n || 0).toLocaleString();
  const fmtWon = (n) => fmt(n) + "원";
  const pad2 = (n) => String(n).padStart(2, "0");

  const now = new Date();
  const isCurrentMonth =
    year === now.getFullYear() && month === now.getMonth() + 1;
  const daysInMonth = new Date(year, month, 0).getDate();
  const todayDay = isCurrentMonth ? now.getDate() : daysInMonth;
  const today = toDateStr(now);

  const allDays = Array.from(
    { length: todayDay },
    (_, i) => `${year}-${pad2(month)}-${pad2(i + 1)}`,
  );
  const firstDow = new Date(year, month - 1, 1).getDay();
  const calOffset = firstDow === 0 ? 6 : firstDow - 1;

  const totalDist = summary.reduce((s, u) => s + (u.totalDist || 0), 0);
  const totalFuelL = summary.reduce((s, u) => s + (u.totalFuelL || 0), 0);
  const totalFuelC = summary.reduce((s, u) => s + (u.totalFuelC || 0), 0);
  const avgKmL = totalFuelL > 0 ? (totalDist / totalFuelL).toFixed(1) : "-";
  const sumOf = (key) => summary.reduce((s, u) => s + (u[key] || 0), 0);
  const workDist = sumOf("workDist");
  const personalDist = sumOf("personalDist");
  const companyFuelL = sumOf("companyFuelL");
  const personalFuelL = sumOf("personalFuelL");
  const companyFuelC = sumOf("companyFuelC");
  const personalFuelC = sumOf("personalFuelC");
  const receiptTotal = sumOf("receiptTotal");
  const receiptCount = sumOf("receiptCount");
  const receiptPersonal = sumOf("receiptPersonal");

  // 총합 아래 작은 글씨 (법인·업무 / 개인)
  const Split = ({ a, b, aLabel, bLabel, align = "right" }) => (
    <div
      style={{
        fontSize: "10.5px",
        fontWeight: 400,
        color: "#999",
        marginTop: "2px",
        textAlign: align,
        whiteSpace: "nowrap",
      }}
    >
      {aLabel} {a} /{" "}
      <span style={{ color: "#6d28d9" }}>
        {bLabel} {b}
      </span>
    </div>
  );

  // 엑셀 다운로드
  const downloadExcel = () => {
    const wb = XLSX.utils.book_new();
    const title = [[`${month}월 주행 거리 및 주유 내역`, "", "", "", ""]];
    const header = [
      [
        "성명",
        `${month}월 운행 내역(km)`,
        "총 주유 내역(L)",
        "평균거리(km/L)",
        "총 주유 금액",
      ],
    ];
    // 엑셀은 개인 제외 (업무 거리 / 법인 주유만)
    const rows = summary.map((u) => {
      const dist = u.workDist || 0;
      const fuelL = u.companyFuelL || 0;
      const fuelC = u.companyFuelC || 0;
      const avg = fuelL > 0 ? (dist / fuelL).toFixed(1) : "";
      return [
        u.name,
        dist > 0 ? dist : "",
        fuelL > 0 ? fuelL.toFixed(2) : "",
        avg,
        fuelC > 0 ? fuelC : "",
      ];
    });
    const ws = XLSX.utils.aoa_to_sheet([...title, ...header, ...rows]);
    ws["!cols"] = [
      { wch: 12 },
      { wch: 18 },
      { wch: 16 },
      { wch: 16 },
      { wch: 16 },
    ];
    ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 4 } }];

    // 헤더 행(1번) 회색 배경
    const headerCols = ["A", "B", "C", "D", "E"];
    headerCols.forEach((col) => {
      const cell = ws[col + "2"];
      if (cell) {
        cell.s = {
          fill: { fgColor: { rgb: "D9D9D9" } },
          font: { bold: true },
          alignment: { horizontal: "center" },
          border: {
            top: { style: "thin" },
            bottom: { style: "thin" },
            left: { style: "thin" },
            right: { style: "thin" },
          },
        };
      }
    });

    ws["!pageSetup"] = {
      orientation: "landscape",
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    };
    XLSX.utils.book_append_sheet(wb, ws, `${month}월 주행거리`);
    XLSX.writeFile(wb, `${year}년_${month}월_주행거리및주유내역.xlsx`);
  };

  // 인쇄
  const printReport = () => {
    // 운행 · 주유 · 평균은 업무 / 법인 기준, 개인 칸은 따로 (개인 거리 · 개인 주유금액), 맨 아래 총계
    const cells = (dist, pDist, fuelL, fuelC, pFuelC) => `
        <td>${dist > 0 ? fmt(dist) + "km" : ""}</td>
        <td>${pDist > 0 ? fmt(pDist) + "km" : ""}</td>
        <td>${fuelL > 0 ? fuelL.toFixed(0) + " ℓ" : ""}</td>
        <td>${fuelL > 0 ? (dist / fuelL).toFixed(1) + "km" : ""}</td>
        <td>${fuelC > 0 ? fmt(fuelC) : ""}</td>
        <td>${pFuelC > 0 ? fmt(pFuelC) : ""}</td>`;
    const rows = summary
      .map(
        (u) => `<tr>
        <td>${u.name}</td>${cells(
          u.workDist || 0,
          u.personalDist || 0,
          u.companyFuelL || 0,
          u.companyFuelC || 0,
          u.personalFuelC || 0,
        )}
        <td>${PRINT_NOTES[u.name] || ""}</td>
      </tr>`,
      )
      .join("");
    // 총계는 주유 금액 합계만 (거리 · 주유량 · 평균은 비움)
    const totalRow = `<tr class="total">
        <td>총 계</td>${cells(0, 0, 0, companyFuelC, personalFuelC)}
        <td></td>
      </tr>`;

    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: '맑은 고딕', sans-serif; padding: 15mm 20mm; }
      .top { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px; }
      h2 { font-size: 20pt; font-weight: bold; letter-spacing: 2px; }
      .approval { border-collapse: collapse; font-size: 12pt; }
      .approval td { border: 1px solid #000; width: 95px; text-align: center; padding: 6px; }
      .approval tr:first-child td { height: 32px; font-weight: bold; vertical-align: middle; }
      .approval tr:last-child td { height: 75px; }
      table.main tr.total td { font-weight: bold; background: #f0f0f0; }
      table.main { width: 100%; border-collapse: collapse; font-size: 11pt; margin-top: 10px; }
      table.main th { border: 1px solid #000; padding: 10px 8px; text-align: center; font-weight: bold; background: #f8f8f8; }
      table.main td { border: 1px solid #000; padding: 10px 8px; text-align: center; height: 40px; }
      @media print { @page { size: A4 landscape; margin: 10mm 15mm; } }
    </style></head><body>
    <div class="top">
      <h2>${month}월 주행 거리 및 주유 내역</h2>
      <table class="approval">
        <tr><td>부사장</td><td>대표이사</td></tr>
        <tr><td>&nbsp;</td><td>&nbsp;</td></tr>
      </table>
    </div>
    <table class="main">
      <thead><tr>
        <th>성 명</th>
        <th>${month}월 운행 내역(km)</th>
        <th>개인(km)</th>
        <th>총 주유 내역</th>
        <th>평균거리(km/L)</th>
        <th>총 주유 금액</th>
        <th>개인 주유 금액</th>
        <th>비고</th>
      </tr></thead>
      <tbody>${rows}${totalRow}</tbody>
    </table>
    <script>window.onload=()=>{window.print();window.close();}</script>
    </body></html>`;
    const w = window.open("", "_blank");
    w.document.write(html);
    w.document.close();
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {renderTop?.({ downloadExcel, printReport })}
      {/* 필터 (전체 통계 엑셀 · 인쇄는 맨 위 받기 칸 안으로) */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <select
          value={year}
          onChange={(e) => onYearChange(Number(e.target.value))}
          style={{
            padding: "7px 12px",
            border: "1.5px solid #d8dce3",
            borderRadius: "7px",
            fontSize: "13px",
            outline: "none",
            background: "#fff",
          }}
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}년
            </option>
          ))}
        </select>
        <select
          value={month}
          onChange={(e) => onMonthChange(Number(e.target.value))}
          style={{
            padding: "7px 12px",
            border: "1.5px solid #d8dce3",
            borderRadius: "7px",
            fontSize: "13px",
            outline: "none",
            background: "#fff",
          }}
        >
          {months.map((m) => (
            <option key={m} value={m}>
              {m}월
            </option>
          ))}
        </select>
        <span style={{ fontSize: "12px", color: "#888" }}>
          {isCurrentMonth ? `${todayDay}일 경과` : `총 ${daysInMonth}일`}
        </span>
      </div>

      {/* ① 합산 카드 */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: "12px",
        }}
      >
        {[
          {
            label: "총 운행거리",
            value: `${fmt(totalDist)}km`,
            sub: [`업무 ${fmt(workDist)}km`, `개인 ${fmt(personalDist)}km`],
            color: "#1557b0",
            bg: "#eff6ff",
            icon: "🚗",
          },
          {
            label: "총 주유량",
            value: `${totalFuelL.toFixed(1)}L`,
            sub: [
              `법인 ${companyFuelL.toFixed(1)}L`,
              `개인 ${personalFuelL.toFixed(1)}L`,
            ],
            color: "#92400e",
            bg: "#fffbeb",
            icon: "⛽",
          },
          {
            label: "평균 연비",
            value: `${avgKmL}km/L`,
            color: "#059669",
            bg: "#f0fdf4",
            icon: "📊",
          },
          {
            label: "총 주유금액",
            value: fmtWon(totalFuelC),
            sub: [
              `법인 ${fmtWon(companyFuelC)}`,
              `개인 ${fmtWon(personalFuelC)}`,
            ],
            color: "#7c3aed",
            bg: "#faf5ff",
            icon: "💰",
          },
          {
            label: "법인카드 지출",
            value: fmtWon(receiptTotal),
            sub: [
              `법인 ${fmtWon(receiptTotal - receiptPersonal)}`,
              `개인 ${fmtWon(receiptPersonal)}`,
              `${fmt(receiptCount)}건`,
            ],
            color: "#0f766e",
            bg: "#f0fdfa",
            icon: "💳",
          },
        ].map((s) => (
          <div
            key={s.label}
            style={{
              background: s.bg,
              borderRadius: "12px",
              padding: "16px 18px",
              border: `1px solid ${s.color}22`,
            }}
          >
            <div
              style={{
                fontSize: "11px",
                color: s.color,
                marginBottom: "6px",
                fontWeight: 600,
                opacity: 0.8,
              }}
            >
              {s.icon} {s.label}
            </div>
            <div style={{ fontSize: "22px", fontWeight: 800, color: s.color }}>
              {s.value}
            </div>
            {s.sub && (
              <div
                style={{
                  fontSize: "11px",
                  color: "#888",
                  marginTop: "4px",
                  display: "flex",
                  gap: "8px",
                  flexWrap: "wrap",
                }}
              >
                <span>{s.sub[0]}</span>
                <span style={{ color: "#6d28d9" }}>{s.sub[1]}</span>
                {s.sub[2] && <span>{s.sub[2]}</span>}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* ② 입력 현황 - 잔디만 */}
      <div>
        <p
          style={{
            fontSize: "13px",
            fontWeight: 700,
            color: "#1a1a2e",
            marginBottom: "10px",
          }}
        >
          📋 입력 현황
          <span style={{ fontSize: "11px", fontWeight: 500, color: "#888", marginLeft: "10px" }}>
            <Swatch color="#22c55e" /> 입력 <Swatch color="#fee2e2" /> 미입력 <Swatch color="#a855f7" /> 휴무
          </span>
        </p>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: "12px",
          }}
        >
          {summary.map((u) => {
            const enteredSet = new Set(u.enteredDates || []);
            // 🏖 휴무로 적은 날은 미입력으로 치지 않음
            const offMap = Object.fromEntries((u.holidays || []).map((h) => [h.date, h.reason]));
            const missingDays = allDays.filter((d) => !enteredSet.has(d) && offMap[d] === undefined);
            const allGood = missingDays.length === 0;

            return (
              <div
                key={u.username}
                role="button"
                tabIndex={0}
                onClick={() => onUserClick && onUserClick(u)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && onUserClick) onUserClick(u);
                }}
                style={{
                  background: "#fff",
                  borderRadius: "12px",
                  border: `1.5px solid ${allGood ? "#86efac" : "#fed7aa"}`,
                  padding: "14px 16px",
                  cursor: onUserClick ? "pointer" : "default",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "10px",
                  }}
                >
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: "14px",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <span>{u.name}</span>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div
                      style={{
                        fontSize: "15px",
                        fontWeight: 700,
                        color: "#1557b0",
                      }}
                    >
                      {fmt(u.totalDist || 0)}km
                    </div>
                    {u.totalFuelC > 0 && (
                      <div style={{ fontSize: "11px", color: "#7c3aed" }}>
                        {fmtWon(u.totalFuelC)}
                      </div>
                    )}
                    {u.receiptTotal > 0 && (
                      <div style={{ fontSize: "11px", color: "#0f766e" }}>
                        💳 {fmtWon(u.receiptTotal)}
                      </div>
                    )}
                  </div>
                </div>
                {/* 잔디 달력 */}
                <div style={{ overflowX: "auto" }}>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(7, 16px)",
                      gap: "2px",
                      marginBottom: "2px",
                    }}
                  >
                    {["월", "화", "수", "목", "금", "토", "일"].map((d) => (
                      <div
                        key={d}
                        style={{
                          fontSize: "8px",
                          color: "#bbb",
                          textAlign: "center",
                          fontWeight: 600,
                        }}
                      >
                        {d}
                      </div>
                    ))}
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(7, 16px)",
                      gap: "2px",
                    }}
                  >
                    {Array.from({ length: calOffset }).map((_, i) => (
                      <div
                        key={`off-${i}`}
                        style={{ width: "16px", height: "16px" }}
                      />
                    ))}
                    {allDays.map((dateStr) => {
                      const day = parseInt(dateStr.split("-")[2]);
                      const hasEntry = enteredSet.has(dateStr);
                      const isOff = offMap[dateStr] !== undefined;
                      const isToday = dateStr === today;
                      return (
                        <div
                          key={dateStr}
                          title={`${month}/${day}${
                            isOff ? ` 휴무: ${offMap[dateStr]}${offNote(u, dateStr, hasEntry)}` : hasEntry ? " ✓" : " 미입력"
                          }`}
                          style={{
                            width: "16px",
                            height: "16px",
                            borderRadius: "3px",
                            background: isOff ? "#a855f7" : hasEntry ? "#22c55e" : "#fee2e2",
                            outline: isToday ? "2px solid #1557b0" : "none",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "7px",
                              color: isOff || hasEntry ? "#fff" : "#dc2626",
                              fontWeight: 700,
                            }}
                          >
                            {day}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ③ 사람별 통계 표 */}
      <div>
        <p
          style={{
            fontSize: "13px",
            fontWeight: 700,
            color: "#1a1a2e",
            marginBottom: "10px",
          }}
        >
          👤 사람별 통계
        </p>
        <div
          style={{
            background: "#fff",
            borderRadius: "12px",
            border: "1px solid #e8eaed",
            overflowX: "auto",
          }}
        >
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: "13px",
            }}
          >
            <thead>
              <tr
                style={{
                  background: "#f8f9fb",
                  borderBottom: "1px solid #e8eaed",
                }}
              >
                {[
                  "이름",
                  `${month}월 운행거리`,
                  "총 주유량",
                  "평균 연비",
                  "총 주유금액",
                  "법인카드 지출",
                ].map((h, i) => (
                  <th
                    key={h}
                    style={{
                      padding: "11px 14px",
                      textAlign: i === 0 ? "left" : "right",
                      fontSize: "11px",
                      fontWeight: 600,
                      color: "#888",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {summary.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      textAlign: "center",
                      padding: "2.5rem",
                      color: "#bbb",
                    }}
                  >
                    데이터 없음
                  </td>
                </tr>
              ) : (
                summary.map((u) => {
                  const avg =
                    u.totalFuelL > 0
                      ? (u.totalDist / u.totalFuelL).toFixed(1) + "km/L"
                      : "-";
                  return (
                    <tr
                      key={u.username}
                      style={{ borderBottom: "1px solid #f0f2f5" }}
                    >
                      <td style={{ padding: "12px 14px" }}>
                        <span
                          onClick={() => onUserClick && onUserClick(u)}
                          style={{
                            fontWeight: 700,
                            color: onUserClick ? "#1557b0" : "#1a1a2e",
                            cursor: onUserClick ? "pointer" : "default",
                            textDecoration: onUserClick ? "underline" : "none",
                            textUnderlineOffset: "3px",
                          }}
                        >
                          {u.name}
                        </span>
                      </td>
                      <td
                        style={{
                          padding: "12px 14px",
                          textAlign: "right",
                          fontWeight: 600,
                          color: "#1557b0",
                        }}
                      >
                        {u.totalDist > 0 ? `${fmt(u.totalDist)}km` : "-"}
                        {u.totalDist > 0 && (
                          <Split
                            aLabel="업무"
                            a={`${fmt(u.workDist)}km`}
                            bLabel="개인"
                            b={`${fmt(u.personalDist)}km`}
                          />
                        )}
                      </td>
                      <td
                        style={{
                          padding: "12px 14px",
                          textAlign: "right",
                          color: "#92400e",
                        }}
                      >
                        {u.totalFuelL > 0 ? `${u.totalFuelL.toFixed(2)}L` : "-"}
                        {u.totalFuelL > 0 && (
                          <Split
                            aLabel="법인"
                            a={`${(u.companyFuelL || 0).toFixed(2)}L`}
                            bLabel="개인"
                            b={`${(u.personalFuelL || 0).toFixed(2)}L`}
                          />
                        )}
                      </td>
                      <td
                        style={{
                          padding: "12px 14px",
                          textAlign: "right",
                          color: "#059669",
                        }}
                      >
                        {avg}
                      </td>
                      <td
                        style={{
                          padding: "12px 14px",
                          textAlign: "right",
                          color: "#7c3aed",
                        }}
                      >
                        {u.totalFuelC > 0 ? fmtWon(u.totalFuelC) : "-"}
                        {u.totalFuelC > 0 && (
                          <Split
                            aLabel="법인"
                            a={fmtWon(u.companyFuelC)}
                            bLabel="개인"
                            b={fmtWon(u.personalFuelC)}
                          />
                        )}
                      </td>
                      <td
                        style={{
                          padding: "12px 14px",
                          textAlign: "right",
                          color: "#0f766e",
                        }}
                      >
                        {u.receiptTotal > 0 ? fmtWon(u.receiptTotal) : "-"}
                        {u.receiptTotal > 0 && (
                          <Split
                            aLabel="법인"
                            a={fmtWon(u.receiptTotal - (u.receiptPersonal || 0))}
                            bLabel="개인"
                            b={fmtWon(u.receiptPersonal)}
                          />
                        )}
                        {u.receiptCount > 0 && (
                          <div style={{ fontSize: "10.5px", fontWeight: 400, color: "#888" }}>
                            {fmt(u.receiptCount)}건
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr
                style={{
                  background: "#f0f4ff",
                  borderTop: "2px solid #e8eaed",
                }}
              >
                <td
                  style={{
                    padding: "10px 14px",
                    fontWeight: 700,
                    color: "#1557b0",
                  }}
                >
                  합계
                </td>
                <td
                  style={{
                    padding: "10px 14px",
                    textAlign: "right",
                    fontWeight: 700,
                    color: "#1557b0",
                  }}
                >
                  {fmt(totalDist)}km
                  <Split
                    aLabel="업무"
                    a={`${fmt(workDist)}km`}
                    bLabel="개인"
                    b={`${fmt(personalDist)}km`}
                  />
                </td>
                <td
                  style={{
                    padding: "10px 14px",
                    textAlign: "right",
                    fontWeight: 700,
                    color: "#92400e",
                  }}
                >
                  {totalFuelL.toFixed(2)}L
                  <Split
                    aLabel="법인"
                    a={`${companyFuelL.toFixed(2)}L`}
                    bLabel="개인"
                    b={`${personalFuelL.toFixed(2)}L`}
                  />
                </td>
                <td
                  style={{
                    padding: "10px 14px",
                    textAlign: "right",
                    fontWeight: 700,
                    color: "#059669",
                  }}
                >
                  {avgKmL}km/L
                </td>
                <td
                  style={{
                    padding: "10px 14px",
                    textAlign: "right",
                    fontWeight: 700,
                    color: "#7c3aed",
                  }}
                >
                  {fmtWon(totalFuelC)}
                  <Split
                    aLabel="법인"
                    a={fmtWon(companyFuelC)}
                    bLabel="개인"
                    b={fmtWon(personalFuelC)}
                  />
                </td>
                <td
                  style={{
                    padding: "10px 14px",
                    textAlign: "right",
                    fontWeight: 700,
                    color: "#0f766e",
                  }}
                >
                  {fmtWon(receiptTotal)}
                  <Split
                    aLabel="법인"
                    a={fmtWon(receiptTotal - receiptPersonal)}
                    bLabel="개인"
                    b={fmtWon(receiptPersonal)}
                  />
                  <div style={{ fontSize: "10.5px", fontWeight: 400, color: "#888" }}>
                    {fmt(receiptCount)}건
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* ④ 휴무 통계 (영업 휴무 탭에서 본인이 적은 날) */}
      <HolidayStats summary={summary} month={month} onUserClick={onUserClick} />
    </div>
  );
}

// 잔디 색 설명용 작은 네모
function Swatch({ color }) {
  return (
    <span
      style={{
        display: "inline-block",
        width: "10px",
        height: "10px",
        borderRadius: "2px",
        background: color,
        verticalAlign: "-1px",
        margin: "0 3px 0 6px",
      }}
    />
  );
}

// 🏖 휴무 통계: 사람별 휴무 일수 + 날짜 · 사유
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const holidayDate = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return `${m}/${d} (${WEEK[new Date(y, m - 1, d).getDay()]})`;
};

function HolidayStats({ summary, month, onUserClick }) {
  const total = summary.reduce((s, u) => s + (u.holidays || []).length, 0);
  return (
    <div>
      <p style={{ fontSize: "13px", fontWeight: 700, color: "#1a1a2e", marginBottom: "10px" }}>
        🏖 {month}월 휴무 통계
        <span style={{ fontSize: "11px", fontWeight: 500, color: "#888", marginLeft: "8px" }}>
          전체 {total}일
        </span>
      </p>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "12px",
        }}
      >
        {summary.map((u) => {
          const list = u.holidays || [];
          return (
            <div
              key={u.username}
              style={{
                background: "#fff",
                borderRadius: "12px",
                border: `1.5px solid ${list.length ? "#d8b4fe" : "#e8eaed"}`,
                padding: "12px 14px",
                cursor: onUserClick ? "pointer" : "default",
              }}
              role="button"
              tabIndex={0}
              onClick={() => onUserClick && onUserClick(u)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && onUserClick) onUserClick(u);
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: list.length ? "8px" : 0,
                }}
              >
                <b style={{ fontSize: "14px" }}>{u.name}</b>
                <b style={{ fontSize: "15px", color: list.length ? "#7c3aed" : "#bbb" }}>
                  {list.length}일
                </b>
              </div>
              {list.length === 0 ? (
                <div style={{ fontSize: "12px", color: "#aaa", marginTop: "4px" }}>휴무 없음</div>
              ) : (
                list.map((h) => (
                  <div
                    key={h.date}
                    style={{
                      display: "flex",
                      gap: "10px",
                      fontSize: "13px",
                      padding: "5px 0",
                      borderTop: "1px solid #f3f4f6",
                    }}
                  >
                    <span style={{ color: "#6d28d9", fontWeight: 700, whiteSpace: "nowrap" }}>
                      {holidayDate(h.date)}
                    </span>
                    <span style={{ color: "#374151", wordBreak: "break-all" }}>{h.reason}</span>
                  </div>
                ))
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
