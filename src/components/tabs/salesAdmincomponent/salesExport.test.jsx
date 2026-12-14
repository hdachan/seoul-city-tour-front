// 영업 정산 / 영업 정산관리 📥 엑셀 · 🖨 인쇄 결과 테스트
// - 영업 정산 화면의 엑셀 내용(시트)과 인쇄 화면(HTML)을 스냅샷으로 기록
// - 영업 정산관리에서 같은 사람·같은 달을 뽑으면 결과가 똑같아야 함
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import * as XLSX from "xlsx";
import SalesContent from "./SalesContent";
import SalesAdminContent from "./SalesAdminContent";
import BulkExportPanel from "./BulkExportPanel";
import { downloadDrivingExcel, printReceipt } from "./salesExport";
import { salesApi, salesAdminApi } from "../../../api/sales";

jest.mock("xlsx", () => ({ ...jest.requireActual("xlsx"), writeFile: jest.fn() }));
jest.mock("../../../api/sales", () => {
  const ok = (data) => () => Promise.resolve({ data });
  const DRIVING = [
    { id: 1, date: "2026-10-20", type: "업무", destination: "시청", departureTime: "07:00", arrivalTime: "08:00", meterReading: 900, purpose: "미팅", fuelAmount: 0, fuelCost: 0, fuelUnitPrice: 0 },
    { id: 3, date: "2026-10-21", type: "주유", meterReading: 950, fuelAmount: 30.5, fuelCost: 50000, fuelUnitPrice: 1639 },
    { id: 4, date: "2026-10-21", type: "개인주유", meterReading: null, fuelAmount: 10, fuelCost: 17000, fuelUnitPrice: 1700 },
    { id: 2, date: "2026-10-22", type: "업무", destination: "명동", departureTime: "08:00", arrivalTime: "09:00", meterReading: 1000, purpose: "", fuelAmount: 0, fuelCost: 0, fuelUnitPrice: 0 },
    { id: 5, date: "2026-10-22", type: "개인사용", meterReading: 1040, fuelAmount: 0, fuelCost: 0, fuelUnitPrice: 0 },
  ];
  const RECEIPTS = [
    { id: 5, date: "2026-10-22", category: "식대", content: "1234-5678", totalAmount: 11000, supplyAmount: 10000, vat: 1000, businessNumber: "123-45-67890", companyName: "식당" },
    { id: 6, date: "2026-10-23", category: "주차", content: "1234-5678", totalAmount: 5500, supplyAmount: 5000, vat: 500, businessNumber: "", companyName: "주차장" },
    // 새 방식: 카테고리 법인 / 개인사용 + 사용 이유 (엑셀 · 인쇄 "내 용" 칸에 사용 이유)
    { id: 7, date: "2026-10-23", category: "법인", note: "거래처 미팅 <커피>", content: "1234-5678", totalAmount: 8800, supplyAmount: 8000, vat: 800, businessNumber: "", companyName: "카페" },
    { id: 8, date: "2026-10-24", category: "개인사용", note: "개인 식사", content: "1234-5678", totalAmount: 9900, supplyAmount: 9000, vat: 900, businessNumber: "", companyName: "분식" },
  ];
  const common = {
    getLockStatus: ok({ locked: false, weekLocks: { 1: true, 2: true, 3: true, 4: false, 5: true } }),
    getCategories: ok([]),
    getDriving: ok(DRIVING),
    getDrivingDate: (...args) => Promise.resolve({ data: DRIVING.filter((d) => d.date === args[args.length - 1]) }),
    getPrevMeter: ok({ prevMeter: 850 }),
    getReceipts: ok(RECEIPTS),
    getPersonalFuelBalance: ok(null),
  };
  return {
    salesApi: {
      ...common,
      getMyCard: ok({ cardNumber: "1234-5678" }),
      getDailyNote: ok({ note: "" }),
      getStartMeter: ok({ startMeter: 800, needed: false }),
    },
    salesAdminApi: {
      ...common,
      getSummary: ok([{ username: "kim", name: "김영업", hasData: true, receiptCount: 2 }]),
      getDailyNotes: ok([]),
    },
  };
});

// 2026-10-22(목) 오전 10:30 (한국 시간) 으로 고정
const NOW = new Date("2026-10-22T10:30:00+09:00");
const RealDate = Date;
class FixedDate extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(NOW.getTime());
    else super(...args);
  }
  static now() {
    return NOW.getTime();
  }
}

let printed;
beforeEach(() => {
  global.Date = FixedDate;
  XLSX.writeFile.mockClear();
  printed = [];
  window.open = jest.fn(() => ({
    document: { open: () => {}, write: (html) => printed.push(html), close: () => {} },
    close: () => {},
  }));
  sessionStorage.setItem("username", "kim");
  sessionStorage.setItem("name", "김영업");
});
afterEach(() => {
  global.Date = RealDate;
});

// 엑셀: 파일 이름 + 시트 이름 + 칸 내용
const lastExcel = () => {
  const [wb, fileName] = XLSX.writeFile.mock.calls.at(-1);
  const sheetName = wb.SheetNames[0];
  return { fileName, sheetName, rows: XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1 }), sheet: wb.Sheets[sheetName] };
};

const clickExport = async (label) => {
  await screen.findAllByText(/명동|식당|내역/);
  fireEvent.click(await screen.findByText(label));
};

// 운행일지 / 법인카드 탭에서 엑셀 · 인쇄를 눌러 결과를 모음
async function collect(openReceiptTab) {
  const out = {};
  await clickExport("📥 엑셀");
  out.drivingExcel = lastExcel();
  await clickExport("🖨 인쇄");
  out.drivingPrint = printed.at(-1);
  openReceiptTab();
  await clickExport("📥 엑셀");
  out.receiptExcel = lastExcel();
  await clickExport("🖨 인쇄");
  out.receiptPrint = printed.at(-1);
  return out;
}

async function salesOutput() {
  render(<SalesContent />);
  await screen.findAllByText("명동", undefined, { timeout: 3000 });
  // 영업 정산은 엑셀 · 인쇄가 월간 통계 탭에 있음
  fireEvent.click(screen.getByText("📊 월간 통계"));
  fireEvent.click(screen.getByText(/엑셀 · 인쇄 받기/));
  const out = {};
  const click = (label) => fireEvent.click(screen.getByLabelText(label));
  click("운행일지 엑셀");
  out.drivingExcel = lastExcel();
  click("운행일지 인쇄");
  out.drivingPrint = printed.at(-1);
  click("카드 사용 엑셀");
  out.receiptExcel = lastExcel();
  click("카드 사용 인쇄");
  out.receiptPrint = printed.at(-1);
  return out;
}

test("영업 정산 – 엑셀 · 인쇄 결과", async () => {
  const out = await salesOutput();
  expect(out).toMatchSnapshot();
});

test("영업 정산관리 – 같은 사람 · 같은 달이면 영업 정산과 결과가 똑같음", async () => {
  const sales = await salesOutput();
  document.body.innerHTML = "";

  render(<SalesAdminContent />);
  fireEvent.click(await screen.findByText("김영업"));
  await screen.findAllByText("명동", undefined, { timeout: 3000 });
  const admin = await collect(() =>
    fireEvent.click(screen.getAllByText("💳 카드 사용").find((el) => el.tagName === "BUTTON")),
  );
  expect(admin).toEqual(sales);
  expect(printed).toHaveLength(4);
});

test("영업 정산 – 엑셀 · 인쇄는 월간 통계 탭에만, 이름과 카드번호는 따로 한 줄씩", async () => {
  render(<SalesContent />);
  await screen.findAllByText("명동", undefined, { timeout: 3000 });
  expect(screen.getByText("1234-5678").className).toBe("sl-page-sub");
  expect(screen.queryByText(/엑셀 · 인쇄 받기/)).toBeNull();
  fireEvent.click(screen.getByText("💳 카드 사용"));
  expect(screen.queryByText(/엑셀 · 인쇄 받기/)).toBeNull();
  fireEvent.click(screen.getByText("📊 월간 통계"));
  // 처음에는 접혀 있고 누르면 펼쳐짐
  expect(screen.queryByText("엑셀 받기")).toBeNull();
  fireEvent.click(screen.getByText(/엑셀 · 인쇄 받기/));
  expect(screen.getAllByText("엑셀 받기")).toHaveLength(2);
});

// ───────────── 📈 영업 정산 통계 – 한꺼번에 받기 ─────────────
describe("한꺼번에 받기", () => {
  const people = [
    { username: "kim", name: "김영업" },
    { username: "lee", name: "이영업" },
  ];
  const openPanel = () => {
    render(<BulkExportPanel summary={people} year={2026} month={10} />);
    fireEvent.click(screen.getByText(/엑셀 · 인쇄 받기/));
  };

  test("운행일지 엑셀: 파일 하나에 사람마다 시트, 내용은 한 사람씩 받을 때와 똑같음", async () => {
    salesAdminApi.getDriving = jest.fn(salesAdminApi.getDriving);
    openPanel();
    expect(screen.getByText("(2명)")).toBeInTheDocument();
    fireEvent.click(screen.getByText("📥 엑셀"));
    await waitFor(() => expect(XLSX.writeFile).toHaveBeenCalled());
    const [wb, fileName] = XLSX.writeFile.mock.calls[0];
    expect(fileName).toBe("2026년_10월_운행일지_2명.xlsx");
    expect(wb.SheetNames).toEqual(["김영업", "이영업"]);
    expect(salesAdminApi.getDriving).toHaveBeenCalledWith("lee", 2026, 10);

    // 한 사람 엑셀과 같은 시트
    downloadDrivingExcel({ year: 2026, month: 10, author: "김영업", driving: (await salesAdminApi.getDriving()).data, startMeter: 850 });
    const [single] = XLSX.writeFile.mock.calls[1];
    expect(wb.Sheets["김영업"]).toEqual(single.Sheets[single.SheetNames[0]]);
  });

  test("카드 사용 인쇄: 고른 사람만, 창 하나에 사람마다 한 쪽", async () => {
    salesAdminApi.getReceipts = jest.fn(salesAdminApi.getReceipts);
    openPanel();
    fireEvent.click(screen.getByText("💳 카드 사용"));
    fireEvent.click(screen.getByLabelText("이영업"));
    expect(screen.getByText("(1명)")).toBeInTheDocument();
    fireEvent.click(screen.getByText("🖨 인쇄"));
    await waitFor(() => expect(printed.at(-1)).toContain("신용카드 매출전표"));
    expect(window.open).toHaveBeenCalledTimes(1);
    expect(salesAdminApi.getReceipts).toHaveBeenCalledTimes(1);
    expect(salesAdminApi.getReceipts).toHaveBeenCalledWith("kim", 2026, 10);
    const bulk = printed.at(-1);
    expect(bulk).toContain("작성자: 김영업");
    expect(bulk).not.toContain("작성자: 이영업");

    // 두 명이면 쪽 나눔
    fireEvent.click(screen.getByLabelText("이영업"));
    fireEvent.click(screen.getByText("🖨 인쇄"));
    await waitFor(() => expect(printed.at(-1).split("page-break-after").length).toBe(2));
    expect(printed.at(-1)).toContain("작성자: 이영업");

    // 한 사람 인쇄 본문이 그대로 들어 있음
    printReceipt({ year: 2026, month: 10, author: "김영업", receipts: (await salesAdminApi.getReceipts()).data });
    const body = printed.at(-1).split("<body>")[1].split("<script>")[0].trim();
    expect(printed.at(-2)).toContain(body);
  });

  test("전체 통계 엑셀 · 인쇄도 접힌 칸 안에", () => {
    const total = { downloadExcel: jest.fn(), printReport: jest.fn() };
    render(<BulkExportPanel summary={people} year={2026} month={10} total={total} />);
    expect(screen.queryByText("📥 전체 통계 엑셀")).toBeNull();
    fireEvent.click(screen.getByText(/엑셀 · 인쇄 받기/));
    fireEvent.click(screen.getByText("📥 전체 통계 엑셀"));
    fireEvent.click(screen.getByText("🖨 전체 통계 인쇄"));
    expect(total.downloadExcel).toHaveBeenCalledTimes(1);
    expect(total.printReport).toHaveBeenCalledTimes(1);
  });

  test("아무도 안 고르면 안 받음", () => {
    openPanel();
    fireEvent.click(screen.getByText("전체"));
    fireEvent.click(screen.getByText("📥 엑셀"));
    expect(screen.getByText("⚠ 받을 사람을 골라주세요.")).toBeInTheDocument();
    expect(XLSX.writeFile).not.toHaveBeenCalled();
  });
});
