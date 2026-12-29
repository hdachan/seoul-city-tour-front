import { useEffect, useState } from "react";
import GuideSettleList from "./GuidadminecategoryTab/GuideSettleList";
import GuideCategoryTab from "./GuidadminecategoryTab/GuideCategoryTab";
import FeeOptionTab from "./GuidadminecategoryTab/FeeOptionTab";
import SwapCheckTab from "./GuidadminecategoryTab/SwapCheckTab";
import { isPrivateTour } from "../../utils/guideTour";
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
import {
  fetchAdminLockStatus,
  toggleMonthLock,
  fetchTourNames,
  fetchAdminExpenseCategories,
  fetchAdminGuideIncome,
  addAdminIncome,
  fetchGuideTourOptions,
  addAdminWanbulIncome,
  updateAdminIncome,
  deleteAdminIncome,
  fetchAdminGuideExpense,
  addAdminExpense,
  updateAdminExpense,
  deleteAdminExpense,
  checkAdminExpenseCount,
  fetchAdminGuideDailyFee,
  addAdminDailyFee,
  updateAdminDailyFee,
  deleteAdminDailyFee,
  fetchAdminFeeOptions,
  fetchAdminDailyMemo,
  saveAdminDailyMemo,
  fetchAdminSummary,
} from "../../api/auth";
import { toDateStr } from "../../utils/dateUtils";
import { useDateRollover } from "../../utils/useToday";
import { wholeNumberProps } from "../../utils/wholeNumberInput";
import MoneyInput from "./MoneyInput";
import DayMemo from "./DayMemo";
import FeeOptions, { feeOptionsError, feeOptionsText } from "./FeeOptions";
import ExpenseSuggestModal from "./ExpenseSuggestModal";
import { SwapCheckModal, SwapIssues, SwapLiveWarning } from "./SwapCheck";
import { needsSwapCheck, swapIssues, swapped } from "../../utils/swapCheck";
import { suggestExpenseCategories } from "../../utils/expenseSuggest";
import {
  expenseUnit,
  expenseAmountLabel,
  isBookExpense,
  expenseRequiredError, isEtcExpense,
  withEtcExpense,
  expenseCountLabel,
} from "../../utils/expenseUnit";
import IncomeSortToggle, { DEFAULT_INCOME_SORT, sortIncomes } from "./IncomeSortToggle";
import { isSeparateOption } from "./GuidadminecategoryTab/guideDetailStats";
import GuideFormTabs from "./GuideFormTabs";
import { guideViewAsApi } from "../../api/guideViewAs";
import { payLabel, PAY_BUTTONS, payButtonValue, payFromButton } from "../../utils/payLabel";


const SelectBtn = ({ options, value, onChange, badgeFn }) => (
  <div style={{ display: "flex", gap: "8px" }}>
    {options.map((opt) => {
      const label =
        opt === "그외-현금"
          ? "현금"
          : opt === "그외-카드"
            ? "카드"
            : opt === "그외-교차"
              ? "교차"
              : opt;
      return (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          style={{
            flex: 1,
            padding: "9px",
            border: "1.5px solid",
            borderRadius: "8px",
            fontSize: "13px",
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
              : { background: "#fff", color: "#555", borderColor: "#e0e0e0" }),
          }}
        >
          {label}
        </button>
      );
    })}
  </div>
);

export default function GuideAdminContent() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const [summary, setSummary] = useState([]); // 카드뷰용 요약
  const [selectedGuide, setSelectedGuide] = useState(null);
  // 한 사람 상세: 🛠 관리자 화면 / 👤 그 가이드가 보는 📝 가이드 정산 화면 그대로 (문제 찾기 · 대신 입력)
  const [viewMode, setViewMode] = useState("admin");
  // 폰 (768px 미만): 표 대신 카드, 합계는 2칸씩
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const [selectedDate, setSelectedDate] = useState(
    toDateStr(new Date()),
  );
  // 자정이 지나면: 오늘을 보고 있었으면 새 오늘로, 이번 달 카드뷰였으면 새 달로 이동
  useDateRollover((prev, next) => {
    setSelectedDate((d) => (d === prev ? next : d));
    const [py, pm] = prev.split("-").map(Number);
    const [ny, nm] = next.split("-").map(Number);
    if (year === py && month === pm && (ny !== py || nm !== pm)) {
      setYear(ny);
      setMonth(nm);
    }
  });
  const [isLocked, setIsLocked] = useState(false);
  const [tourNames, setTourNames] = useState([]);
  const [activeMainTab, setActiveMainTab] = useState("list");
  const [expenseCategories, setExpenseCategories] = useState([]);
  const [incomes, setIncomes] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [dailyFees, setDailyFees] = useState([]);
  const [dailyMemos, setDailyMemos] = useState(null); // 📝 하루 비고 (null = 못 불러옴 → 칸 숨김)
  // 한 사람 상세 – 월 · 날짜 드롭다운 (📝 가이드 정산과 같은 모양)
  const pad2 = (n) => String(n).padStart(2, "0");
  // 보고 있는 날짜의 달 기준 (자료도 그 달 것을 불러옴)
  const ym = (selectedDate || toDateStr(now)).slice(0, 7);
  const [selY, selM] = ym.split("-").map(Number);
  const monthOptions = (() => {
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
    return y === now.getFullYear() ? `${m}월` : `${String(y).slice(2)}년 ${m}월`;
  };
  const dayOptions = Array.from(
    { length: new Date(selY, selM, 0).getDate() },
    (_, i) => `${ym}-${pad2(i + 1)}`,
  );
  const enteredDays = new Set(
    [...incomes, ...expenses, ...dailyFees].map((r) => r.date),
  );
  // 달을 바꾸면: 이번 달이면 오늘, 아니면 그 달 1일
  const changeMonth = (v) => {
    const [y, m] = v.split("-").map(Number);
    const t = toDateStr(new Date());
    setSelectedDate(t.startsWith(v) ? t : `${v}-01`);
    setYear(y);
    setMonth(m);
  };
  const [activeTab, setActiveTab] = useState("income");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showExtraPersons, setShowExtraPersons] = useState(false);
  const [incomeError, setIncomeError] = useState("");
  const [incomeModal, setIncomeModal] = useState({ mode: null, data: null });
  const [expenseModal, setExpenseModal] = useState({ mode: null, data: null });
  const [dailyFeeModal, setDailyFeeModal] = useState({
    mode: null,
    data: null,
  });
  const [incomeForm, setIncomeForm] = useState({});
  const isPrivateIncome = isPrivateTour(incomeForm.tourName); // 금액 = 총액, 인원 한 칸
  const tourOptions = useTourOptions(incomeForm.tourName, fetchGuideTourOptions);
  const [expenseForm, setExpenseForm] = useState({});
  // 💡 기타로 적었는데 이미 있는 항목과 맞을 때 팝업 { matches }
  const [expenseSuggest, setExpenseSuggest] = useState(null);
  // 🔁 금액 · 인원이 바뀐 것 같을 때 저장 전에 물어봄 { level, form }
  const [swapCheck, setSwapCheck] = useState(null);
  const [dailyFeeForm, setDailyFeeForm] = useState({});

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);

  useEffect(() => {
    fetchTourNames()
      .then((t) => {
        setTourNames(t.data);
      })
      .catch(() => setError("데이터를 불러오지 못했습니다."));
    loadExpenseCategories();
  }, []);

  // 카드뷰 요약 로드
  useEffect(() => {
    const d = new Date(selectedDate);
    const y = selectedGuide ? d.getFullYear() : year;
    const m = selectedGuide ? d.getMonth() + 1 : month;
    if (!isNaN(y) && !isNaN(m)) {
      fetchAdminSummary(y, m)
        .then((res) => setSummary(res.data))
        .catch(() => {});
    }
  }, [selectedDate, year, month]);

  // 사람 · 달이 바뀌면 새 비고가 오기 전까지 칸 숨김 (빈칸으로 보고 덮어쓰지 않게)
  useEffect(() => setDailyMemos(null), [selectedGuide, ym]);

  useEffect(() => {
    if (!selectedGuide) return;
    loadDetail();
  }, [selectedGuide, selectedDate]);

  const loadExpenseCategories = () => {
    fetchAdminExpenseCategories()
      .then((r) => {
        setExpenseCategories(r.data);
      })
      .catch(() => {});
  };

  const loadDetail = async () => {
    const dt = new Date(selectedDate);
    const curYear = dt.getFullYear();
    const curMonth = dt.getMonth() + 1;
    if (isNaN(curYear) || isNaN(curMonth)) return;
    try {
      const [lockRes, i, e, d, dm] = await Promise.all([
        fetchAdminLockStatus(selectedGuide.username, curYear, curMonth),
        fetchAdminGuideIncome(selectedGuide.username, curYear, curMonth),
        fetchAdminGuideExpense(selectedGuide.username, curYear, curMonth),
        fetchAdminGuideDailyFee(selectedGuide.username, curYear, curMonth),
        fetchAdminDailyMemo(selectedGuide.username, curYear, curMonth).catch(() => ({ data: null })),
      ]);
      setIsLocked(lockRes.data.locked);
      setIncomes(i.data);
      setExpenses(e.data);
      setDailyFees(d.data);
      setDailyMemos(dm.data);
    } catch {
      setError("데이터를 불러오지 못했습니다.");
    }
  };

  const saveDayMemo = async (memo) => {
    const date = selectedDate;
    await saveAdminDailyMemo(selectedGuide.username, date, memo);
    setDailyMemos((list) => [
      ...(list || []).filter((m) => m.date !== date),
      ...(memo ? [{ date, memo }] : []),
    ]);
  };

  const reloadSummary = () =>
    fetchAdminSummary(year, month)
      .then((res) => setSummary(res.data))
      .catch(() => {});

  const handleToggleLock = async (guide, currentLocked) => {
    const newLocked = !currentLocked;
    try {
      await toggleMonthLock(guide.username, year, month, newLocked);
      if (selectedGuide?.username === guide.username) setIsLocked(newLocked);
      setSuccess(
        newLocked
          ? `🔒 ${guide.name} ${month}월 잠금`
          : `🔓 ${guide.name} ${month}월 잠금 해제`,
      );
      reloadSummary();
    } catch {
      setError("변경 실패");
    }
  };

  // CRUD handlers
  const openIncomeAdd = () => {
    setIncomeForm({
      tourName: "",
      representativeName: "",
      paymentType: "현금",
      amount: "",
      headcount: "",
      date: selectedDate,
      adult: "",
      child: "",
      childAmount: "",
      infant: "",
      memo: "",
      note: "",
      noteCustom: "",
    });
    setIncomeModal({ mode: "add" });
  };
  const openIncomeEdit = (row) => {
    setIncomeForm({
      tourName: row.tourName,
      representativeName: row.representativeName,
      options: row.options || [],
      paymentType: row.paymentType,
      amount: row.amount || "",
      headcount: row.headcount || "",
      date: row.date || selectedDate,
      adult: row.adult || "",
      child: row.child || "",
      childAmount: row.childAmount || "",
      infant: row.infant || "",
      memo: row.memo || "",
      note: row.note || "",
      cashAmount: row.cashAmount || "",
      cardAmount: row.cardAmount || "",
    });
    setIncomeModal({ mode: "edit", data: row });
  };
  const handleSubmitIncome = async (e) => {
    e.preventDefault();
    setIncomeError("");
    setError("");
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
        await addAdminWanbulIncome({
          ...wanbulPayload(incomeForm, isPrivateIncome),
          guideUsername: selectedGuide.username,
        });
        setSuccess("추가되었습니다.");
      } else if (incomeModal.mode === "add") {
        await addAdminIncome({
          ...incomeForm,
          guideUsername: selectedGuide.username,
        });
        setSuccess("추가되었습니다.");
      } else {
        await updateAdminIncome(incomeModal.data.id, incomeForm);
        setSuccess("수정되었습니다.");
      }
      setIncomeModal({ mode: null });
      loadDetail();
      reloadSummary();
    } catch (err) {
      setIncomeError(err.response?.data?.error || "처리 실패");
    }
  };
  const handleDeleteIncome = async (id) => {
    if (!window.confirm("삭제할까요?")) return;
    try {
      await deleteAdminIncome(id);
      loadDetail();
      reloadSummary();
    } catch {
      setError("삭제 실패");
    }
  };

  const openExpenseAdd = () => {
    setExpenseCategories([]);
    setExpenseForm({
      tourName: "",
      expenseType: "",
      date: selectedDate,
      amount: "",
      headcount: "",
      adult: "",
      child: "",
      childAmount: "",
      infant: "",
      memo: "",
      paymentType: "현금",
    });
    setExpenseModal({ mode: "add" });
  };
  const openExpenseEdit = (row) => {
    setExpenseForm({
      tourName: row.tourName || "",
      expenseType: row.expenseType,
      date: row.date || selectedDate,
      memo: row.memo || "",
      amount: row.amount,
      headcount: row.headcount,
      adult: row.adult || "",
      child: row.child || "",
      childAmount: row.childAmount || "",
      infant: row.infant || "",
      // 예전에 관리자 화면에서 "카드"로 저장한 지출도 가이드 화면처럼 "법인카드"로 보이게
      paymentType: row.paymentType === "카드" ? "법인카드" : row.paymentType,
    });
    setExpenseCategories([]); // 먼저 초기화
    if (row.tourName) {
      const t = tourNames.find((t) => t.name === row.tourName);
      fetchAdminExpenseCategories(t?.id)
        .then((r) => {
          setExpenseCategories(
            t
              ? r.data
              : r.data.filter(
                  (c) =>
                    c.tourNameId &&
                    tourNames.some(
                      (tn) =>
                        tn.name === row.tourName && tn.id === c.tourNameId,
                    ),
                ),
          );
          setExpenseModal({ mode: "edit", data: row });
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
    const requiredError = expenseRequiredError(expenseForm);
    if (requiredError) {
      setError(requiredError);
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
    // 북한책은 권수만 적음 (금액 칸 없음 → 0원으로 저장)
    const payload = isBookExpense(expenseForm.expenseType)
      ? { ...expenseForm, amount: 0 }
      : expenseForm;
    try {
      if (expenseModal.mode === "add") {
        await addAdminExpense({
          ...payload,
          guideUsername: selectedGuide.username,
        });
        setSuccess("추가되었습니다.");
      } else {
        await updateAdminExpense(expenseModal.data.id, payload);
        setSuccess("수정되었습니다.");
      }
      setExpenseModal({ mode: null });
      loadDetail();
      reloadSummary();
    } catch (err) {
      setError(err.response?.data?.error || "처리 실패");
    }
  };
  const handleDeleteExpense = async (id) => {
    if (!window.confirm("삭제할까요?")) return;
    try {
      await deleteAdminExpense(id);
      loadDetail();
      reloadSummary();
    } catch {
      setError("삭제 실패");
    }
  };

  const openFeeAdd = () => {
    setDailyFeeForm({ amount: "", date: selectedDate, options: [] });
    setDailyFeeModal({ mode: "add" });
  };
  const openFeeEdit = (row) => {
    setDailyFeeForm({ amount: row.amount, date: row.date, options: row.options || [] });
    setDailyFeeModal({ mode: "edit", data: row });
  };
  const handleSubmitFee = async (e) => {
    e.preventDefault();
    setError("");
    const optionError = feeOptionsError(dailyFeeForm.options);
    if (optionError) {
      setError(optionError);
      return;
    }
    try {
      if (dailyFeeModal.mode === "add") {
        await addAdminDailyFee({
          amount: Number(dailyFeeForm.amount),
          date: dailyFeeForm.date,
          options: dailyFeeForm.options,
          guideUsername: selectedGuide.username,
        });
        setSuccess("추가되었습니다.");
      } else {
        await updateAdminDailyFee(
          dailyFeeModal.data.id,
          Number(dailyFeeForm.amount),
          dailyFeeForm.date,
          dailyFeeForm.options,
        );
        setSuccess("수정되었습니다.");
      }
      setDailyFeeModal({ mode: null });
      loadDetail();
      reloadSummary();
    } catch (err) {
      setError(err.response?.data?.error || "처리 실패");
    }
  };
  const handleDeleteFee = async (id) => {
    if (!window.confirm("삭제할까요?")) return;
    try {
      await deleteAdminDailyFee(id);
      loadDetail();
      reloadSummary();
    } catch {
      setError("삭제 실패");
    }
  };

  const [incomeSort, setIncomeSort] = useState(DEFAULT_INCOME_SORT);
  const filteredIncomes = sortIncomes(incomes.filter((r) => r.date === selectedDate), incomeSort);
  const filteredExpenses = expenses.filter((e) => e.date === selectedDate);
  const filteredDailyFees = dailyFees.filter((d) => d.date === selectedDate);

  // 현금으로 받은 돈 (인삼 · 책 옵션만 빼고, 그 돈은 아래 인삼 · 책 칸 · 🎟️ 옵션별 통계에서 따로 봄). 서버가 cashIn 으로 계산해서 줌
  const cashTotal = filteredIncomes.reduce((s, r) => s + (r.cashIn || 0), 0);
  const expCashTotal = filteredExpenses
    .filter((e) => e.paymentType === "현금")
    .reduce((s, e) => s + (e.totalAmount || 0), 0);
  const netTotal = cashTotal - expCashTotal;
  // 카드 수입합계: 카드로 받은 돈 (인삼 · 책 옵션만 빼고, 그외-교차는 카드 금액만)
  const cardTotal = filteredIncomes.reduce((s, r) => s + (r.cardIn || 0), 0);
  // 지출합계 (카드): 현금이 아닌 지출 (카드 · 법인카드)
  const expCardTotal = filteredExpenses
    .filter((e) => e.paymentType !== "현금")
    .reduce((s, e) => s + (e.totalAmount || 0), 0);
  // 인삼 · 책 옵션 현금 / 카드 합계 (교차는 현금 · 카드 금액으로 나눠서) – 위 수입합계에는 안 들어감
  const optionPart = (key) =>
    filteredIncomes.reduce(
      (s, r) =>
        s +
        (r.options || [])
          .filter((o) => isSeparateOption(o.optionName))
          .reduce((t, o) => t + Number(o[key] || 0), 0),
      0,
    );
  const optionCashTotal = optionPart("cashAmount");
  const optionCardTotal = optionPart("cardAmount");
  const totalHeadcount = filteredIncomes.reduce(
    (s, r) => s + (Number(r.headcount) || 0),
    0,
  );

  const fmt = (n) => Number(n).toLocaleString() + "원";
  const payBadge = (type) =>
    ({
      현금: { background: "#d1fae5", color: "#065f46" },
      카드: { background: "#dbeafe", color: "#1e40af" },
      그외: { background: "#f3f4f6", color: "#555" },
      완불: { background: "#fef9c3", color: "#854d0e" },
      "그외-현금": { background: "#f3f4f6", color: "#555" },
      "그외-카드": { background: "#f3f4f6", color: "#555" },
      "그외-교차": { background: "#f3f4f6", color: "#555" },
    })[type] || { background: "#f3f4f6", color: "#555" };
  const expTypeBadge = (type) =>
    type === "북한관 입장료"
      ? { background: "#fef3c7", color: "#92400e" }
      : { background: "#ede9fe", color: "#5b21b6" };

  const filterBarJsx = (
    <div
      className="ga-filterbar"
      style={{
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "10px",
        marginBottom: "1.2rem",
        background: "#fff",
        padding: "12px 16px",
        borderRadius: "12px",
        boxShadow: "0 1px 4px rgba(0,0,0,0.07)",
      }}
    >
      {selectedGuide && (
        <button
          onClick={() => {
            setSelectedGuide(null);
            setViewMode("admin");
          }}
          style={{
            padding: "7px 12px",
            border: "1.5px solid #e0e0e0",
            borderRadius: "8px",
            background: "#fff",
            cursor: "pointer",
            fontSize: "13px",
            color: "#555",
          }}
        >
          ← 목록
        </button>
      )}
      {!selectedGuide && (
        <>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            style={selStyle}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}년
              </option>
            ))}
          </select>
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            style={selStyle}
          >
            {months.map((m) => (
              <option key={m} value={m}>
                {m}월
              </option>
            ))}
          </select>
        </>
      )}
      {/* 📝 가이드 정산 화면처럼 월 · 날짜 드롭다운 (기록 있는 날 ●, 잠긴 달 🔒) */}
      {selectedGuide && viewMode === "admin" && (
        <div className="ga-dates" style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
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
          <select
            className="gf-date-select is-day"
            aria-label="날짜"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          >
            {dayOptions.map((d) => (
              <option key={d} value={d}>
                {selM}월 {parseInt(d.slice(8), 10)}일 ({weekdayOf(d)})
                {d === toDateStr(new Date()) ? " 오늘" : ""}
                {enteredDays.has(d) ? " ●" : ""}
                {isLocked ? " 🔒" : ""}
              </option>
            ))}
          </select>
        </div>
      )}
      {selectedGuide && (
        <span
          style={{
            fontSize: "14px",
            fontWeight: 600,
            color: "#1a1a1a",
            marginLeft: "4px",
          }}
        >
          {selectedGuide.name}
        </span>
      )}
      {selectedGuide && (
        <div className="ga-viewmode" role="group" aria-label="보는 방식">
          <button
            type="button"
            className={viewMode === "admin" ? "active" : ""}
            onClick={() => {
              // 👤 화면에서 고친 내용이 보이게 다시 불러옴
              if (viewMode !== "admin") loadDetail();
              setViewMode("admin");
            }}
          >
            🛠 관리자 화면
          </button>
          <button
            type="button"
            className={viewMode === "user" ? "active" : ""}
            onClick={() => setViewMode("user")}
          >
            👤 {selectedGuide.name} 화면
          </button>
        </div>
      )}
      {selectedGuide && viewMode === "admin" && (
        <button
          className="ga-lock"
          onClick={() => handleToggleLock(selectedGuide, isLocked)}
          style={{
            marginLeft: "auto",
            padding: "8px 16px",
            border: "1.5px solid",
            borderRadius: "8px",
            fontSize: "13px",
            cursor: "pointer",
            fontWeight: 600,
            background: isLocked ? "#f0fff4" : "#fff0f0",
            color: isLocked ? "#276749" : "#e53e3e",
            borderColor: isLocked ? "#c6f6d5" : "#fed7d7",
          }}
        >
          {isLocked ? "🔒 잠금 (정산 완료)" : "🔓 입력 가능"}
        </button>
      )}
    </div>
  );

  // 🔁 금액·인원 확인 탭에서 [열기] → 그 가이드 · 그날 지출 (관리자 화면)
  const openSwapRow = (e) => {
    const [y, m] = e.date.split("-").map(Number);
    setYear(y);
    setMonth(m);
    setSelectedDate(e.date);
    setViewMode("admin");
    setSelectedGuide({ username: e.guideUsername, name: e.guideName });
    setActiveTab("expense");
    setActiveMainTab("list");
  };

  // 일비 관리 탭의 안내 문구 (정산 목록 탭과 같은 모양)
  const feeAlertJsx = (
    <>
      {error && (
        <div className="alert alert-error" onClick={() => setError("")}>
          ⚠ {error}
        </div>
      )}
      {success && (
        <div className="alert alert-success" onClick={() => setSuccess("")}>
          {success}
        </div>
      )}
    </>
  );

  // ── 카드 뷰 ──
  if (!selectedGuide) {
    return (
      <div>
        <div className="gf-tab-bar" style={{ marginBottom: "16px" }}>
          <button
            className={`gf-tab ${activeMainTab === "list" ? "active" : ""}`}
            onClick={() => setActiveMainTab("list")}
          >
            📋 정산 목록
          </button>
          <button
            className={`gf-tab ${activeMainTab === "category" ? "active" : ""}`}
            onClick={() => setActiveMainTab("category")}
          >
            🏷 투어 카테고리
          </button>
          <button
            className={`gf-tab ${activeMainTab === "expense-category" ? "active" : ""}`}
            onClick={() => {
              setActiveMainTab("expense-category");
              loadExpenseCategories();
            }}
          >
            💸 지출 카테고리
          </button>
          <button
            className={`gf-tab ${activeMainTab === "fee-option" ? "active" : ""}`}
            onClick={() => setActiveMainTab("fee-option")}
          >
            💵 일비 관리
          </button>
          <button
            className={`gf-tab ${activeMainTab === "swap-check" ? "active" : ""}`}
            onClick={() => setActiveMainTab("swap-check")}
          >
            🔁 금액·인원 확인
          </button>
        </div>

        <GuideCategoryTab
          activeMainTab={activeMainTab}
          tourNames={tourNames}
          setTourNames={setTourNames}
          expenseCategories={expenseCategories}
          setExpenseCategories={setExpenseCategories}
          setSuccess={setSuccess}
          setError={setError}
        />
        {activeMainTab === "fee-option" && (
          <>
            {feeAlertJsx}
            <FeeOptionTab setSuccess={setSuccess} setError={setError} />
          </>
        )}
        {activeMainTab === "swap-check" && (
          <>
            {feeAlertJsx}
            <SwapCheckTab
              year={year}
              month={month}
              setError={setError}
              setSuccess={setSuccess}
              onOpen={openSwapRow}
            />
          </>
        )}

        {activeMainTab === "list" && (
          <div>
            {filterBarJsx}
            {error && (
              <div className="alert alert-error" onClick={() => setError("")}>
                ⚠ {error}
              </div>
            )}
            {success && (
              <div
                className="alert alert-success"
                onClick={() => setSuccess("")}
              >
                {success}
              </div>
            )}

            <GuideSettleList
              summary={summary}
              onOpen={(g) => setSelectedGuide({ username: g.username, name: g.name })}
              onToggleLock={handleToggleLock}
            />
          </div>
        )}
      </div>
    );
  }

  // ── 상세 뷰: 👤 그 가이드 화면 그대로 ──
  if (viewMode === "user") {
    return (
      <div>
        {filterBarJsx}
        <GuideFormTabs
          key={selectedGuide.username}
          api={guideViewAsApi(selectedGuide.username)}
          viewAs={selectedGuide}
          initialDate={selectedDate}
        />
      </div>
    );
  }

  // ── 상세 뷰 ──
  return (
    <div>
      {/* 메인 탭 */}
      <div className="gf-tab-bar" style={{ marginBottom: "16px" }}>
        <button
          className={`gf-tab ${activeMainTab === "list" ? "active" : ""}`}
          onClick={() => setActiveMainTab("list")}
        >
          📋 정산 목록
        </button>
        <button
          className={`gf-tab ${activeMainTab === "category" ? "active" : ""}`}
          onClick={() => setActiveMainTab("category")}
        >
          🏷 투어 카테고리
        </button>
        <button
          className={`gf-tab ${activeMainTab === "expense-category" ? "active" : ""}`}
          onClick={() => {
            setActiveMainTab("expense-category");
            loadExpenseCategories();
          }}
        >
          💸 지출 카테고리
        </button>
        <button
          className={`gf-tab ${activeMainTab === "fee-option" ? "active" : ""}`}
          onClick={() => setActiveMainTab("fee-option")}
        >
          💵 일비 관리
        </button>
        <button
          className={`gf-tab ${activeMainTab === "swap-check" ? "active" : ""}`}
          onClick={() => setActiveMainTab("swap-check")}
        >
          🔁 금액·인원 확인
        </button>
      </div>

      {/* 카테고리 탭 (목록 화면과 같은 공용 화면 – 투어 옵션 포함) */}
      <GuideCategoryTab
        activeMainTab={activeMainTab}
        tourNames={tourNames}
        setTourNames={setTourNames}
        expenseCategories={expenseCategories}
        setExpenseCategories={setExpenseCategories}
        setSuccess={setSuccess}
        setError={setError}
      />
      {activeMainTab === "fee-option" && (
        <>
          {feeAlertJsx}
          <FeeOptionTab setSuccess={setSuccess} setError={setError} />
        </>
      )}
      {activeMainTab === "swap-check" && (
        <>
          {feeAlertJsx}
          <SwapCheckTab
            year={year}
            month={month}
            setError={setError}
            setSuccess={setSuccess}
            onOpen={openSwapRow}
          />
        </>
      )}

      {activeMainTab === "list" && (
        <div>
          {filterBarJsx}
          {error && (
            <div className="alert alert-error" onClick={() => setError("")}>
              ⚠ {error}
            </div>
          )}
          {success && (
            <div className="alert alert-success" onClick={() => setSuccess("")}>
              {success}
            </div>
          )}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              marginBottom: "1rem",
              padding: "10px 16px",
              background: isLocked ? "#f0fff4" : "#fffbeb",
              border: `1px solid ${isLocked ? "#c6f6d5" : "#fde68a"}`,
              borderRadius: "8px",
              fontSize: "13px",
            }}
          >
            <span
              style={{
                fontWeight: 600,
                color: isLocked ? "#276749" : "#92400e",
              }}
            >
              {isLocked ? "🔒 잠긴 달입니다. 가이드는 입력 · 수정할 수 없어요." : "🔓 가이드가 입력할 수 있는 달입니다."}
            </span>
          </div>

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
                await checkAdminExpenseCount(e.id);
                loadDetail();
              } catch (err) {
                setError(err.response?.data?.error || "확인 실패");
              }
            }}
          />

          <div
            style={{
              display: "grid",
              gridTemplateColumns: isMobile ? "repeat(2,1fr)" : "repeat(4,1fr)",
              gap: isMobile ? "8px" : "12px",
              marginBottom: "1.2rem",
            }}
          >
            <div style={cardStyle(isMobile, "#eff6ff")}>
              <div style={labelStyle}>총 인원수</div>
              <div style={{ ...valueStyle, ...(isMobile ? mobileValue : {}), color: "#1557b0" }}>
                {totalHeadcount}명
              </div>
            </div>
            <div style={cardStyle(isMobile, "#e0e7ff")}>
              <div style={labelStyle}>현금 수입합계</div>
              <div style={{ ...valueStyle, ...(isMobile ? mobileValue : {}), color: "#059669" }}>
                {fmt(cashTotal)}
              </div>
            </div>
            <div style={cardStyle(isMobile, "#fde8e8")}>
              <div style={labelStyle}>지출합계 (현금)</div>
              <div style={{ ...valueStyle, ...(isMobile ? mobileValue : {}), color: "#e53e3e" }}>
                {fmt(expCashTotal)}
              </div>
            </div>
            <div style={cardStyle(isMobile, netTotal >= 0 ? "#ecfdf5" : "#fff0f0")}>
              <div style={labelStyle}>토탈</div>
              <div
                style={{
                  ...valueStyle,
                  ...(isMobile ? mobileValue : {}),
                  color: netTotal >= 0 ? "#059669" : "#e53e3e",
                }}
              >
                {netTotal >= 0 ? "+" : ""}
                {fmt(netTotal)}
              </div>
            </div>
          </div>

          {/* 카드 수입 · 카드 지출 · 옵션 현금 / 카드 (토탈 계산에는 안 들어감) */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: isMobile ? "repeat(2,1fr)" : "repeat(4,1fr)",
              gap: isMobile ? "8px" : "12px",
              marginTop: "-0.6rem",
              marginBottom: "1.2rem",
            }}
          >
            <div style={cardStyle(isMobile, "#dbeafe")}>
              <div style={labelStyle}>카드 수입합계</div>
              <div style={{ ...valueStyle, ...(isMobile ? mobileValue : {}), color: "#1e40af" }}>
                {fmt(cardTotal)}
              </div>
            </div>
            <div style={cardStyle(isMobile, "#fde8e8")}>
              <div style={labelStyle}>지출합계 (카드)</div>
              <div style={{ ...valueStyle, ...(isMobile ? mobileValue : {}), color: "#e53e3e" }}>
                {fmt(expCardTotal)}
              </div>
            </div>
            <div style={cardStyle(isMobile, "#fef3c7")}>
              <div style={labelStyle}>인삼 · 책 현금 합계</div>
              <div style={{ ...valueStyle, ...(isMobile ? mobileValue : {}), color: "#92400e" }}>
                {fmt(optionCashTotal)}
              </div>
            </div>
            <div style={cardStyle(isMobile, "#fef3c7")}>
              <div style={labelStyle}>인삼 · 책 카드 합계</div>
              <div style={{ ...valueStyle, ...(isMobile ? mobileValue : {}), color: "#92400e" }}>
                {fmt(optionCardTotal)}
              </div>
            </div>
          </div>

          {dailyMemos && (
            <DayMemo
              key={`${selectedGuide.username}-${selectedDate}`}
              memo={dailyMemos.find((m) => m.date === selectedDate)?.memo || ""}
              canEdit
              onSave={saveDayMemo}
            />
          )}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: isMobile ? "wrap" : "nowrap",
              gap: isMobile ? "8px" : 0,
              marginBottom: isMobile ? "10px" : "0",
            }}
          >
            <div className="gf-tab-bar" style={{ marginBottom: 0, flex: isMobile ? "1 1 100%" : 1 }}>
              <button
                className={`gf-tab ${activeTab === "income" ? "active" : ""}`}
                onClick={() => setActiveTab("income")}
              >
                수입 ({filteredIncomes.length}건)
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
            <div className={isMobile ? "ga-add-full" : ""} style={{ paddingLeft: isMobile ? 0 : "12px", width: isMobile ? "100%" : "auto" }}>
              {activeTab === "income" && (
                <button className="btn-primary" onClick={openIncomeAdd}>
                  ＋수입추가
                </button>
              )}
              {activeTab === "expense" && (
                <button className="btn-primary" onClick={openExpenseAdd}>
                  ＋ 지출추가
                </button>
              )}
              {activeTab === "dailyfee" && (
                <button className="btn-primary" onClick={openFeeAdd}>
                  ＋ 일비추가
                </button>
              )}
            </div>
          </div>

          {activeTab === "income" && (
            <IncomeSortToggle value={incomeSort} onChange={setIncomeSort} />
          )}
          {activeTab === "income" && isMobile && (
            <div className="ga-cards">
              {filteredIncomes.length === 0 ? (
                <div className="ga-card-empty">수입 내역이 없습니다.</div>
              ) : (
                filteredIncomes.map((i) => (
                  <div key={i.id} className="ga-card">
                    <div className="ga-card-top">
                      <div>
                        <div className="ga-card-title">{i.tourName}</div>
                        <div className="ga-card-sub">
                          {i.date}
                          {i.representativeName ? ` · ${i.representativeName}` : ""}
                        </div>
                      </div>
                      <span className="pay-badge" style={payBadge(i.paymentType)}>
                        {payLabel(i.paymentType)}
                      </span>
                    </div>
                    <div className="ga-card-mid">
                      <div className="ga-card-detail">
                        {Number(i.amount) > 0 && (
                          <div>
                            {isPrivateTour(i.tourName) ? "총액" : "어른"} {fmt(i.amount)}
                          </div>
                        )}
                        {Number(i.childAmount) > 0 && <div>아이 {fmt(i.childAmount)}</div>}
                        {i.adult ? (
                          <div>
                            {isPrivateTour(i.tourName) ? "인원" : "어른"} {i.adult}
                            {i.child ? ` / 아이 ${i.child}` : ""}
                            {i.infant ? ` / 유아 ${i.infant}` : ""}명
                          </div>
                        ) : i.headcount ? (
                          <div>{i.headcount}명</div>
                        ) : null}
                        {i.paymentType === "그외-교차" && (
                          <div>
                            현금 {fmt(i.cashAmount || 0)} / 카드 {fmt(i.cardAmount || 0)}
                          </div>
                        )}
                        {i.memo && <div className="ga-card-memo">비고: {i.memo}</div>}
                      </div>
                      <div className="ga-card-total">
                        {i.totalAmount ? fmt(i.totalAmount) : "-"}
                        <OptionList options={i.options} />
                      </div>
                    </div>
                    <div className="ga-card-btns">
                      <button onClick={() => openIncomeEdit(i)} style={editBtnStyle}>
                        수정
                      </button>
                      <button onClick={() => handleDeleteIncome(i.id)} className="delete-btn">
                        삭제
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
          {activeTab === "income" && !isMobile && (
            <div className="gf-table-wrap">
              <table className="gf-table">
                <colgroup>
                  <col style={{ width: "10%" }} />
                  <col style={{ width: "13%" }} />
                  <col style={{ width: "10%" }} />
                  <col style={{ width: "8%" }} />
                  <col style={{ width: "11%" }} />
                  <col style={{ width: "10%" }} />
                  <col style={{ width: "12%" }} />
                  <col style={{ width: "12%" }} />
                  <col style={{ width: "14%" }} />
                </colgroup>
                <thead>
                  <tr>
                    <th>날짜</th>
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
                  {filteredIncomes.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="empty">
                        수입 내역이 없습니다.
                      </td>
                    </tr>
                  ) : (
                    filteredIncomes.map((i) => (
                      <tr key={i.id}>
                        <td style={{ color: "#888", fontSize: "12px" }}>
                          {i.date}
                        </td>
                        <td>{i.tourName}</td>
                        <td>{i.representativeName || "-"}</td>
                        <td>
                          <span
                            className="pay-badge"
                            style={payBadge(i.paymentType)}
                          >
                            {payLabel(i.paymentType)}
                          </span>
                        </td>
                        <td className="td-right">
                          {Number(i.amount) > 0 && (
                            <div>{Number(i.amount).toLocaleString()}원</div>
                          )}
                          {Number(i.childAmount) > 0 && (
                            <div style={{ fontSize: "11px", color: "#888" }}>
                              아이 {Number(i.childAmount).toLocaleString()}원
                            </div>
                          )}
                          {!Number(i.amount) && !Number(i.childAmount) && (
                            <span>-</span>
                          )}
                        </td>
                        <td className="td-center">
                          {i.adult ? (
                            <div>
                              <div>어른 {i.adult}명</div>
                              {i.child > 0 && (
                                <div
                                  style={{ fontSize: "11px", color: "#888" }}
                                >
                                  아이 {i.child}명
                                </div>
                              )}
                              {i.infant > 0 && (
                                <div
                                  style={{ fontSize: "11px", color: "#888" }}
                                >
                                  유아 {i.infant}명
                                </div>
                              )}
                            </div>
                          ) : i.headcount ? (
                            i.headcount + "명"
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="td-right total-cell">
                          {i.totalAmount ? fmt(i.totalAmount) : "-"}
                          <OptionList options={i.options} />
                          {i.paymentType === "그외-교차" && (
                            <div
                              style={{
                                fontSize: "10px",
                                color: "#aaa",
                                marginTop: "2px",
                              }}
                            >
                              현 {fmt(i.cashAmount || 0)} / 카{" "}
                              {fmt(i.cardAmount || 0)}
                            </div>
                          )}
                        </td>
                        <td style={{ fontSize: "12px", color: "#888" }}>
                          {i.memo || "-"}
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: "4px" }}>
                            <button
                              onClick={() => openIncomeEdit(i)}
                              style={editBtnStyle}
                            >
                              수정
                            </button>
                            <button
                              onClick={() => handleDeleteIncome(i.id)}
                              className="delete-btn"
                            >
                              삭제
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "expense" && isMobile && (
            <div className="ga-cards">
              {filteredExpenses.length === 0 ? (
                <div className="ga-card-empty">지출 내역이 없습니다.</div>
              ) : (
                filteredExpenses.map((e) => (
                  <div key={e.id} className="ga-card">
                    <div className="ga-card-top">
                      <div>
                        <div className="ga-card-title">
                          <span className="pay-badge" style={expTypeBadge(e.expenseType)}>
                            {e.expenseType}
                          </span>
                        </div>
                        <div className="ga-card-sub">
                          {e.date}
                          {e.tourName ? ` · ${e.tourName}` : ""}
                        </div>
                      </div>
                      <span className="pay-badge" style={payBadge(e.paymentType)}>
                        {e.paymentType}
                      </span>
                    </div>
                    <div className="ga-card-mid">
                      <div className="ga-card-detail">
                        {!(isBookExpense(e.expenseType) && !e.amount) && <div>{fmt(e.amount)}</div>}
                        {e.headcount ? (
                          <div>
                            {e.headcount}
                            {expenseUnit(e.expenseType)}
                          </div>
                        ) : null}
                        {e.memo && <div className="ga-card-memo">비고: {e.memo}</div>}
                      </div>
                      <div className="ga-card-total" style={{ color: "#e53e3e" }}>
                        {e.totalAmount ? fmt(e.totalAmount) : "-"}
                      </div>
                    </div>
                    <div className="ga-card-btns">
                      <button onClick={() => openExpenseEdit(e)} style={editBtnStyle}>
                        수정
                      </button>
                      <button onClick={() => handleDeleteExpense(e.id)} className="delete-btn">
                        삭제
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
          {activeTab === "expense" && !isMobile && (
            <div className="gf-table-wrap">
              <table className="gf-table">
                <colgroup>
                  <col style={{ width: "10%" }} />
                  <col style={{ width: "12%" }} />
                  <col style={{ width: "14%" }} />
                  <col style={{ width: "8%" }} />
                  <col style={{ width: "11%" }} />
                  <col style={{ width: "8%" }} />
                  <col style={{ width: "11%" }} />
                  <col style={{ width: "12%" }} />
                  <col style={{ width: "14%" }} />
                </colgroup>
                <thead>
                  <tr>
                    <th>날짜</th>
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
                      <td colSpan={9} className="empty">
                        지출 내역이 없습니다.
                      </td>
                    </tr>
                  ) : (
                    filteredExpenses.map((e) => (
                      <tr key={e.id}>
                        <td style={{ color: "#888", fontSize: "12px" }}>
                          {e.date}
                        </td>
                        <td style={{ fontSize: "12px" }}>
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
                          <div style={{ display: "flex", gap: "4px" }}>
                            <button
                              onClick={() => openExpenseEdit(e)}
                              style={editBtnStyle}
                            >
                              수정
                            </button>
                            <button
                              onClick={() => handleDeleteExpense(e.id)}
                              className="delete-btn"
                            >
                              삭제
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "dailyfee" && isMobile && (
            <div className="ga-cards">
              {filteredDailyFees.length === 0 ? (
                <div className="ga-card-empty">일비 내역이 없습니다.</div>
              ) : (
                filteredDailyFees.map((d) => (
                  <div key={d.id} className="ga-card ga-card-row">
                    <div>
                      <div className="ga-card-sub">{d.date}</div>
                      <div className="ga-card-total" style={{ color: "#1d4ed8" }}>
                        {fmt(d.amount)}
                      </div>
                      {feeOptionsText(d.options) && (
                        <div className="ga-card-memo">{feeOptionsText(d.options)}</div>
                      )}
                    </div>
                    <div className="ga-card-btns" style={{ marginTop: 0 }}>
                      <button onClick={() => openFeeEdit(d)} style={editBtnStyle}>
                        수정
                      </button>
                      <button onClick={() => handleDeleteFee(d.id)} className="delete-btn">
                        삭제
                      </button>
                    </div>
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
                      <th>일비 금액</th>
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
                          <td style={{ color: "#888", fontSize: "12px" }}>
                            {d.date}
                          </td>
                          <td
                            className="td-right"
                            style={{ fontWeight: 600, color: "#1d4ed8" }}
                          >
                            {fmt(d.amount)}
                          </td>
                          <td style={{ whiteSpace: "normal" }}>{feeOptionsText(d.options) || "-"}</td>
                          <td style={{ display: "flex", gap: "4px" }}>
                            <button
                              onClick={() => openFeeEdit(d)}
                              style={editBtnStyle}
                            >
                              수정
                            </button>
                            <button
                              onClick={() => handleDeleteFee(d.id)}
                              className="delete-btn"
                            >
                              삭제
                            </button>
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
                style={{ minWidth: isMobile ? 0 : "360px", width: "100%", maxWidth: isMobile ? "none" : "480px" }}
              >
                <h3 className="modal-title">
                  수입 {incomeModal.mode === "add" ? "추가" : "수정"}
                </h3>
                <form onSubmit={handleSubmitIncome} className="modal-form">
                  <div className="field">
                    <label>날짜</label>
                    <LockedDate value={incomeForm.date || selectedDate} />
                  </div>
                  <div className="field">
                    <label>투어이름</label>
                    <select
                      value={incomeForm.tourName || ""}
                      onChange={(e) => {
                        const name = e.target.value;
                        // 프라이빗투어로 바꾸면 숨는 아이/유아 값은 비움
                        setIncomeForm(
                          isPrivateTour(name)
                            ? { ...incomeForm, tourName: name, child: "", childAmount: "", infant: "" }
                            : { ...incomeForm, tourName: name },
                        );
                        if (isPrivateTour(name)) setShowExtraPersons(false);
                        setIncomeForm(clearOptions);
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
                        value={incomeForm.representativeName || ""}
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
                    <label>결제유형</label>
                    <SelectBtn
                      options={PAY_BUTTONS}
                      value={payButtonValue(incomeForm.paymentType || "현금")}
                      onChange={(v) =>
                        setIncomeForm((f) =>
                          payFromButton(v) === f.paymentType
                            ? f
                            : { ...f, paymentType: payFromButton(v), cashAmount: "", cardAmount: "" },
                        )
                      }
                    />
                  </div>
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
                            onChange={(v) => setIncomeForm((f) => ({ ...f, cashAmount: v }))}
                          />
                        </div>
                        <div className="field">
                          <label>카드 총액</label>
                          <MoneyInput
                            value={incomeForm.cardAmount || ""}
                            onChange={(v) => setIncomeForm((f) => ({ ...f, cardAmount: v }))}
                          />
                        </div>
                      </div>
                      <div className="field">
                        <label>{isPrivateIncome ? "인원 (명)" : "어른 (명)"}</label>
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
                      <div className="field" style={isPrivateIncome ? { display: "none" } : undefined}>
                        <label>아이 (명)</label>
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
                      <div className="field" style={isPrivateIncome ? { display: "none" } : undefined}>
                        <label>유아 (명)</label>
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
                  {/* 완불 - 어른 기본 + 아이/유아 토글 */}
                  {incomeForm.paymentType === "완불" && (
                    <div>
                      <div
                        style={{
                          display:
                            isPrivateIncome || incomeModal.mode === "add"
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
                            <label>{isPrivateIncome ? "인원" : "어른"}</label>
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
                          {showExtraPersons && !isPrivateIncome && (
                            <div style={{ marginTop: "8px" }}>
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
                              <div className="field" style={{ marginTop: "8px" }}>
                                <label>
                                  유아{" "}
                                  <span style={{ fontSize: "10px", color: "#aaa" }}>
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
                        isPrivate={isPrivateIncome}
                      />
                    )}

                  {/* 현금/카드/그외 - 금액 + 어른 기본 + 아이/유아 토글 */}
                  {incomeForm.paymentType !== "완불" &&
                    incomeForm.paymentType !== "그외-교차" && (
                      <div>
                        <div
                          style={{
                            display: isPrivateIncome ? "none" : "flex",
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
                            gap: "8px",
                          }}
                        >
                          <div className="field">
                            <label>{isPrivateIncome ? "금액 (총액)" : "금액 (1인)"}</label>
                            <MoneyInput
                              value={incomeForm.amount || ""}
                              onChange={(v) => setIncomeForm((f) => ({ ...f, amount: v }))}
                            />
                          </div>
                          <div className="field">
                            <label>{isPrivateIncome ? "인원" : "어른"}</label>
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
                        {showExtraPersons && !isPrivateIncome && (
                          <div style={{ marginTop: "8px" }}>
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: "1fr 1fr",
                                gap: "8px",
                                marginBottom: "8px",
                              }}
                            >
                              <div className="field">
                                <label>아이 금액(1인)</label>
                                <MoneyInput
                                  value={incomeForm.childAmount || ""}
                                  onChange={(v) => setIncomeForm((f) => ({ ...f, childAmount: v }))}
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
                                  style={{ fontSize: "10px", color: "#aaa" }}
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
                      </div>
                    )}

                  {/* note 필드 - 그외 + DMZ/출렁다리 */}
                  {incomeForm.paymentType === "그외" &&
                    (incomeForm.tourName || "").match(/DMZ|출렁다리/i) && (
                      <div className="field">
                        <label>항목 선택</label>
                        <div
                          style={{
                            display: "flex",
                            gap: "6px",
                            flexWrap: "wrap",
                          }}
                        >
                          {["북한관 입장료", "가이드입장료", "기타"].map(
                            (opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setIncomeForm((f) => ({
                                    ...f,
                                    note: f.note === opt ? "" : opt,
                                  }))
                                }
                                style={{
                                  padding: "8px 14px",
                                  border: "1.5px solid",
                                  borderRadius: "8px",
                                  fontSize: "13px",
                                  cursor: "pointer",
                                  fontWeight:
                                    incomeForm.note === opt ? 700 : 400,
                                  background:
                                    incomeForm.note === opt
                                      ? "#e8f0fe"
                                      : "#fff",
                                  color:
                                    incomeForm.note === opt
                                      ? "#1557b0"
                                      : "#888",
                                  borderColor:
                                    incomeForm.note === opt
                                      ? "#1557b0"
                                      : "#e0e0e0",
                                }}
                              >
                                {opt}
                              </button>
                            ),
                          )}
                        </div>
                        {incomeForm.note === "기타" && (
                          <input
                            type="text"
                            placeholder="직접 입력"
                            value={incomeForm.noteCustom || ""}
                            onChange={(e) =>
                              setIncomeForm((f) => ({
                                ...f,
                                noteCustom: e.target.value,
                              }))
                            }
                            style={{
                              marginTop: "8px",
                              width: "100%",
                              padding: "9px 12px",
                              border: "1.5px solid #d8dce3",
                              borderRadius: "8px",
                              fontSize: "13px",
                              outline: "none",
                            }}
                          />
                        )}
                      </div>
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
                      <IncomeTotalBox form={incomeForm} isPrivate={isPrivateIncome} />
                    </>
                  )}
                  {/* note 필드 - 그외 + 모닝/오후/투어 */}
                  {incomeForm.paymentType === "그외" &&
                    (incomeForm.tourName || "").match(/모닝|오후|투어/i) && (
                      <div className="field">
                        <label>기타</label>
                        <input
                          type="text"
                          placeholder="내용 입력"
                          value={incomeForm.note || ""}
                          onChange={(e) =>
                            setIncomeForm((f) => ({
                              ...f,
                              note: e.target.value,
                            }))
                          }
                        />
                      </div>
                    )}
                  {/* 비고 (가이드 정산 입력창과 같은 칸) */}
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
                  {incomeError && (
                    <p className="field-error">⚠ {incomeError}</p>
                  )}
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
                style={{ minWidth: isMobile ? 0 : "360px", width: "100%", maxWidth: isMobile ? "none" : "480px" }}
              >
                <h3 className="modal-title">
                  지출 {expenseModal.mode === "add" ? "추가" : "수정"}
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
                        setExpenseForm((f) => ({
                          ...f,
                          tourName: e.target.value,
                          expenseType: "",
                        }));
                        const t = tourNames.find(
                          (t) => t.name === e.target.value,
                        );
                        if (t)
                          fetchAdminExpenseCategories(t.id)
                            .then((r) => setExpenseCategories(r.data))
                            .catch(() => {});
                      }}
                      style={{
                        width: "100%",
                        padding: "9px 12px",
                        border: "1.5px solid #e0e0e0",
                        borderRadius: "8px",
                        fontSize: "13px",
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
                        value={expenseForm.expenseType || ""}
                        onChange={(v) =>
                          setExpenseForm((f) => ({ ...f, expenseType: v }))
                        }
                        badgeFn={expTypeBadge}
                      />
                    </div>
                  )}
                  <div className="field">
                    <label>결제유형</label>
                    <SelectBtn
                      options={["현금", "법인카드"]}
                      value={expenseForm.paymentType || "현금"}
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
                      <label>{expenseAmountLabel(expenseForm.expenseType)}</label>
                      <MoneyInput
                        value={expenseForm.amount || ""}
                        onChange={(v) => setExpenseForm((f) => ({ ...f, amount: v }))}
                      />
                    </div>
                    )}
                    <div className="field">
                      <label>{expenseCountLabel(expenseForm.expenseType)}</label>
                      <input
                        type="number"
                        {...wholeNumberProps}
                        placeholder={expenseUnit(expenseForm.expenseType)}
                        className={needsSwapCheck(expenseForm, expenseModal.mode === "edit" ? expenseModal.data : null) ? "swap-bad" : undefined}
                        value={expenseForm.headcount || ""}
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
                style={{ minWidth: isMobile ? 0 : "360px", width: "100%", maxWidth: isMobile ? "none" : "480px" }}
              >
                <h3 className="modal-title">
                  일비 {dailyFeeModal.mode === "add" ? "추가" : "수정"}
                </h3>
                <form onSubmit={handleSubmitFee} className="modal-form">
                  <div className="field">
                    <label>날짜</label>
                    <LockedDate value={dailyFeeForm.date || selectedDate} />
                  </div>
                  <div className="field">
                    <label>금액</label>
                    <MoneyInput
                      value={dailyFeeForm.amount || ""}
                      onChange={(v) => setDailyFeeForm((f) => ({ ...f, amount: v }))}
                    />
                  </div>
                  <FeeOptions
                    value={dailyFeeForm.options}
                    onChange={(v) => setDailyFeeForm((f) => ({ ...f, options: v }))}
                    fetcher={fetchAdminFeeOptions}
                  />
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
      )}
    </div>
  );
}

const selStyle = {
  padding: "8px 12px",
  border: "1.5px solid #e0e0e0",
  borderRadius: "8px",
  fontSize: "14px",
  outline: "none",
  background: "#fff",
};
const cardStyle = (isMobile, bg) => ({
  background: "#fff",
  borderRadius: "12px",
  padding: isMobile ? "10px 12px" : "1rem 1.2rem",
  boxShadow: "0 1px 4px rgba(0,0,0,0.07)",
  borderLeft: `4px solid ${bg}`,
});
const labelStyle = { fontSize: "12px", color: "#888", marginBottom: "6px" };
const valueStyle = { fontSize: "20px", fontWeight: 700, color: "#1a1a1a" };
const mobileValue = { fontSize: "17px" };
const editBtnStyle = {
  padding: "4px 10px",
  background: "#eff6ff",
  color: "#1d4ed8",
  border: "1px solid #bfdbfe",
  borderRadius: "6px",
  fontSize: "12px",
  cursor: "pointer",
};
