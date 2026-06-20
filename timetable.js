/**
 * 셔틀버스 노선 및 시간표 데이터 정의
 */

const SHUTTLE_ROUTES = {
  "to-school": {
    id: "to-school",
    name: "등교 노선",
    description: "지하철역에서 출발하여 캠퍼스 주요 정류장으로 운행합니다.",
    stations: [
      { id: "subway", name: "지하철역", offset: 0 },
      { id: "main-gate", name: "정문", offset: 2 },
      { id: "main-building", name: "본관", offset: 5 },
      { id: "dormitory", name: "기숙사", offset: 8 }
    ],
    // 지하철역(출발지) 기준 출발 시각 생성 함수
    getStartTimes: () => {
      const times = [];
      // 08:30 ~ 18:00 (10분 간격)
      for (let hour = 8; hour <= 18; hour++) {
        const startMin = (hour === 8) ? 30 : 0;
        const endMin = (hour === 18) ? 0 : 59;
        for (let min = startMin; min <= endMin; min += 10) {
          times.push(`${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
        }
      }
      // 18:00 ~ 21:00 (20분 간격) -> 18:00은 이미 추가됨
      for (let hour = 18; hour <= 21; hour++) {
        const startMin = (hour === 18) ? 20 : 0;
        const endMin = (hour === 21) ? 0 : 59;
        for (let min = startMin; min <= endMin; min += 20) {
          times.push(`${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
        }
      }
      return times;
    }
  },
  "from-school": {
    id: "from-school",
    name: "하교 노선",
    description: "기숙사에서 출발하여 지하철역 방향으로 운행합니다.",
    stations: [
      { id: "dormitory", name: "기숙사", offset: 0 },
      { id: "main-building", name: "본관", offset: 3 },
      { id: "main-gate", name: "정문", offset: 6 },
      { id: "subway", name: "지하철역", offset: 9 }
    ],
    getStartTimes: () => {
      const times = [];
      // 08:30 ~ 18:00 (10분 간격)
      for (let hour = 8; hour <= 18; hour++) {
        const startMin = (hour === 8) ? 30 : 0;
        const endMin = (hour === 18) ? 0 : 59;
        for (let min = startMin; min <= endMin; min += 10) {
          times.push(`${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
        }
      }
      // 18:00 ~ 22:00 (15분 간격) -> 18:00은 이미 추가됨
      for (let hour = 18; hour <= 22; hour++) {
        const startMin = (hour === 18) ? 15 : 0;
        const endMin = (hour === 22) ? 0 : 59;
        for (let min = startMin; min <= endMin; min += 15) {
          times.push(`${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
        }
      }
      return times;
    }
  },
  "circulation": {
    id: "circulation",
    name: "순환 노선",
    description: "캠퍼스 내부를 순환하여 이동하는 노선입니다.",
    stations: [
      { id: "main-gate", name: "정문", offset: 0 },
      { id: "library", name: "도서관", offset: 3 },
      { id: "engineering", name: "공학관", offset: 6 },
      { id: "it-building", name: "IT관", offset: 9 }
    ],
    getStartTimes: () => {
      const times = [];
      // 09:00 ~ 17:00 (15분 간격)
      for (let hour = 9; hour <= 17; hour++) {
        const endMin = (hour === 17) ? 0 : 59;
        for (let min = 0; min <= endMin; min += 15) {
          times.push(`${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
        }
      }
      return times;
    }
  }
};

/**
 * 특정 노선, 정류장의 전체 도착 시간표 목록을 계산하여 반환
 * @param {string} routeId - 노선 ID
 * @param {string} stationId - 정류장 ID
 * @returns {Array<string>} HH:MM 포맷의 정류장 도착 시각 배열
 */
function getStationTimetable(routeId, stationId) {
  const route = SHUTTLE_ROUTES[routeId];
  if (!route) return [];
  
  const station = route.stations.find(s => s.id === stationId);
  if (!station) return [];
  
  const startTimes = route.getStartTimes();
  return startTimes.map(startTime => {
    const [h, m] = startTime.split(':').map(Number);
    let totalMinutes = h * 60 + m + station.offset;
    
    // 24시간이 넘어가는 경우 처리
    totalMinutes = totalMinutes % (24 * 60);
    
    const newH = Math.floor(totalMinutes / 60);
    const newM = totalMinutes % 60;
    return `${String(newH).padStart(2, '0')}:${String(newM).padStart(2, '0')}`;
  });
}

/**
 * 특정 시간(HH:MM) 기준으로 남은 시간(분)을 계산하여 반환
 * @param {string} currentTimeStr - 현재 시각 (HH:MM:SS 또는 HH:MM)
 * @param {string} targetTimeStr - 목표 도착 시각 (HH:MM)
 * @returns {number} 남은 시간(분). 과거 시간이면 음수
 */
function calculateMinutesDifference(currentTimeStr, targetTimeStr) {
  const [currH, currM] = currentTimeStr.split(':').map(Number);
  const [tarH, tarM] = targetTimeStr.split(':').map(Number);
  
  const currTotal = currH * 60 + currM;
  const tarTotal = tarH * 60 + tarM;
  
  let diff = tarTotal - currTotal;
  
  // 하루(24시간) 루프 내의 차이 보정 (예: 23:50에서 00:10을 기다릴 때)
  if (diff < -12 * 60) {
    diff += 24 * 60;
  } else if (diff > 12 * 60) {
    // 너무 먼 미래(12시간 이상)라면 이전 날의 남은 시간으로 오인하지 않도록 방지
  }
  
  return diff;
}

/**
 * 현재 시간 기준으로 다음 도착할 2개의 차량 정보 획득
 * @param {string} routeId - 노선 ID
 * @param {string} stationId - 정류장 ID
 * @param {string} currentTimeStr - 현재 시각 (HH:MM)
 * @returns {Object} { nextBus: { time: string, remaining: number } | null, nextNextBus: { time: string, remaining: number } | null }
 */
function getNextBuses(routeId, stationId, currentTimeStr) {
  const timetable = getStationTimetable(routeId, stationId);
  const futureBuses = [];
  
  timetable.forEach(busTime => {
    const diff = calculateMinutesDifference(currentTimeStr, busTime);
    // 현재 시각보다 같거나 미래인 경우만 필터링 (0분 이상 남음)
    if (diff >= 0) {
      futureBuses.push({
        time: busTime,
        remaining: diff
      });
    }
  });
  
  // 남은 시간 기준으로 정렬
  futureBuses.sort((a, b) => a.remaining - b.remaining);
  
  return {
    nextBus: futureBuses[0] || null,
    nextNextBus: futureBuses[1] || null
  };
}
