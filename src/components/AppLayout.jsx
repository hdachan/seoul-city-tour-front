import { useState, useEffect, useCallback } from "react";
import {
  getRoleFromToken,
  isTokenExpired,
  clearSession,
  expireSession,
} from "../utils/tokenUtils";
import AdminContent from "./tabs/AdminContent";
import RecordContent from "./tabs/RecordContent";
import SettlementContent from "./tabs/SettlementContent";
import GinsengContent from "./tabs/GinsengContent";
import GuideAdminContent from "./tabs/GuideAdminContent";
import GuideStatsHub from "./tabs/GuidadminecategoryTab/GuideStatsHub";
import SalesAdminContent from "./tabs/salesAdmincomponent/SalesAdminContent";
import SalesAdminStatsTab from "./tabs/salesAdmincomponent/SalesAdminStatsTab";
import SalesContent from "./tabs/salesAdmincomponent/SalesContent";
import SalesHolidayTab from "./tabs/salesAdmincomponent/SalesHolidayTab";
import GuideFormTabs from "./tabs/GuideFormTabs";
import DevContent from "./tabs/DevContent";
import RequestsContent from "./tabs/requests/RequestsContent";
import RequestNotice from "./tabs/requests/RequestNotice";
import PasswordModal from "./PasswordModal";
import { fetchTabPermissions } from "../api/auth";
import "./AppLayout.css";

const ALL_TABS = [
  { id: "admin", icon: "👥", label: "계정 관리" },
  { id: "record", icon: "📋", label: "운행 기록" },
  { id: "settlement", icon: "💰", label: "업체별 정산" },
  { id: "ginseng", icon: "🌿", label: "인삼 매출" },
  { id: "guide-admin", icon: "📂", label: "가이드 정산관리" },
  { id: "guide-admin-stats", icon: "📊", label: "가이드 정산 통계" },
  { id: "sales-admin-stats", icon: "📈", label: "영업 정산 통계" },
  { id: "sales-admin", icon: "📊", label: "영업 정산관리" },
  { id: "guide-form", icon: "📝", label: "가이드 정산" },
  { id: "sales", icon: "💼", label: "영업 정산" },
  { id: "sales-holiday", icon: "🏖", label: "영업 휴무" },
  { id: "requests", icon: "📢", label: "공지 · 요청" },
  { id: "dev", icon: "⚙️", label: "개발" },
];

// 🔎 가이드 상세 통계는 📊 가이드 정산 통계로 합침 – 둘 중 하나라도 권한이 있으면 📊 를 봄
const OLD_TAB = { "guide-detail-stats": "guide-admin-stats" };
const normalizeTabs = (tabs) => [...new Set(tabs.map((t) => OLD_TAB[t] || t))];

// 처음 열리는 탭 = 권한 있는 탭 중 메뉴 맨 위
const firstTabOf = (tabs) => ALL_TABS.find((t) => tabs.includes(t.id))?.id || "";

// 새로고침해도 보던 메뉴 그대로 (권한이 없어진 메뉴면 맨 위 메뉴)
const ACTIVE_KEY = "activeTab";
const startTabOf = (tabs) => {
  let saved = "";
  try {
    saved = sessionStorage.getItem(ACTIVE_KEY) || "";
    saved = OLD_TAB[saved] || saved;
  } catch {}
  return tabs.includes(saved) ? saved : firstTabOf(tabs);
};

const ROLE_LABEL = {
  ROLE_ADMIN: "관리자",
  ROLE_SALES: "영업",
  ROLE_GUIDE: "가이드",
  ROLE_DEV: "개발자",
};

// ☰ 왼쪽 메뉴 접힘 (localStorage)
export const NAV_COLLAPSED_KEY = "navCollapsed";

export default function AppLayout() {
  const role = getRoleFromToken();
  const name =
    sessionStorage.getItem("name") || sessionStorage.getItem("username") || "";

  const [allowedTabIds, setAllowedTabIds] = useState([]);
  const [active, setActive] = useState("");
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  // ☰ PC 왼쪽 메뉴 접기 (아이콘만) – 이 기기에 기억 (휴대폰은 아래 메뉴라 상관없음)
  const [navCollapsed, setNavCollapsed] = useState(() => localStorage.getItem(NAV_COLLAPSED_KEY) === "1");
  const [navTip, setNavTip] = useState(null); // 접혔을 때 마우스 올린 메뉴 이름 { label, top }
  const toggleNav = () => {
    setNavTip(null);
    setNavCollapsed((v) => {
      const next = !v;
      try {
        localStorage.setItem(NAV_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        /* 저장 못 해도 화면은 바뀜 */
      }
      return next;
    });
  };
  const [pwOpen, setPwOpen] = useState(false); // 내 비밀번호 변경

  // 탭 권한은 대시보드를 열 때마다 서버에서 최신으로 받아옴
  // (개발 탭에서 권한을 바꾸면 새로고침만으로 반영)
  // 서버 응답이 없을 때만 마지막으로 받은 목록 → 기본값 순으로 사용
  const loadPermissions = useCallback(async () => {
    try {
      const res = await fetchTabPermissions(role);
      const tabs = normalizeTabs(res.data.allowedTabs || []);
      sessionStorage.setItem("allowedTabs", JSON.stringify(tabs));
      setAllowedTabIds(tabs);
      setActive(startTabOf(tabs));
    } catch {
      try {
        const stored = JSON.parse(sessionStorage.getItem("allowedTabs"));
        if (Array.isArray(stored) && stored.length > 0) {
          setAllowedTabIds(normalizeTabs(stored));
          setActive(startTabOf(normalizeTabs(stored)));
          return;
        }
      } catch {}
      const fallback = {
        ROLE_ADMIN: [
          "admin",
          "record",
          "settlement",
          "ginseng",
          "guide-admin",
          "guide-admin-stats",
          "sales-admin",
          "sales-admin-stats",
          "requests",
        ],
        ROLE_DEV: [
          "record",
          "settlement",
          "ginseng",
          "guide-admin",
          "guide-admin-stats",
          "sales-admin",
          "sales-admin-stats",
          "requests",
          "dev",
        ],
        ROLE_SALES: ["sales", "sales-holiday"],
        ROLE_GUIDE: ["guide-form"],
      };
      const tabs = fallback[role] || [];
      setAllowedTabIds(tabs);
      setActive(startTabOf(tabs));
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    if (!role || isTokenExpired()) {
      expireSession();
      return;
    }
    loadPermissions();
  }, [loadPermissions, role]);

  useEffect(() => {
    const timer = setInterval(
      () => {
        if (isTokenExpired()) {
          expireSession("로그인이 만료되었습니다.");
        }
      },
      5 * 60 * 1000,
    );
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!active) return;
    try {
      sessionStorage.setItem(ACTIVE_KEY, active);
    } catch {}
  }, [active]);

  const visibleTabs = ALL_TABS.filter((t) => allowedTabIds.includes(t.id));
  const currentItem = ALL_TABS.find((n) => n.id === active);
  const roleLabel = ROLE_LABEL[role] || role?.replace("ROLE_", "") || "";
  const bottomTabs = visibleTabs.slice(0, 4);
  const extraTabs = visibleTabs.slice(4);

  const handleTabClick = (id) => {
    setActive(id);
    setMenuOpen(false);
  };

  const renderContent = () => {
    if (!allowedTabIds.includes(active)) return null;
    switch (active) {
      case "admin":
        return <AdminContent />;
      case "record":
        return <RecordContent />;
      case "settlement":
        return <SettlementContent />;
      case "ginseng":
        return <GinsengContent />;
      case "guide-admin":
        return <GuideAdminContent />;
      case "guide-admin-stats":
        return <GuideStatsHub />;
      case "sales-admin":
        return <SalesAdminContent />;
      case "sales-admin-stats":
        return <SalesAdminStatsTab />;
      case "guide-form":
        // 📊 내 통계는 📝 가이드 정산 안에 항상 붙어 있는 하위 탭
        return <GuideFormTabs />;
      case "sales":
        return <SalesContent />;
      case "sales-holiday":
        return <SalesHolidayTab />;
      case "requests":
        return <RequestsContent />;
      case "dev":
        return <DevContent />;
      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div
        style={{
          height: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f4f5f7",
        }}
      >
        <div style={{ fontSize: "14px", color: "#888" }}>로딩 중...</div>
      </div>
    );
  }

  return (
    <div className="al-root">
      {/* 헤더 */}
      <header className="al-header">
        <div className="al-header-left">
          <button
            type="button"
            className="al-nav-toggle"
            onClick={toggleNav}
            title={navCollapsed ? "메뉴 펼치기" : "메뉴 접기"}
            aria-label={navCollapsed ? "메뉴 펼치기" : "메뉴 접기"}
            aria-expanded={!navCollapsed}
          >
            ☰
          </button>
          {/* 로고 누르면 새로고침 (로그인 · 보던 탭은 그대로) */}
          <button type="button" className="al-logo-btn" onClick={() => window.location.reload()} title="새로고침" aria-label="새로고침">
            <img className="al-logo-img" src={`${process.env.PUBLIC_URL}/logo-full.png`} alt="Seoul City Tour" />
          </button>
        </div>
        <div className="al-header-right">
          {/* 받은 📢 공지 · ✉️ 요청 (팝업 + 공지함 · 남은 요청 버튼) */}
          <RequestNotice />
          <span className="al-role-badge">{roleLabel}</span>
          <span className="al-username">{name}</span>
          <button
            className="al-logout al-pw-btn"
            onClick={() => setPwOpen(true)}
            title="내 비밀번호 변경"
          >
            🔑<span className="al-pw-label"> 비밀번호</span>
          </button>
          <button className="al-logout" onClick={clearSession}>
            로그아웃
          </button>
        </div>
      </header>
      {pwOpen && (
        <PasswordModal
          onClose={() => setPwOpen(false)}
          onDone={() => {
            setPwOpen(false);
            alert("비밀번호가 변경되었습니다. 다음 로그인부터 새 비밀번호를 쓰세요.");
          }}
        />
      )}

      <div className="al-body">
        {/* 데스크탑 사이드바 */}
        <nav className={`al-sidebar${navCollapsed ? " is-collapsed" : ""}`} onScroll={() => setNavTip(null)}>
          <div className="al-nav-section">메뉴</div>
          {visibleTabs.map((item) => (
            <button
              key={item.id}
              className={`al-nav-item ${active === item.id ? "active" : ""}`}
              onClick={() => setActive(item.id)}
              aria-label={navCollapsed ? item.label : undefined}
              onMouseEnter={(e) => {
                if (!navCollapsed) return;
                const r = e.currentTarget.getBoundingClientRect();
                setNavTip({ label: item.label, top: r.top + r.height / 2 });
              }}
              onMouseLeave={() => setNavTip(null)}
            >
              <span className="al-nav-icon">{item.icon}</span>
              <span className="al-nav-label">{item.label}</span>
            </button>
          ))}
        </nav>
        {navCollapsed && navTip && (
          <div className="al-nav-tip" style={{ top: navTip.top }} role="tooltip">
            {navTip.label}
          </div>
        )}

        {/* 메인 */}
        <main className="al-main">
          <div className="al-page-title">
            <span className="al-page-icon">{currentItem?.icon}</span>
            <span>{currentItem?.label}</span>
          </div>
          <div className="al-content">{renderContent()}</div>
        </main>
      </div>

      {/* 모바일 바텀 네비 */}
      <nav className="al-bottom-nav">
        <div className="al-bottom-nav-inner">
          {bottomTabs.map((item) => (
            <button
              key={item.id}
              className={`al-bottom-item ${active === item.id ? "active" : ""}`}
              onClick={() => handleTabClick(item.id)}
            >
              <span className="al-bottom-icon">{item.icon}</span>
              <span className="al-bottom-label">{item.label}</span>
            </button>
          ))}
          {extraTabs.length > 0 && (
            <button
              className={`al-bottom-item ${menuOpen ? "active" : ""}`}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <span className="al-bottom-icon">☰</span>
              <span className="al-bottom-label">더보기</span>
            </button>
          )}
        </div>
        {menuOpen && (
          <div
            style={{
              background: "#fff",
              borderTop: "1px solid #e8eaed",
              padding: "8px 0",
            }}
          >
            {extraTabs.map((item) => (
              <button
                key={item.id}
                onClick={() => handleTabClick(item.id)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  width: "100%",
                  padding: "12px 20px",
                  border: "none",
                  background: active === item.id ? "#e8f0fe" : "transparent",
                  color: active === item.id ? "#1557b0" : "#555",
                  fontSize: "14px",
                  fontWeight: active === item.id ? 600 : 400,
                  cursor: "pointer",
                }}
              >
                <span style={{ fontSize: "18px" }}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        )}
      </nav>
    </div>
  );
}
