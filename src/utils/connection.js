// 🔌 서버 연결 상태 (화면 위 띠 ConnectionBanner 가 보여 줌)
//   서버를 부르다 대답이 없거나(끊김) 502 · 503 · 504 면 → 끊김으로 보고 3초마다 /public/health 확인
//   다시 연결되면: 서버가 켜진 시각(startedAt)이 바뀌었으면 "업데이트 끝남" (새로고침 버튼), 아니면 "다시 연결됨"
//   자동 새로고침은 안 함 (쓰던 내용이 날아가지 않게)
//
// 상태 status
//   ok       정상 (띠 없음)
//   offline  📶 내 인터넷이 끊김 (브라우저가 오프라인이라고 함)
//   down     🔧 서버가 대답 없음 (업데이트 중이거나 잠시 끊김)
//   long     down 이 30초 넘게 계속
//   back     ✅ 다시 연결됨 (3초 뒤 사라짐)
//   updated  ✅ 서버 업데이트가 끝남 – 새로고침 버튼 (누를 때까지 그대로)

export const RETRY_MS = 3000;
export const LONG_MS = 30000;
export const BACK_HIDE_MS = 3000;
const BAD_GATEWAY = [502, 503, 504];

let state = { status: "ok" };
let listeners = new Set();
let baseUrl = "";
let startedAt = null; // 서버가 켜진 시각 (처음 확인한 값)
let downSince = 0;
let timer = null;
let hideTimer = null;

const set = (status) => {
  if (state.status === status) return;
  state = { status };
  listeners.forEach((l) => l());
};
export const getConnection = () => state;
export const subscribeConnection = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const isOffline = () => typeof navigator !== "undefined" && navigator.onLine === false;

// 서버에 "살아 있니?" – 대답이 오면 { startedAt } (예전 서버라 주소가 없어도 대답은 오므로 살아 있음)
async function ping() {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const t = setTimeout(() => ctrl && ctrl.abort(), 5000);
  try {
    const r = await fetch(`${baseUrl}/public/health`, { cache: "no-store", signal: ctrl?.signal });
    if (BAD_GATEWAY.includes(r.status)) return null;
    let body = {};
    try {
      body = await r.json();
    } catch {
      body = {};
    }
    return { startedAt: body.startedAt || null };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

function stopTimer() {
  if (timer) clearTimeout(timer);
  timer = null;
}

async function check() {
  stopTimer();
  if (isOffline()) {
    set("offline");
    timer = setTimeout(check, RETRY_MS);
    return;
  }
  const res = await ping();
  if (!res) {
    set(Date.now() - downSince > LONG_MS ? "long" : "down");
    timer = setTimeout(check, RETRY_MS);
    return;
  }
  reconnected(res.startedAt);
}

function reconnected(newStartedAt) {
  downSince = 0;
  const updated = !!(startedAt && newStartedAt && newStartedAt !== startedAt);
  if (newStartedAt && !updated) startedAt = newStartedAt;
  if (updated) return set("updated"); // 새로고침 버튼 누를 때까지 그대로
  set("back");
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(() => state.status === "back" && set("ok"), BACK_HIDE_MS);
}

// 서버 호출이 끊김으로 실패했을 때
export function reportDown() {
  if (state.status === "updated") return;
  if (!downSince) downSince = Date.now();
  if (!timer) {
    set(isOffline() ? "offline" : "down");
    timer = setTimeout(check, RETRY_MS);
  }
}

// axios 에 붙이기: 끊김이면 띠를 띄우고, 오류는 그대로 넘김 (각 화면의 오류 처리는 그대로)
export function isConnectionError(err) {
  if (!err || err.code === "ERR_CANCELED" || err.name === "CanceledError") return false;
  if (!err.response) return !!err.request || err.code === "ERR_NETWORK" || err.message === "Network Error";
  return BAD_GATEWAY.includes(err.response.status);
}
export function watchAxios(instance) {
  instance.interceptors.response.use(
    (res) => res,
    (err) => {
      if (isConnectionError(err)) {
        reportDown();
        // 화면에 나오는 오류 글도 알아보기 쉽게 (서버 오류 글이 없을 때만 쓰임)
        err.connectionLost = true;
      }
      return Promise.reject(err);
    },
  );
}

// 앱 시작할 때: 서버 켜진 시각을 기억 · 인터넷 끊김/연결 알림 받기
export function startConnectionWatch(url) {
  baseUrl = url || "";
  if (typeof window === "undefined") return;
  window.addEventListener("offline", () => reportDown());
  window.addEventListener("online", () => {
    if (state.status !== "ok" && state.status !== "updated") check();
  });
  ping().then((res) => {
    if (res && res.startedAt && !startedAt) startedAt = res.startedAt;
  });
}

export function reloadPage() {
  window.location.reload();
}

// 테스트용
export function _resetConnection(url = "") {
  stopTimer();
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = null;
  state = { status: "ok" };
  listeners = new Set();
  baseUrl = url;
  startedAt = null;
  downSince = 0;
}
export function _setStartedAt(v) {
  startedAt = v;
}
