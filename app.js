// 애플리케이션 상태 전역 객체
const state = {
  currentRouteId: "to-school",
  favorites: [], // format: ["routeId:stationId", ...]
  simTimeActive: false,
  simTimeValue: "08:30",
  refreshCountdown: 30
};

// DOM 요소 참조
const DOM = {
  currentTime: document.getElementById("current-time"),
  refreshProgress: document.getElementById("refresh-progress"),
  refreshText: document.getElementById("refresh-text"),
  simEnable: document.getElementById("sim-enable"),
  simControlArea: document.getElementById("sim-control-area"),
  simTimeInput: document.getElementById("sim-time-input"),
  favoritesContainer: document.getElementById("favorites-container"),
  routeTabs: document.querySelectorAll(".route-tab"),
  selectedRouteName: document.getElementById("selected-route-name"),
  selectedRouteDesc: document.getElementById("selected-route-desc"),
  stationsContainer: document.getElementById("stations-container")
};

// ----------------------------------------------------
// 1. 초기 로드 및 이벤트 바인딩
// ----------------------------------------------------
function init() {
  loadFavorites();
  setupEventListeners();
  startClock();
  updateDashboard();
}

// LocalStorage에서 즐겨찾기 목록 로드
function loadFavorites() {
  const stored = localStorage.getItem("shuttle_favorites");
  if (stored) {
    try {
      state.favorites = JSON.parse(stored);
    } catch (e) {
      state.favorites = [];
    }
  }
}

// 즐겨찾기 목록 저장
function saveFavorites() {
  localStorage.setItem("shuttle_favorites", JSON.stringify(state.favorites));
}

// 이벤트 핸들러 설정
function setupEventListeners() {
  // 노선 선택 탭 전환
  DOM.routeTabs.forEach(tab => {
    tab.addEventListener("click", (e) => {
      const targetTab = e.currentTarget;
      DOM.routeTabs.forEach(t => t.classList.remove("active"));
      targetTab.classList.add("active");
      
      state.currentRouteId = targetTab.dataset.route;
      
      // 메인 내용 갱신
      const routeInfo = SHUTTLE_ROUTES[state.currentRouteId];
      DOM.selectedRouteName.textContent = routeInfo.name;
      DOM.selectedRouteDesc.textContent = routeInfo.description;
      
      renderStations();
    });
  });

  // 가상 시간 모드 활성화 토글
  DOM.simEnable.addEventListener("change", (e) => {
    state.simTimeActive = e.target.checked;
    if (state.simTimeActive) {
      DOM.simControlArea.classList.remove("disabled");
      state.simTimeValue = DOM.simTimeInput.value;
    } else {
      DOM.simControlArea.classList.add("disabled");
    }
    resetRefreshTimer();
    updateDashboard();
  });

  // 가상 시각 값 변경 시 즉각 반영
  DOM.simTimeInput.addEventListener("input", (e) => {
    if (state.simTimeActive) {
      state.simTimeValue = e.target.value;
      updateDashboard();
    }
  });
}

// ----------------------------------------------------
// 2. 시간 파악 및 타이머 루프
// ----------------------------------------------------

// 현재 사용중인 기준 시각 반환 (가상 모드 여부에 따름)
// 시간 문자열 포맷: HH:MM:SS
function getCurrentTimeFormatted() {
  if (state.simTimeActive) {
    // 가상 모드 시각에 가상의 초(00초) 붙임
    return `${state.simTimeValue}:00`;
  } else {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, "0");
    const m = String(now.getMinutes()).padStart(2, "0");
    const s = String(now.getSeconds()).padStart(2, "0");
    return `${h}:${m}:${s}`;
  }
}

// 실시간 시계 루프 시작 (1초 주기)
function startClock() {
  // 1초 주기로 시간 업데이트 및 30초 카운트다운 연산
  setInterval(() => {
    const timeStr = getCurrentTimeFormatted();
    DOM.currentTime.textContent = timeStr;
    
    // 가상 시각 모드가 비활성화 상태이면 1초마다 자동 카운트다운을 소모
    // 가상 시간 모드에서도 카운트다운은 흘러가되 데이터 갱신 용도로만 씀
    state.refreshCountdown--;
    
    if (state.refreshCountdown < 0) {
      state.refreshCountdown = 30;
      // 30초가 차면 대시보드 데이터 갱신 및 플래시 연출
      updateDashboard();
      triggerFlashEffect();
    }
    
    // 카운트다운 프로그레스바 갱신
    const progressPercent = ((30 - state.refreshCountdown) / 30) * 100;
    DOM.refreshProgress.style.width = `${progressPercent}%`;
    DOM.refreshText.textContent = `${state.refreshCountdown}초 후 갱신`;
  }, 1000);
}

// 갱신 시 화면이 리프레시되는 시각적 피드백
function triggerFlashEffect() {
  const cards = document.querySelectorAll(".station-card, .favorite-card");
  cards.forEach(card => {
    card.classList.add("flash-refresh");
    setTimeout(() => {
      card.classList.remove("flash-refresh");
    }, 500);
  });
}

function resetRefreshTimer() {
  state.refreshCountdown = 30;
  DOM.refreshProgress.style.width = "0%";
  DOM.refreshText.textContent = "30초 후 갱신";
}

// ----------------------------------------------------
// 3. UI 렌더링 및 도착 정보 계산 연동
// ----------------------------------------------------
function updateDashboard() {
  renderStations();
  renderFavorites();
}

// 정류장 목록 렌더링
function renderStations() {
  const route = SHUTTLE_ROUTES[state.currentRouteId];
  if (!route) return;

  DOM.stationsContainer.innerHTML = "";
  const baseTimeStr = getCurrentTimeFormatted().substring(0, 5); // HH:MM 포맷

  route.stations.forEach(station => {
    // 셔틀 도착 정보 계산
    const arrivalInfo = getNextBuses(route.id, station.id, baseTimeStr);
    const isFavorite = state.favorites.includes(`${route.id}:${station.id}`);
    
    const card = document.createElement("div");
    card.className = "station-card";
    card.setAttribute("data-station-id", station.id);
    
    // 남은 시간 텍스트 템플릿 생성
    let remainingHTML = "";
    let nextNextHTML = "";
    
    if (arrivalInfo.nextBus) {
      const remainingMin = arrivalInfo.nextBus.remaining;
      const arrivalTime = arrivalInfo.nextBus.time;
      
      if (remainingMin === 0) {
        remainingHTML = `
          <div class="next-bus-wrap">
            <span class="remaining-time soon">곧 도착</span>
          </div>
          <span class="arrival-time">${arrivalTime} 도착 예정</span>
        `;
      } else {
        remainingHTML = `
          <div class="next-bus-wrap">
            <span class="remaining-time">${remainingMin}</span>
            <span class="remaining-unit">분 뒤</span>
          </div>
          <span class="arrival-time">${arrivalTime} 도착 예정</span>
        `;
      }
      
      // 다다음 버스
      if (arrivalInfo.nextNextBus) {
        nextNextHTML = `다음 차량 <span>${arrivalInfo.nextNextBus.time} (${arrivalInfo.nextNextBus.remaining}분 뒤)</span>`;
      } else {
        nextNextHTML = "다음 운행 차량 없음";
      }
    } else {
      // 운행 스케줄에 다음 차량이 없는 경우
      remainingHTML = `
        <div class="next-bus-wrap">
          <span class="remaining-time ended">운행 종료</span>
        </div>
      `;
      nextNextHTML = "오늘 운행이 종료되었습니다.";
    }

    card.innerHTML = `
      <div class="station-info">
        <button class="fav-btn ${isFavorite ? 'active' : ''}" onclick="toggleFavorite('${route.id}', '${station.id}', event)">
          ★
        </button>
        <div class="station-name-wrapper">
          <span class="station-name">${station.name}</span>
          <span class="route-badge">${station.offset > 0 ? '출발 후 +' + station.offset + '분 소요' : '기점'}</span>
        </div>
      </div>
      <div class="arrival-info">
        ${remainingHTML}
        <div class="next-next-bus">${nextNextHTML}</div>
      </div>
    `;
    
    DOM.stationsContainer.appendChild(card);
  });
}

// 즐겨찾기 섹션 렌더링
function renderFavorites() {
  DOM.favoritesContainer.innerHTML = "";
  const baseTimeStr = getCurrentTimeFormatted().substring(0, 5); // HH:MM

  if (state.favorites.length === 0) {
    DOM.favoritesContainer.innerHTML = `
      <div class="empty-favorites">
        <p>자주 이용하는 정류장 옆의 별표(★)를 누르면 여기에 등록됩니다.</p>
      </div>
    `;
    return;
  }

  state.favorites.forEach(favKey => {
    const [routeId, stationId] = favKey.split(":");
    const route = SHUTTLE_ROUTES[routeId];
    if (!route) return;
    
    const station = route.stations.find(s => s.id === stationId);
    if (!station) return;
    
    const arrivalInfo = getNextBuses(routeId, stationId, baseTimeStr);
    
    const card = document.createElement("div");
    card.className = "favorite-card";
    
    let remainingHTML = "";
    let nextNextHTML = "";
    
    if (arrivalInfo.nextBus) {
      const remainingMin = arrivalInfo.nextBus.remaining;
      if (remainingMin === 0) {
        remainingHTML = `
          <span class="remaining-time soon">곧 도착</span>
          <span class="arrival-time">${arrivalInfo.nextBus.time}</span>
        `;
      } else {
        remainingHTML = `
          <div>
            <span class="remaining-time">${remainingMin}</span>
            <span class="remaining-unit">분 뒤</span>
          </div>
          <span class="arrival-time">${arrivalInfo.nextBus.time}</span>
        `;
      }
      
      if (arrivalInfo.nextNextBus) {
        nextNextHTML = `다음 차량 ${arrivalInfo.nextNextBus.time}`;
      } else {
        nextNextHTML = "다음 차량 없음";
      }
    } else {
      remainingHTML = `
        <span class="remaining-time ended">운행 종료</span>
      `;
      nextNextHTML = "운행 종료";
    }

    card.innerHTML = `
      <div class="fav-card-header">
        <div class="fav-card-title">
          <span class="fav-card-name">${station.name}</span>
          <span class="fav-card-route">${route.name}</span>
        </div>
        <button class="fav-btn active" onclick="toggleFavorite('${routeId}', '${stationId}', event)">
          ★
        </button>
      </div>
      <div class="fav-card-body">
        ${remainingHTML}
      </div>
      <div class="fav-card-next-next">
        ${nextNextHTML}
      </div>
    `;
    
    DOM.favoritesContainer.appendChild(card);
  });
}

// ----------------------------------------------------
// 4. 즐겨찾기 토글 동작 (글로벌 스코프 함수 선언)
// ----------------------------------------------------
window.toggleFavorite = function(routeId, stationId, event) {
  event.stopPropagation(); // 카드 자체 클릭 등의 사이드이펙트 방지
  const key = `${routeId}:${stationId}`;
  const idx = state.favorites.indexOf(key);
  
  if (idx > -1) {
    // 이미 있다면 해제
    state.favorites.splice(idx, 1);
  } else {
    // 없다면 등록
    state.favorites.push(key);
  }
  
  saveFavorites();
  updateDashboard();
};

// 앱 초기화 구동
document.addEventListener("DOMContentLoaded", init);
