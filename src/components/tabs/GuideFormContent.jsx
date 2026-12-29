import { useEffect, useState } from "react";
import LockedDate, { weekdayOf } from "./LockedDate";
import IncomeOptions, {
  IncomeTotalBox,
  OptionList,
  clearOptions,
  optionsError,
  useTourOptions,
} from "./IncomeOptions";
import WanbulExtraReps, {
  extraRepsError,
  hasExtraReps,
  wanbulPayload,
} from "./WanbulExtraReps";
import * as guideApi from "../../api/auth";
import "./GuideFormContent.css";
import { toDateStr } from "../../utils/dateUtils";
import { useDateRollover } from "../../utils/useToday";
import { isPrivateTour } from "../../utils/guideTour";
import { wholeNumberProps } from "../../utils/wholeNumberInput";
import MoneyInput from "./MoneyInput";
import DayMemo from "./DayMemo";
import FeeOptions, { feeOptionsError, feeOptionsText } from "./FeeOptions";
import ExpenseSuggestModal from "./ExpenseSuggestModal";
import { SwapCheckModal, SwapIssues, SwapLiveWarning } from "./SwapCheck";
import { needsSwapCheck, swapIssues, swapped } from "../../utils/swapCheck";
import { suggestExpenseCategories } from "../../utils/expenseSuggest";
import {
  isBookExpense,
  expenseRequiredError, isEtcExpense,
  withEtcExpense,
  expenseUnit,
  expenseAmountLabel,
  expenseCountLabel,
} from "../../utils/expenseUnit";
import IncomeSortToggle, { DEFAULT_INCOME_SORT, sortIncomes } from "./IncomeSortToggle";
import { payLabel, PAY_BUTTONS, payButtonValue, payFromButton } from "../../utils/payLabel";

const TAX_RATE = 0.033;
const today = () => toDateStr(new Date());

// 입력은 오늘까지 (지난 날짜는 달이 잠기기 전까지 가능, 잠금은 서버가 달 기준으로 알려줌)
const isNotFuture = (date) => date <= toDateStr(new Date());

const SelectBtn = ({ options, value, onChange, badgeFn }) => (
  <div style={{ display: "flex", gap: "8px" }}>
    {options.map((opt) => {
      const label =
        opt === "그외-현금" ? "현금" : opt === "그외-카드" ? "카드" : opt;
      return (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          style={{
            flex: 1,
            padding: "11px 6px",
            border: "1.5px solid",
            borderRadius: "8px",
            fontSize: "15px",
            cursor: "pointer",
            fontWeight: value === opt ? 600 : 400,
            ...(value === opt
              ? badgeFn
                ? badgeFn(opt)
                : {
                    background: "#e8f0fe",
                    color: "#1557b0",
                    borderColor: "#1557b0",
                  }
              : { background: "#fff", color: "#374151", borderColor: "#b8bfca" }),
          }}
        >
          {label}
        </button>
      );
    })}
  </div>
);

// api    : 서버 호출 묶음 (기본 = 본인, 👤 관리자 대신 보기면 X-View-As 붙은 것)
// viewAs : 👤 관리자가 보는 가이드 { username, name } (없으면 본인)
// initialDate : 처음 열 날짜 (대신 보기에서 관리자가 보던 날짜)
export default function GuideFormContent({ api = guideApi, viewAs = null, initialDate = null }) {
  const {
    fetchTourNames,
    fetchExpenseCategories,
    fetchGuideLockStatus,
    fetchGuideRecords,
    addGuideRecord,
    fetchGuideTourOptions,
    addGuideWanbulRecords,
    updateGuideRecord,
    deleteGuideRecord,
    fetchGuideExpense,
    addGuideExpense,
    updateGuideExpense,
    deleteGuideExpense,
    checkGuideExpenseCount,
    fetchGuideDailyFee,
    fetchGuideFeeOptions,
    addGuideDailyFee,
    updateGuideDailyFee,
    deleteGuideDailyFee,
    fetchGuideDailyMemo,
    saveGuideDailyMemo,
  } = api;
  const username = viewAs ? viewAs.username : sessionStorage.getItem("username");
  const displayName = viewAs ? viewAs.name || viewAs.username : sessionStorage.getItem("name") || username;
  const [selectedDate, setSelectedDate] = useState(initialDate || today());
  // 자정이 지나면 화면 갱신 (수정 가능 7일 범위 재계산), 오늘을 보고 있었으면 새 오늘로 이동
  useDateRollover((prev, next) =>
    setSelectedDate((d) => (d === prev ? next : d)),
  );
  const year = new Date(selectedDate).getFullYear();
  const month = new Date(selectedDate).getMonth() + 1;

  const [isLocked, setIsLocked] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [tourNames, setTourNames] = useState([]);
  const [expenseCategories, setExpenseCategories] = useState([]);
  const [records, setRecords] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [dailyFees, setDailyFees] = useState([]);
  const [dailyMemos, setDailyMemos] = useState(null); // 📝 하루 비고 (null = 못 불러옴 → 칸 숨김)
  const [activeTab, setActiveTab] = useState("records");
  const [error, setError] = useState("");
  const [incomeError, setIncomeError] = useState("");
  const [success, setSuccess] = useState("");

  // 모달 상태 (mode: null | 'add' | 'edit')
  const [showExtraPersons, setShowExtraPersons] = useState(false);
  const [incomeModal, setIncomeModal] = useState({ mode: null, data: null });
  const [expenseModal, setExpenseModal] = useState({ mode: null, data: null });
  const [dailyFeeModal, setDailyFeeModal] = useState({
    mode: null,
    data: null,
  });

  const emptyIncome = {
    cashAmount: "",
    cardAmount: "",
    tourName: "",
    representativeName: "",
    paymentType: "현금",
    amount: "",
    headcount: "",
    adult: "",
    child: "",
    childAmount: "",
    infant: "",
    memo: "",
    date: today(),
  };
  const emptyExpense = {
    tourName: "",
    expenseType: "",
    amount: "",
    headcount: "",
    adult: "",
    child: "",
    memo: "",
    paymentType: "현금",
    date: today(),
  };
  const emptyFee = { amount: "", date: today(), options: [] };

  const [incomeForm, setIncomeForm] = useState(emptyIncome);
  const [expenseForm, setExpenseForm] = useState(emptyExpense);
  // 💡 기타로 적었는데 이미 있는 항목과 맞을 때 팝업 { matches }
  const [expenseSuggest, setExpenseSuggest] = useState(null);
  // 🔁 금액 · 인원이 바뀐 것 같을 때 저장 전에 물어봄 { level, form }
  const [swapCheck, setSwapCheck] = useState(null);
  const [dailyFeeForm, setDailyFeeForm] = useState(emptyFee);

  const load = async (y, m) => {
    try {
      const [lock, t, r, e, d, ec, dm] = await Promise.all([
        fetchGuideLockStatus(y, m),
        fetchTourNames(),
        fetchGuideRecords(y, m),
        fetchGuideExpense(y, m),
        fetchGuideDailyFee(y, m),
        fetchExpenseCategories(),
        // 비고만 실패해도 정산 화면은 그대로 쓰게
        fetchGuideDailyMemo(y, m).catch(() => ({ data: null })),
      ]);
      setIsLocked(lock.data.locked);
      setTourNames(t.data);
      setExpenseCategories(ec.data);
      setRecords(r.data);
      setExpenses(e.data);
      setDailyFees(d.data);
      setDailyMemos(dm.data);
    } catch {
      setError("데이터를 불러오지 못했습니다.");
    }
  };

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    setDailyMemos(null); // 새 달 비고가 오기 전에 빈칸으로 보고 덮어쓰지 않게
    load(year, month);
  }, [year, month]);

  const saveDayMemo = async (memo) => {
    const date = selectedDate;
    await saveGuideDailyMemo(date, memo);
    setDailyMemos((list) => [
      ...(list || []).filter((m) => m.date !== date),
      ...(memo ? [{ date, memo }] : []),
    ]);
  };

  const checkLocked = () => {
    if (isLocked) {
      setError("이번 달은 관리자에 의해 잠겨있습니다.");
      return true;
    }
    return false;
  };

  // ── 수입 모달 열기 ──
  const openIncomeAdd = () => {
    setShowExtraPersons(false); // 아이 · 유아 칸은 버튼을 눌러야 나옴
    // 투어이름: 그날 마지막으로 넣은 수입의 투어를 미리 골라둠 (그날 기록이 없으면 직접 고름)
    const lastToday = records
      .filter((r) => r.date === selectedDate)
      .reduce((a, b) => (!a || b.id > a.id ? b : a), null);
    const tour = lastToday && tourNames.find((t) => t.name === lastToday.tourName);
    setIncomeForm({ ...emptyIncome, date: selectedDate, tourName: tour ? tour.name : "" });
    if (tour)
      fetchExpenseCategories(tour.id)
        .then((r) => setExpenseCategories(r.data))
        .catch(() => {});
    setIncomeModal({ mode: "add" });
  };
  const openIncomeEdit = (row) => {
    // 아이 · 유아가 적혀 있으면 수정 창에서 바로 보이게
    setShowExtraPersons(Number(row.child) > 0 || Number(row.infant) > 0);
    setIncomeForm({
      tourName: row.tourName,
      representativeName: row.representativeName,
      options: row.options || [],
      paymentType: row.paymentType,
      amount: row.amount || "",
      headcount: row.headcount || "",
      adult: row.adult || "",
      child: row.child || "",
      childAmount: row.childAmount || "",
      infant: row.infant || "",
      memo: row.memo || "",
      cashAmount: row.cashAmount || "",
      cardAmount: row.cardAmount || "",
      date: row.date || today(),
    });
    setIncomeModal({ mode: "edit", data: row });
  };

  const handleSubmitIncome = async (e) => {
    e.preventDefault();
    setIncomeError("");
    setSuccess("");
    if (checkLocked()) return;
    if (!incomeForm.tourName || incomeForm.tourName === "선택하세요") {
      setIncomeError("투어이름을 선택해주세요.");
      return;
    }
    if (incomeForm.paymentType === "그외") {
      setIncomeError("결제유형을 선택해주세요.");
      return;
    }
    if (
      incomeForm.paymentType !== "완불" &&
      !["그외", "그외-현금", "그외-카드", "그외-교차"].includes(
        incomeForm.paymentType,
      ) &&
      (!incomeForm.amount || !incomeForm.adult)
    ) {
      setIncomeError("금액과 인원을 입력해주세요.");
      return;
    }
    const optError = optionsError(incomeForm.options, incomeForm.paymentType);
    if (optError) {
      setIncomeError(optError);
      return;
    }
    const manyReps = incomeModal.mode === "add" && hasExtraReps(incomeForm);
    if (manyReps) {
      const repsError = extraRepsError(incomeForm);
      if (repsError) {
        setIncomeError(repsError);
        return;
      }
    }
    try {
      if (manyReps) {
        await addGuideWanbulRecords(
          wanbulPayload(
            { ...incomeForm, date: incomeForm.date || today() },
            isPrivate,
          ),
        );
        setSuccess("수입이 추가되었습니다.");
      } else if (incomeModal.mode === "add") {
        const noteVal =
          incomeForm.note === "기타"
            ? incomeForm.noteCustom || "기타"
            : incomeForm.note || "";
        await addGuideRecord({
          ...incomeForm,
          note: noteVal,
          date: incomeForm.date || today(),
        });
        setSuccess("수입이 추가되었습니다.");
      } else {
        const noteVal =
          incomeForm.note === "기타"
            ? incomeForm.noteCustom || "기타"
            : incomeForm.note || "";
        await updateGuideRecord(incomeModal.data.id, {
          ...incomeForm,
          note: noteVal,
        });
        setSuccess("수입이 수정되었습니다.");
      }
      setIncomeModal({ mode: null });
      load(year, month);
    } catch (err) {
      setIncomeError(err.response?.data?.error || "처리 실패");
    }
  };

  const handleDeleteRecord = async (id) => {
    if (checkLocked()) return;
    if (!window.confirm("삭제할까요?")) return;
    try {
      await deleteGuideRecord(id);
      load(year, month);
    } catch (err) {
      setError(err.response?.data?.error || "삭제 실패");
    }
  };

  // ── 지출 모달 열기 ──
  const openExpenseAdd = () => {
    setExpenseCategories([]); // 먼저 초기화
    setExpenseForm({ ...emptyExpense, date: selectedDate });
    setExpenseModal({ mode: "add" });
  };
  const openExpenseEdit = (row) => {
    setExpenseForm({
      tourName: row.tourName || "",
      expenseType: row.expenseType,
      date: row.date || today(),
      amount: row.amount,
      headcount: row.headcount,
      adult: row.adult || "",
      child: row.child || "",
      childAmount: row.childAmount || "",
      infant: row.infant || "",
      memo: row.memo || "",
      paymentType: row.paymentType,
    });
    setExpenseCategories([]); // 먼저 초기화
    if (row.tourName) {
      const t = tourNames.find((t) => t.name === row.tourName);
      fetchExpenseCategories(t?.id, t ? null : row.tourName)
        .then((r) => {
          setExpenseCategories(r.data);
          setExpenseModal({ mode: "edit", data: row }); // 로드 완료 후 모달 열기
        })
        .catch(() => {
          setExpenseCategories([]);
          setExpenseModal({ mode: "edit", data: row });
        });
    } else {
      setExpenseModal({ mode: "edit", data: row });
    }
  };

  const handleSubmitExpense = (e) => {
    e.preventDefault();
    submitExpense(expenseForm);
  };

  // skipSuggest: 팝업에서 이미 고른 뒤라 다시 묻지 않음
  // skipSwap: 금액 · 인원 확인 팝업에서 이미 고른 뒤
  const submitExpense = async (expenseForm, { skipSuggest = false, skipSwap = false } = {}) => {
    setError("");
    setSuccess("");
    if (checkLocked()) return;
    const requiredError = expenseRequiredError(expenseForm);
    if (requiredError) {
      setError(requiredError);
      return;
    }
    // 북한책은 권수만 적음 (금액 칸 없음 → 0원으로 저장)
    const isBook = isBookExpense(expenseForm.expenseType);
    if (isBook ? !expenseForm.headcount : !expenseForm.amount || !expenseForm.headcount) {
      setError(isBook ? "권수를 입력해주세요." : "금액과 인원을 입력해주세요.");
      return;
    }
    // 기타는 무엇에 쓴 돈인지 비고 필수
    if (isEtcExpense(expenseForm.expenseType) && !(expenseForm.memo || "").trim()) {
      setError("기타는 비고에 내용을 적어주세요.");
      return;
    }
    // 💡 기타인데 비고가 이미 있는 항목과 맞으면 먼저 물어봄
    if (!skipSuggest && isEtcExpense(expenseForm.expenseType)) {
      const matches = suggestExpenseCategories(expenseForm.memo, expenseCategories);
      if (matches.length > 0) {
        setExpenseSuggest({ matches });
        return;
      }
    }
    // 🔁 금액 · 인원이 바뀐 것 같으면 먼저 물어봄
    if (!skipSwap) {
      const level = needsSwapCheck(expenseForm, expenseModal.mode === "edit" ? expenseModal.data : null);
      if (level) {
        setSwapCheck({ level, form: expenseForm });
        return;
      }
    }
    const payload = isBook ? { ...expenseForm, amount: 0 } : { ...expenseForm };
    try {
      if (expenseModal.mode === "add") {
        await addGuideExpense(payload);
        setSuccess("지출이 추가되었습니다.");
      } else {
        await updateGuideExpense(expenseModal.data.id, payload);
        setSuccess("지출이 수정되었습니다.");
      }
      setExpenseModal({ mode: null });
      load(year, month);
    } catch (err) {
      setError(err.response?.data?.error || "처리 실패");
    }
  };

  const handleDeleteExpense = async (id) => {
    if (checkLocked()) return;
    if (!window.confirm("삭제할까요?")) return;
    try {
      await deleteGuideExpense(id);
      load(year, month);
    } catch (err) {
      setError(err.response?.data?.error || "삭제 실패");
    }
  };

  // ── 일비 모달 열기 ──
  const openFeeAdd = () => {
    setDailyFeeForm({ ...emptyFee, date: selectedDate });
    setDailyFeeModal({ mode: "add" });
  };
  const openFeeEdit = (row) => {
    setDailyFeeForm({ amount: row.amount, date: row.date, options: row.options || [] });
    setDailyFeeModal({ mode: "edit", data: row });
  };

  const handleSubmitFee = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (checkLocked()) return;
    if (!dailyFeeForm.amount || !dailyFeeForm.date) {
      setError("금액과 날짜를 입력해주세요.");
      return;
    }
    const optionError = feeOptionsError(dailyFeeForm.options);
    if (optionError) {
      setError(optionError);
      return;
    }
    try {
      if (dailyFeeModal.mode === "add") {
        await addGuideDailyFee(Number(dailyFeeForm.amount), dailyFeeForm.date, dailyFeeForm.options);
        setSuccess("일비가 추가되었습니다.");
      } else {
        await updateGuideDailyFee(
          dailyFeeModal.data.id,
          Number(dailyFeeForm.amount),
          dailyFeeForm.date,
          dailyFeeForm.options,
        );
        setSuccess("일비가 수정되었습니다.");
      }
      setDailyFeeModal({ mode: null });
      load(year, month);
    } catch (err) {
      setError(err.response?.data?.error || "처리 실패");
    }
  };

  const handleDeleteFee = async (id) => {
    if (checkLocked()) return;
    if (!window.confirm("삭제할까요?")) return;
    try {
      await deleteGuideDailyFee(id);
      load(year, month);
    } catch (err) {
      setError(err.response?.data?.error || "삭제 실패");
    }
  };

  // 프라이빗투어: 적은 금액 = 총액 (인원을 곱하지 않음, 서버 계산과 같음)
  const isPrivate = isPrivateTour(incomeForm.tourName);
  const tourOptions = useTourOptions(incomeForm.tourName, fetchGuideTourOptions);
  const previewExpenseTotal = () =>
    Number(expenseForm.amount || 0) * Number(expenseForm.headcount || 0);

  const [incomeSort, setIncomeSort] = useState(DEFAULT_INCOME_SORT);
  const filteredRecords = sortIncomes(records.filter((r) => r.date === selectedDate), incomeSort);
  const filteredExpenses = expenses.filter((e) => e.date === selectedDate);
  const filteredDailyFees = dailyFees.filter((d) => d.date === selectedDate);

  // 날짜 이동
  // 연 · 월 · 일 드롭다운 (영업 정산처럼) – 기록 있는 날은 ●
  const pad2 = (n) => String(n).padStart(2, "0");
  const thisYear = new Date().getFullYear();
  const ym = `${year}-${pad2(month)}`;
  // 월 드롭다운: 최근 13달 (올해는 "12월", 작년은 "25년 12월") – 연도는 날짜에 들어 있어서 따로 안 고름
  const monthOptions = (() => {
    const now = new Date();
    const list = [];
    for (let i = 12; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      list.push(`${d.getFullYear()}-${pad2(d.getMonth() + 1)}`);
    }
    if (!list.includes(ym)) list.push(ym);
    return list.sort().reverse();
  })();
  const monthLabel = (v) => {
    const [y, m] = v.split("-").map(Number);
    return y === thisYear ? `${m}월` : `${String(y).slice(2)}년 ${m}월`;
  };
  const dayCount = new Date(year, month, 0).getDate();
  const dayOptions = Array.from(
    { length: dayCount },
    (_, i) => `${year}-${pad2(month)}-${pad2(i + 1)}`,
  );
  const enteredDays = new Set(
    [...records, ...expenses, ...dailyFees].map((r) => r.date),
  );
  // 달을 바꾸면: 이번 달이면 오늘, 아니면 그 달 1일
  const changeMonth = (v) => {
    const t = today();
    setSelectedDate(t.startsWith(v) ? t : `${v}-01`);
  };
  // 이 날 입력할 수 있나 (잠긴 달 · 앞으로 올 날은 조회만)
  const canAdd = !isLocked && isNotFuture(selectedDate);

  // 현금으로 받은 돈 (인삼 · 책 옵션만 빼고, 그 돈은 🎟️ 옵션별 통계에서 따로 봄). 서버가 cashIn 으로 계산해서 줌
  const cashTotal = filteredRecords.reduce((s, r) => s + (r.cashIn || 0), 0);
  const expCashTotal = filteredExpenses
    .filter((e) => e.paymentType === "현금")
    .reduce((s, e) => s + (e.totalAmount || 0), 0);
  const netTotal = cashTotal - expCashTotal;
  const totalHeadcount = filteredRecords.reduce(
    (s, r) => s + (Number(r.headcount) || 0),
    0,
  );

  const fmt = (n) => Number(n).toLocaleString() + "원";
  const payBadge = (type) =>
    ({
      현금: { background: "#d1fae5", color: "#065f46" },
      카드: { background: "#dbeafe", color: "#1e40af" },
      그외: { background: "#f3f4f6", color: "#555" },
      "그외-현금": { background: "#f3f4f6", color: "#555" },
      "그외-카드": { background: "#f3f4f6", color: "#555" },
      완불: { background: "#fef9c3", color: "#854d0e" },
    })[type] || { background: "#f3f4f6", color: "#555" };
  const expTypeBadge = (type) =>
    type === "북한관 입장료" || type === "북한책"
      ? { background: "#fef3c7", color: "#92400e" }
      : { background: "#ede9fe", color: "#5b21b6" };

  const ActionBtns = ({ onEdit, onDelete, locked }) => (
    <div style={{ display: "flex", gap: "4px" }}>
      {!locked && (
        <button
          onClick={onEdit}
          style={{
            padding: "4px 10px",
            background: "#eff6ff",
            color: "#1d4ed8",
            border: "1px solid #bfdbfe",
            borderRadius: "6px",
            fontSize: "12px",
            cursor: "pointer",
          }}
        >
          수정
        </button>
      )}
      {!locked && (
        <button onClick={onDelete} className="delete-btn">
          삭제
        </button>
      )}
    </div>
  );

  return (
    <div className="gf-wrapper">
      <div className="gf-header">
        <div>
          <h2
            className="gf-title"
            style={{ display: "flex", alignItems: "center", gap: "8px" }}
          >
            {/* 메뉴 제목 · [📝 정산 입력] 탭과 겹치지 않게 이름만 */}
            {displayName}
          </h2>
          <p className="gf-subtitle">
            {displayName !== username ? `${username} · ` : ""}
            {year}년 {month}월
          </p>
        </div>
        <select
          className="gf-date-select is-month"
          aria-label="월"
          value={ym}
          onChange={(e) => changeMonth(e.target.value)}
        >
          {monthOptions.map((v) => (
            <option key={v} value={v}>
              {monthLabel(v)}
              {v === ym && isLocked ? " 🔒" : ""}
            </option>
          ))}
        </select>
      </div>

      {/* 날짜 + 추가 버튼 (영업 정산처럼) – 기록 있는 날 ●, 잠긴 달 🔒, 앞으로 올 날은 회색 */}
      <div className="gf-toolbar">
        <select
          className="gf-date-select is-day"
          aria-label="날짜"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
        >
          {dayOptions.map((d) => (
            <option
              key={d}
              value={d}
              style={{ color: !isLocked && isNotFuture(d) ? "inherit" : "#999" }}
            >
              {month}월 {parseInt(d.slice(8), 10)}일 ({weekdayOf(d)})
              {d === today() ? " 오늘" : ""}
              {enteredDays.has(d) ? " ●" : ""}
              {isLocked ? " 🔒" : ""}
            </option>
          ))}
        </select>
        {canAdd ? (
          <>
            {/* 지금 보고 있는 탭(수입 / 지출 / 일비) 것 하나만 */}
            {activeTab === "records" && (
              <button className="btn-primary" onClick={openIncomeAdd}>
                ＋ 수입 추가
              </button>
            )}
            {activeTab === "expense" && (
              <button className="btn-primary" onClick={openExpenseAdd}>
                ＋ 지출 추가
              </button>
            )}
            {activeTab === "dailyfee" && (
              <button className="btn-primary" onClick={openFeeAdd}>
                ＋ 일비 추가
              </button>
            )}
          </>
        ) : (
          <span className="gf-readonly-note">
            {isLocked ? "🔒 잠긴 달 (조회만)" : "아직 입력할 수 없는 날 (조회만)"}
          </span>
        )}
      </div>

      {isLocked && (
        <div
          style={{
            background: "#fff0f0",
            border: "1px solid #fed7d7",
            borderRadius: "10px",
            padding: "12px 16px",
            marginBottom: "1rem",
            fontSize: "14px",
            color: "#e53e3e",
            fontWeight: 500,
          }}
        >
          🔒 잠긴 달입니다. 입력 · 수정할 수 없습니다.
        </div>
      )}

      {error && (
        <div className="alert alert-error" onClick={() => setError("")}>
          ⚠ {error}
        </div>
      )}
      {success && (
        <div className="alert alert-success" onClick={() => setSuccess("")}>
          ✅ {success}
        </div>
      )}

      {/* 🔁 그 달 금액 · 인원이 바뀐 것 같은 지출 – 누르면 그날 지출로 */}
      <SwapIssues
        issues={swapIssues(expenses)}
        onPick={(e) => {
          setSelectedDate(e.date);
          setActiveTab("expense");
        }}
        onCheck={async (e) => {
          if (!window.confirm(`${e.expenseType} · 금액 ${Number(e.amount).toLocaleString()}원 × 인원 ${Number(e.headcount).toLocaleString()}명\n이대로 맞게 적은 거죠? 확인하면 이 상자에서 빠져요.`)) return;
          try {
            await checkGuideExpenseCount(e.id);
            load(year, month);
          } catch (err) {
            setError(err.response?.data?.error || "확인 실패");
          }
        }}
      />

      {/* 폰: 한 줄로 옆으로 넘김 (토탈 먼저) */}
      <div className="summary-grid gf-sum">
        <div className="summary-card">
          <div className="summary-label">총 인원수</div>
          <div className="summary-value" style={{ color: "#1557b0" }}>
            {totalHeadcount}명
          </div>
        </div>
        <div className="summary-card">
          <div className="summary-label">현금 수입합계</div>
          <div className="summary-value cash">{fmt(cashTotal)}</div>
        </div>
        <div className="summary-card">
          <div className="summary-label">지출합계 (현금)</div>
          <div className="summary-value expense">{fmt(expCashTotal)}</div>
        </div>
        <div
          className={`summary-card ${netTotal >= 0 ? "positive" : "negative"}`}
        >
          <div className="summary-label">토탈</div>
          <div className={`summary-value ${netTotal >= 0 ? "plus" : "minus"}`}>
            {netTotal >= 0 ? "+" : ""}
            {fmt(netTotal)}
          </div>
        </div>
      </div>

      {dailyMemos && (
        <DayMemo
          key={selectedDate}
          memo={dailyMemos.find((m) => m.date === selectedDate)?.memo || ""}
          canEdit={canAdd}
          onSave={saveDayMemo}
        />
      )}

      <div className="gf-tab-bar">
        <button
          className={`gf-tab ${activeTab === "records" ? "active" : ""}`}
          onClick={() => setActiveTab("records")}
        >
          수입 ({filteredRecords.length}건)
        </button>
        <button
          className={`gf-tab ${activeTab === "expense" ? "active" : ""}`}
          onClick={() => setActiveTab("expense")}
        >
          지출 ({filteredExpenses.length}건)
        </button>
        <button
          className={`gf-tab ${activeTab === "dailyfee" ? "active" : ""}`}
          onClick={() => setActiveTab("dailyfee")}
        >
          일비 ({filteredDailyFees.length}건)
        </button>
      </div>

      {activeTab === "records" && (
        <>
          <IncomeSortToggle value={incomeSort} onChange={setIncomeSort} />
          {isMobile ? (
            <div
              style={{ display: "flex", flexDirection: "column", gap: "10px" }}
            >
              {filteredRecords.length === 0 ? (
                <div
                  style={{
                    textAlign: "center",
                    padding: "2rem",
                    color: "#bbb",
                    fontSize: "13px",
                  }}
                >
                  수입 내역이 없습니다.
                </div>
              ) : (
                filteredRecords.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      background: "#fff",
                      borderRadius: "12px",
                      border: "1px solid #e8eaed",
                      padding: "14px 16px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        marginBottom: "8px",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: "14px" }}>
                          {r.tourName}
                        </div>
                        {r.representativeName && (
                          <div
                            style={{
                              fontSize: "12px",
                              color: "#888",
                              marginTop: "2px",
                            }}
                          >
                            {r.representativeName}
                          </div>
                        )}
                      </div>
                      <span
                        className="pay-badge"
                        style={payBadge(r.paymentType)}
                      >
                        {payLabel(r.paymentType)}
                      </span>
                    </div>
                    {r.note && (
                      <div
                        style={{
                          fontSize: "12px",
                          color: "#1557b0",
                          background: "#e8f0fe",
                          padding: "3px 8px",
                          borderRadius: "6px",
                          display: "inline-block",
                          marginBottom: "8px",
                        }}
                      >
                        {r.note}
                      </div>
                    )}
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <div style={{ fontSize: "12px", color: "#888" }}>
                        {Number(r.amount) > 0 && (
                          <div>
                            {isPrivateTour(r.tourName) ? "총액" : "어른"} {fmt(r.amount)}
                          </div>
                        )}
                        {Number(r.childAmount) > 0 && (
                          <div>
                            아이 {Number(r.childAmount).toLocaleString()}원
                          </div>
                        )}
                        {r.adult ? (
                          <div>
                            {isPrivateTour(r.tourName) ? "인원" : "어른"} {r.adult}
                            {r.child ? ` / 아이 ${r.child}` : ""}
                            {r.infant ? ` / 유아 ${r.infant}` : ""}명
                          </div>
                        ) : r.headcount ? (
                          <div>{r.headcount}명</div>
                        ) : null}
                        {r.memo && (
                          <div style={{ marginTop: "4px", color: "#6b7280" }}>
                            비고: {r.memo}
                          </div>
                        )}
                      </div>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: "15px",
                          color: "#059669",
                        }}
                      >
                        {r.totalAmount ? fmt(r.totalAmount) : "-"}
                          <OptionList options={r.options} />
                      </div>
                    </div>
                    {!isLocked && (
                      <div
                        style={{
                          display: "flex",
                          gap: "6px",
                          marginTop: "10px",
                          justifyContent: "flex-end",
                        }}
                      >
                        <button
                          onClick={() => openIncomeEdit(r)}
                          style={{
                            padding: "5px 12px",
                            background: "#eff6ff",
                            color: "#1557b0",
                            border: "1px solid #bfdbfe",
                            borderRadius: "6px",
                            fontSize: "12px",
                            cursor: "pointer",
                          }}
                        >
                          수정
                        </button>
                        <button
                          onClick={() => handleDeleteRecord(r.id)}
                          style={{
                            padding: "5px 12px",
                            background: "#fff0f0",
                            color: "#dc2626",
                            border: "1px solid #fca5a5",
                            borderRadius: "6px",
                            fontSize: "12px",
                            cursor: "pointer",
                          }}
                        >
                          삭제
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="gf-table-wrap">
              <table className="gf-table">
                <colgroup>
                  <col style={{ width: "15%" }} />
                  <col style={{ width: "11%" }} />
                  <col style={{ width: "8%" }} />
                  <col style={{ width: "13%" }} />
                  <col style={{ width: "13%" }} />
                  <col style={{ width: "13%" }} />
                  <col style={{ width: "11%" }} />
                  <col style={{ width: "16%" }} />
                </colgroup>
                <thead>
                  <tr>
                    <th>투어이름</th>
                    <th>대표자</th>
                    <th>결제</th>
                    <th className="th-right">금액(1인)</th>
                    <th className="th-center">인원</th>
                    <th className="th-right">합계</th>
                    <th>비고</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="empty">
                        수입 내역이 없습니다.
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((r) => (
                      <tr key={r.id}>
                        <td>{r.tourName}</td>
                        <td>{r.representativeName || "-"}</td>
                        <td>
                          <span
                            className="pay-badge"
                            style={payBadge(r.paymentType)}
                          >
                            {payLabel(r.paymentType)}
                          </span>
                        </td>
                        <td className="td-right">
                          <div>{r.amount ? fmt(r.amount) : "-"}</div>
                          {Number(r.childAmount) > 0 && (
                            <div style={{ fontSize: "11px", color: "#888" }}>
                              아이 {Number(r.childAmount).toLocaleString()}원
                            </div>
                          )}
                        </td>
                        <td className="td-center">
                          {r.adult ? (
                            <div style={{ lineHeight: 1.6 }}>
                              <div>
                                {isPrivateTour(r.tourName) ? "인원" : "어른"} {r.adult}명
                              </div>
                              {(r.child > 0 || r.infant > 0) && (
                                <div
                                  style={{ fontSize: "11px", color: "#888" }}
                                >
                                  {r.child > 0 && `아이 ${r.child}`}
                                  {r.child > 0 && r.infant > 0 && " / "}
                                  {r.infant > 0 && `유아 ${r.infant}`}명
                                </div>
                              )}
                            </div>
                          ) : r.headcount ? (
                            r.headcount + "명"
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="td-right total-cell">
                          {r.totalAmount ? fmt(r.totalAmount) : "-"}
                          <OptionList options={r.options} />
                          {r.paymentType === "그외-교차" && (
                            <div
                              style={{
                                fontSize: "10px",
                                color: "#aaa",
                                marginTop: "2px",
                              }}
                            >
                              현 {fmt(r.cashAmount || 0)} / 카{" "}
                              {fmt(r.cardAmount || 0)}
                            </div>
                          )}
                        </td>
                        <td style={{ fontSize: "12px", color: "#888" }}>
                          {r.memo || "-"}
                        </td>
                        <td>
                          <ActionBtns
                            locked={isLocked}
                            onEdit={() => openIncomeEdit(r)}
                            onDelete={() => handleDeleteRecord(r.id)}
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {activeTab === "expense" && (
        <>
          {isMobile ? (
            <div
              style={{ display: "flex", flexDirection: "column", gap: "10px" }}
            >
              {filteredExpenses.length === 0 ? (
                <div
                  style={{
                    textAlign: "center",
                    padding: "2rem",
                    color: "#bbb",
                    fontSize: "13px",
                  }}
                >
                  지출 내역이 없습니다.
                </div>
              ) : (
                filteredExpenses.map((e) => (
                  <div
                    key={e.id}
                    style={{
                      background: "#fff",
                      borderRadius: "12px",
                      border: "1px solid #e8eaed",
                      padding: "14px 16px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "6px",
                      }}
                    >
                      <div style={{ fontWeight: 600, fontSize: "13px" }}>
                        {e.tourName || "-"}
                      </div>
                      <span
                        className="pay-badge"
                        style={payBadge(e.paymentType)}
                      >
                        {e.paymentType}
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "6px",
                      }}
                    >
                      <span
                        className="pay-badge"
                        style={expTypeBadge(e.expenseType)}
                      >
                        {e.expenseType}
                      </span>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: "15px",
                          color: "#dc2626",
                        }}
                      >
                        {e.totalAmount ? fmt(e.totalAmount) : "-"}
                      </div>
                    </div>
                    <div style={{ fontSize: "12px", color: "#888" }}>
                      {/* 북한책(금액 0)은 권수만 */}
                      {isBookExpense(e.expenseType) && !e.amount
                        ? `${e.headcount || 0}${expenseUnit(e.expenseType)}`
                        : <>
                            {fmt(e.amount)}
                            {e.headcount ? " × " + e.headcount + expenseUnit(e.expenseType) : ""}
                          </>}
                      {e.memo && (
                        <span style={{ marginLeft: "8px" }}>
                          · 비고: {e.memo}
                        </span>
                      )}
                    </div>
                    {!isLocked && (
                      <div
                        style={{
                          display: "flex",
                          gap: "6px",
                          marginTop: "10px",
                          justifyContent: "flex-end",
                        }}
                      >
                        <button
                          onClick={() => openExpenseEdit(e)}
                          style={{
                            padding: "5px 12px",
                            background: "#eff6ff",
                            color: "#1557b0",
                            border: "1px solid #bfdbfe",
                            borderRadius: "6px",
                            fontSize: "12px",
                            cursor: "pointer",
                          }}
                        >
                          수정
                        </button>
                        <button
                          onClick={() => handleDeleteExpense(e.id)}
                          style={{
                            padding: "5px 12px",
                            background: "#fff0f0",
                            color: "#dc2626",
                            border: "1px solid #fca5a5",
                            borderRadius: "6px",
                            fontSize: "12px",
                            cursor: "pointer",
                          }}
                        >
                          삭제
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="gf-table-wrap">
              <table className="gf-table">
                <colgroup>
                  <col style={{ width: "14%" }} />
                  <col style={{ width: "14%" }} />
                  <col style={{ width: "8%" }} />
                  <col style={{ width: "12%" }} />
                  <col style={{ width: "9%" }} />
                  <col style={{ width: "12%" }} />
                  <col style={{ width: "15%" }} />
                  <col style={{ width: "16%" }} />
                </colgroup>
                <thead>
                  <tr>
                    <th>투어</th>
                    <th>항목</th>
                    <th>결제</th>
                    <th className="th-right">금액(1인)</th>
                    <th className="th-center">인원</th>
                    <th className="th-right">합계</th>
                    <th>비고</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="empty">
                        지출 내역이 없습니다.
                      </td>
                    </tr>
                  ) : (
                    filteredExpenses.map((e) => (
                      <tr key={e.id}>
                        <td style={{ fontSize: "12px", color: "#888" }}>
                          {e.tourName || "-"}
                        </td>
                        <td>
                          <span
                            className="pay-badge"
                            style={expTypeBadge(e.expenseType)}
                          >
                            {e.expenseType}
                          </span>
                        </td>
                        <td>
                          <span
                            className="pay-badge"
                            style={payBadge(e.paymentType)}
                          >
                            {e.paymentType}
                          </span>
                        </td>
                        <td className="td-right">{isBookExpense(e.expenseType) && !e.amount ? "-" : fmt(e.amount)}</td>
                        <td className="td-center">
                          {e.headcount ? `${e.headcount}${expenseUnit(e.expenseType)}` : "-"}
                        </td>
                        <td className="td-right total-cell">
                          {e.totalAmount ? fmt(e.totalAmount) : "-"}
                        </td>
                        <td style={{ fontSize: "12px", color: "#888" }}>
                          {e.memo || "-"}
                        </td>
                        <td>
                          <ActionBtns
                            locked={isLocked}
                            onEdit={() => openExpenseEdit(e)}
                            onDelete={() => handleDeleteExpense(e.id)}
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {activeTab === "dailyfee" && isMobile && (
        // 모바일: 한 줄 카드 (날짜 · 금액 · 수정/삭제)
        <div className="gf-fee-list">
          {filteredDailyFees.length === 0 ? (
            <div className="gf-fee-empty">일비 내역이 없습니다.</div>
          ) : (
            filteredDailyFees.map((d) => (
              <div key={d.id} className="gf-fee-card">
                <div className="gf-fee-info">
                  <span className="gf-fee-date">{d.date}</span>
                  <span className="gf-fee-amount">{fmt(d.amount)}</span>
                  {feeOptionsText(d.options) && <span className="gf-fee-options">{feeOptionsText(d.options)}</span>}
                </div>
                <ActionBtns
                  locked={isLocked}
                  onEdit={() => openFeeEdit(d)}
                  onDelete={() => handleDeleteFee(d.id)}
                />
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "dailyfee" && !isMobile && (
        <div>
          <div className="gf-table-wrap">
            <table className="gf-table">
              <thead>
                <tr>
                  <th>날짜</th>
                  <th className="th-right">일비 금액</th>
                  <th>일비옵션</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filteredDailyFees.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="empty">
                      일비 내역이 없습니다.
                    </td>
                  </tr>
                ) : (
                  filteredDailyFees.map((d) => (
                    <tr key={d.id}>
                      <td>{d.date}</td>
                      <td
                        className="td-right"
                        style={{ fontWeight: 600, color: "#1d4ed8" }}
                      >
                        {fmt(d.amount)}
                      </td>
                      <td style={{ whiteSpace: "normal" }}>{feeOptionsText(d.options) || "-"}</td>
                      <td>
                        <ActionBtns
                          locked={isLocked}
                          onEdit={() => openFeeEdit(d)}
                          onDelete={() => handleDeleteFee(d.id)}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 수입 모달 */}
      {incomeModal.mode && (
        <div className="modal-bg">
          <div
            className="modal gf-income-modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(480px, 100vw)",
              boxSizing: "border-box",
            }}
          >
            <h3 className="modal-title">
              {incomeModal.mode === "add" ? "수입 추가" : "수입 수정"}
            </h3>
            <form onSubmit={handleSubmitIncome} className="modal-form">
              <div className="field">
                <label>날짜</label>
                <LockedDate value={incomeForm.date || selectedDate} />
              </div>
              <div className="field">
                <label>투어이름 *</label>
                <select
                  value={incomeForm.tourName}
                  onChange={(e) => {
                    const name = e.target.value;
                    // 프라이빗투어로 바꾸면 숨는 아이/유아 값은 비움 (안 보이는 값이 저장되지 않게)
                    setIncomeForm(
                      isPrivateTour(name)
                        ? { ...incomeForm, tourName: name, child: "", childAmount: "", infant: "" }
                        : { ...incomeForm, tourName: name },
                    );
                    if (isPrivateTour(name)) setShowExtraPersons(false);
                    setIncomeForm(clearOptions);
                    const selected = tourNames.find(
                      (t) => t.name === e.target.value,
                    );
                    if (selected)
                      fetchExpenseCategories(selected.id)
                        .then((r) => setExpenseCategories(r.data))
                        .catch(() => {});
                  }}
                >
                  <option value="">선택하세요</option>
                  {tourNames.map((t) => (
                    <option key={t.id} value={t.name}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              {!(incomeForm.paymentType === "완불" && incomeModal.mode === "add") && (
                <div className="field">
                  <label>대표자이름</label>
                  <input
                    type="text"
                    placeholder="대표자 이름"
                    value={incomeForm.representativeName}
                    onChange={(e) =>
                      setIncomeForm({
                        ...incomeForm,
                        representativeName: e.target.value,
                      })
                    }
                  />
                </div>
              )}
              <div className="field">
                <label>결제유형 *</label>
                <SelectBtn
                  options={PAY_BUTTONS}
                  value={payButtonValue(incomeForm.paymentType)}
                  onChange={(v) =>
                    setIncomeForm((f) =>
                      payFromButton(v) === f.paymentType
                        ? f
                        : { ...f, paymentType: payFromButton(v), cashAmount: "", cardAmount: "" },
                    )
                  }
                />
              </div>
              {/* 교차 (DB 값 그외-교차): 현금 총액 / 카드 총액 + 인원 입력 */}
              {incomeForm.paymentType === "그외-교차" && (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                  }}
                >
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "10px",
                    }}
                  >
                    <div className="field">
                      <label>현금 총액</label>
                      <MoneyInput
                        value={incomeForm.cashAmount || ""}
                        onChange={(v) =>
                          setIncomeForm((f) => ({ ...f, cashAmount: v }))
                        }
                      />
                    </div>
                    <div className="field">
                      <label>카드 총액</label>
                      <MoneyInput
                        value={incomeForm.cardAmount || ""}
                        onChange={(v) =>
                          setIncomeForm((f) => ({ ...f, cardAmount: v }))
                        }
                      />
                    </div>
                  </div>
                  {/* 교차: 어른만 먼저 보이고, 아이 · 유아는 다른 결제처럼 버튼을 눌러야 나옴 */}
                  <div className="field">
                    <label>{isPrivate ? "인원 (명)" : "어른 (명)"}</label>
                    <input
                      type="number"
                      {...wholeNumberProps}
                      placeholder="명"
                      value={incomeForm.adult || ""}
                      onChange={(e) =>
                        setIncomeForm((f) => ({ ...f, adult: e.target.value }))
                      }
                    />
                  </div>
                  {!isPrivate && (
                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                      <button
                        type="button"
                        onClick={() => setShowExtraPersons((v) => !v)}
                        style={{
                          fontSize: "13px",
                          color: "#1557b0",
                          background: "none",
                          border: "1px solid #1557b0",
                          borderRadius: "6px",
                          padding: "5px 12px",
                          cursor: "pointer",
                        }}
                      >
                        {showExtraPersons ? "▲ 아이/유아 숨기기" : "＋ 아이/유아 추가"}
                      </button>
                    </div>
                  )}
                  {showExtraPersons && !isPrivate && (
                    <>
                      <div className="field">
                        <label>아이 (명)</label>
                        <input
                          type="number"
                          {...wholeNumberProps}
                          placeholder="명"
                          value={incomeForm.child || ""}
                          onChange={(e) =>
                            setIncomeForm((f) => ({ ...f, child: e.target.value }))
                          }
                        />
                      </div>
                      <div className="field">
                        <label>유아 (명)</label>
                        <input
                          type="number"
                          {...wholeNumberProps}
                          placeholder="명"
                          value={incomeForm.infant || ""}
                          onChange={(e) =>
                            setIncomeForm((f) => ({ ...f, infant: e.target.value }))
                          }
                        />
                      </div>
                    </>
                  )}
                </div>
              )}
              {/* 완불 - 어른 기본 + 아이/유아 토글 */}
              {incomeForm.paymentType === "완불" && (
                <div>
                  <div
                    style={{
                      display:
                        isPrivate || incomeModal.mode === "add"
                          ? "none"
                          : "flex",
                      justifyContent: "flex-end",
                      marginBottom: "6px",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setShowExtraPersons((v) => !v)}
                      style={{
                        fontSize: "11px",
                        color: "#1557b0",
                        background: "none",
                        border: "1px solid #1557b0",
                        borderRadius: "6px",
                        padding: "3px 10px",
                        cursor: "pointer",
                      }}
                    >
                      {showExtraPersons
                        ? "▲ 아이/유아 숨기기"
                        : "＋ 아이/유아 추가"}
                    </button>
                  </div>
                  {incomeModal.mode !== "add" && (
                    <>
                      <div className="field">
                        <label>{isPrivate ? "인원" : "어른"}</label>
                        <input
                          type="number"
                          {...wholeNumberProps}
                          placeholder="명"
                          value={incomeForm.adult || ""}
                          onChange={(e) =>
                            setIncomeForm((f) => ({ ...f, adult: e.target.value }))
                          }
                        />
                      </div>
                      {showExtraPersons && !isPrivate && (
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "10px",
                            marginTop: "8px",
                          }}
                        >
                          <div className="field">
                            <label>아이 인원</label>
                            <input
                              type="number"
                              {...wholeNumberProps}
                              placeholder="명"
                              value={incomeForm.child || ""}
                              onChange={(e) =>
                                setIncomeForm((f) => ({
                                  ...f,
                                  child: e.target.value,
                                }))
                              }
                            />
                          </div>
                          <div className="field">
                            <label>
                              유아{" "}
                              <span
                                style={{
                                  fontSize: "11px",
                                  color: "#aaa",
                                  fontWeight: 400,
                                }}
                              >
                                (무료)
                              </span>
                            </label>
                            <input
                              type="number"
                              {...wholeNumberProps}
                              placeholder="명"
                              value={incomeForm.infant || ""}
                              onChange={(e) =>
                                setIncomeForm((f) => ({
                                  ...f,
                                  infant: e.target.value,
                                }))
                              }
                            />
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
              {/* 완불 - 대표자 여러 명 (추가할 때만, 사람마다 한 건으로 저장) */}
              {incomeForm.paymentType === "완불" &&
                incomeModal.mode === "add" && (
                  <WanbulExtraReps
                    form={incomeForm}
                    tourOptions={tourOptions}
                    setForm={setIncomeForm}
                    isPrivate={isPrivate}
                  />
                )}
              {/* 현금/카드 - 금액 + 어른 기본 + 아이/유아 토글 */}
              {incomeForm.paymentType !== "완불" &&
                incomeForm.paymentType !== "그외-교차" && (
                  <>
                    <div
                      style={{
                        display: isPrivate ? "none" : "flex",
                        justifyContent: "flex-end",
                        marginBottom: "6px",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setShowExtraPersons((v) => !v)}
                        style={{
                          fontSize: "11px",
                          color: "#1557b0",
                          background: "none",
                          border: "1px solid #1557b0",
                          borderRadius: "6px",
                          padding: "3px 10px",
                          cursor: "pointer",
                        }}
                      >
                        {showExtraPersons
                          ? "▲ 아이/유아 숨기기"
                          : "＋ 아이/유아 추가"}
                      </button>
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: "10px",
                      }}
                    >
                      <div className="field">
                        <label>{isPrivate ? "금액 (총액)" : "금액 (1인)"}</label>
                        <MoneyInput
                          value={incomeForm.amount}
                          onChange={(v) => setIncomeForm((f) => ({ ...f, amount: v }))}
                        />
                      </div>
                      <div className="field">
                        <label>{isPrivate ? "인원" : "어른"}</label>
                        <input
                          type="number"
                          {...wholeNumberProps}
                          placeholder="명"
                          value={incomeForm.adult || ""}
                          onChange={(e) =>
                            setIncomeForm((f) => ({
                              ...f,
                              adult: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>
                    {showExtraPersons && !isPrivate && (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "10px",
                          marginTop: "8px",
                        }}
                      >
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "1fr 1fr",
                            gap: "10px",
                          }}
                        >
                          <div className="field">
                            <label>아이 금액(1인)</label>
                            <MoneyInput
                              value={incomeForm.childAmount || ""}
                              onChange={(v) =>
                                setIncomeForm((f) => ({ ...f, childAmount: v }))
                              }
                            />
                          </div>
                          <div className="field">
                            <label>아이 인원</label>
                            <input
                              type="number"
                              {...wholeNumberProps}
                              placeholder="명"
                              value={incomeForm.child || ""}
                              onChange={(e) =>
                                setIncomeForm((f) => ({
                                  ...f,
                                  child: e.target.value,
                                }))
                              }
                            />
                          </div>
                        </div>
                        <div className="field">
                          <label>
                            유아{" "}
                            <span
                              style={{
                                fontSize: "11px",
                                color: "#aaa",
                                fontWeight: 400,
                              }}
                            >
                              (무료)
                            </span>
                          </label>
                          <input
                            type="number"
                            {...wholeNumberProps}
                            placeholder="명"
                            value={incomeForm.infant || ""}
                            onChange={(e) =>
                              setIncomeForm((f) => ({
                                ...f,
                                infant: e.target.value,
                              }))
                            }
                          />
                        </div>
                      </div>
                    )}
                                      </>
                )}
              {/* 옵션 (완불 추가는 대표자 박스 안에) */}
              {!(incomeForm.paymentType === "완불" && incomeModal.mode === "add") && (
                <>
                  <IncomeOptions
                    options={incomeForm.options}
                    onChange={(options) =>
                      setIncomeForm((f) => ({ ...f, options }))
                    }
                    tourName={incomeForm.tourName}
                    tourOptions={tourOptions}
                    paymentType={incomeForm.paymentType}
                    showSum={false}
                  />
                  <IncomeTotalBox form={incomeForm} isPrivate={isPrivate} />
                </>
              )}
              {/* note 필드 - 그외 + 모닝/오후/투어 */}
              {["그외", "그외-현금", "그외-카드"].includes(
                incomeForm.paymentType,
              ) &&
                (incomeForm.tourName || "").match(/모닝|오후|투어/i) && (
                  <div className="field">
                    <label>기타</label>
                    <input
                      type="text"
                      placeholder="내용 입력"
                      value={incomeForm.note || ""}
                      onChange={(e) =>
                        setIncomeForm((f) => ({ ...f, note: e.target.value }))
                      }
                    />
                  </div>
                )}
              <div className="field">
                <label>비고</label>
                <input
                  type="text"
                  placeholder="비고 입력 (선택)"
                  value={incomeForm.memo || ""}
                  onChange={(e) =>
                    setIncomeForm((f) => ({ ...f, memo: e.target.value }))
                  }
                />
              </div>
              {incomeError && <p className="field-error">⚠ {incomeError}</p>}
              <div className="modal-btns">
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => {
                    setIncomeModal({ mode: null });
                    setIncomeError("");
                  }}
                >
                  취소
                </button>
                <button type="submit" className="btn-primary">
                  {incomeModal.mode === "add" ? "추가" : "수정"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 지출 모달 */}
      {expenseModal.mode && (
        <div className="modal-bg">
          <div
            className="modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(480px, 100vw)",
              boxSizing: "border-box",
            }}
          >
            <h3 className="modal-title">
              {expenseModal.mode === "add" ? "지출 추가" : "지출 수정"}
            </h3>
            <form onSubmit={handleSubmitExpense} className="modal-form">
              <div className="field">
                <label>날짜</label>
                <LockedDate value={expenseForm.date || selectedDate} />
              </div>
              <div className="field">
                <label>투어 선택 *</label>
                <select
                  value={expenseForm.tourName || ""}
                  onChange={(e) => {
                    setExpenseForm((f) => ({ ...f, tourName: e.target.value, expenseType: "" }));
                    const t = tourNames.find((t) => t.name === e.target.value);
                    if (t) {
                      fetchExpenseCategories(t.id)
                        .then((r) => setExpenseCategories(r.data))
                        .catch(() => {});
                    } else {
                      setExpenseCategories([]);
                    }
                  }}
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    border: "1.5px solid #e0e0e0",
                    borderRadius: "8px",
                    fontSize: "14px",
                    outline: "none",
                  }}
                >
                  <option value="">선택하세요</option>
                  {tourNames.map((t) => (
                    <option key={t.id} value={t.name}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              {expenseForm.tourName && (
                <div className="field">
                  <label>항목 *</label>
                  <SelectBtn
                    options={withEtcExpense(expenseCategories.map((c) => c.name))}
                    value={expenseForm.expenseType}
                    onChange={(v) => setExpenseForm((f) => ({ ...f, expenseType: v }))}
                    badgeFn={expTypeBadge}
                  />
                </div>
              )}
              <div className="field">
                <label>결제유형 *</label>
                <SelectBtn
                  options={["현금", "법인카드"]}
                  value={expenseForm.paymentType}
                  onChange={(v) =>
                    setExpenseForm({ ...expenseForm, paymentType: v })
                  }
                />
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: isBookExpense(expenseForm.expenseType) ? "1fr" : "1fr 1fr",
                  gap: "10px",
                }}
              >
                {/* 북한책은 금액 칸 없이 권수만 */}
                {!isBookExpense(expenseForm.expenseType) && (
                <div className="field">
                  <label>{expenseAmountLabel(expenseForm.expenseType)} *</label>
                  <MoneyInput
                    value={expenseForm.amount}
                    onChange={(v) => setExpenseForm((f) => ({ ...f, amount: v }))}
                  />
                </div>
                )}
                <div className="field">
                  <label>{expenseCountLabel(expenseForm.expenseType)} *</label>
                  <input
                    type="number"
                    {...wholeNumberProps}
                    placeholder={expenseUnit(expenseForm.expenseType)}
                    className={needsSwapCheck(expenseForm, expenseModal.mode === "edit" ? expenseModal.data : null) ? "swap-bad" : undefined}
                    value={expenseForm.headcount}
                    onChange={(e) =>
                      setExpenseForm({
                        ...expenseForm,
                        headcount: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <SwapLiveWarning form={expenseForm} row={expenseModal.mode === "edit" ? expenseModal.data : null} />
              {!isBookExpense(expenseForm.expenseType) && expenseForm.amount && expenseForm.headcount && (
                <div className="total-preview">
                  {fmt(expenseForm.amount)} × {expenseForm.headcount}{expenseUnit(expenseForm.expenseType)} ={" "}
                  <strong>{fmt(previewExpenseTotal())}</strong>
                </div>
              )}
              <div className="field">
                <label>비고{isEtcExpense(expenseForm.expenseType) ? " *" : ""}</label>
                <input
                  type="text"
                  placeholder={isEtcExpense(expenseForm.expenseType) ? "무엇에 쓴 돈인지 적어주세요 (필수)" : "비고 입력 (선택)"}
                  value={expenseForm.memo || ""}
                  onChange={(e) =>
                    setExpenseForm((f) => ({ ...f, memo: e.target.value }))
                  }
                />
              </div>
              {error && <p className="field-error">⚠ {error}</p>}
              <div className="modal-btns">
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setExpenseModal({ mode: null })}
                >
                  취소
                </button>
                <button type="submit" className="btn-primary">
                  {expenseModal.mode === "add" ? "추가" : "수정"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {expenseModal.mode && expenseSuggest && (
        <ExpenseSuggestModal
          memo={expenseForm.memo}
          matches={expenseSuggest.matches}
          onClose={() => setExpenseSuggest(null)}
          onKeep={() => {
            setExpenseSuggest(null);
            submitExpense(expenseForm, { skipSuggest: true });
          }}
          onPick={(name) => {
            const next = { ...expenseForm, expenseType: name };
            setExpenseSuggest(null);
            setExpenseForm(next);
            submitExpense(next, { skipSuggest: true });
          }}
        />
      )}

      {expenseModal.mode && swapCheck && (
        <SwapCheckModal
          form={swapCheck.form}
          level={swapCheck.level}
          onClose={() => setSwapCheck(null)}
          onKeep={() => {
            const form = { ...swapCheck.form, countChecked: true }; // 그대로 저장 = 맞아요 (빨간 상자에 안 뜸)
            setSwapCheck(null);
            submitExpense(form, { skipSuggest: true, skipSwap: true });
          }}
          onSwap={() => {
            const next = swapped(swapCheck.form);
            setSwapCheck(null);
            setExpenseForm(next);
            submitExpense(next, { skipSuggest: true, skipSwap: true });
          }}
        />
      )}

      {/* 일비 모달 */}
      {dailyFeeModal.mode && (
        <div className="modal-bg">
          <div
            className="modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(480px, 100vw)",
              boxSizing: "border-box",
            }}
          >
            <h3 className="modal-title">
              {dailyFeeModal.mode === "add" ? "일비 추가" : "일비 수정"}
            </h3>
            <div style={{ marginBottom: "12px", textAlign: "center" }}>
              <img
                src="/seoulcitytour_fee.png"
                alt="일비 기준표"
                style={{
                  maxWidth: "100%",
                  borderRadius: "8px",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.1)",
                  cursor: "pointer",
                }}
                onClick={() => window.open("/seoulcitytour_fee.png", "_blank")}
              />
            </div>
            <form onSubmit={handleSubmitFee} className="modal-form">
              <div className="field">
                <label>날짜 *</label>
                <LockedDate value={dailyFeeForm.date || selectedDate} />
              </div>
              <div className="field">
                <label>일비 금액 *</label>
                <MoneyInput
                  value={dailyFeeForm.amount}
                  onChange={(v) => setDailyFeeForm((f) => ({ ...f, amount: v }))}
                />
              </div>
              <FeeOptions
                value={dailyFeeForm.options}
                onChange={(v) => setDailyFeeForm((f) => ({ ...f, options: v }))}
                fetcher={fetchGuideFeeOptions}
              />
              {dailyFeeForm.amount && (
                <div
                  style={{
                    background: "#fffbeb",
                    border: "1px solid #fde68a",
                    borderRadius: "8px",
                    padding: "12px",
                    fontSize: "13px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: "4px",
                    }}
                  >
                    <span>신고액 (3.3%)</span>
                    <span style={{ color: "#e53e3e", fontWeight: 600 }}>
                      -{" "}
                      {Math.round(
                        Number(dailyFeeForm.amount) * TAX_RATE,
                      ).toLocaleString()}
                      원
                    </span>
                  </div>
                  <div
                    style={{ display: "flex", justifyContent: "space-between" }}
                  >
                    <span>실수령액</span>
                    <span style={{ color: "#059669", fontWeight: 700 }}>
                      {(
                        Number(dailyFeeForm.amount) -
                        Math.round(Number(dailyFeeForm.amount) * TAX_RATE)
                      ).toLocaleString()}
                      원
                    </span>
                  </div>
                </div>
              )}
              {error && <p className="field-error">⚠ {error}</p>}
              <div className="modal-btns">
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setDailyFeeModal({ mode: null })}
                >
                  취소
                </button>
                <button type="submit" className="btn-primary">
                  {dailyFeeModal.mode === "add" ? "추가" : "수정"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
