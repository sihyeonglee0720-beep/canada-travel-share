function openMasterPanel(type) {
    ensureDetailModal();
  
    const modal = document.getElementById("detailModal");
    const title = document.getElementById("detailModalTitle");
    const body = document.getElementById("detailModalBody");
  
    const panels = {
      schedule: ["📅 전체 일정", buildSchedulePanel()],
      flights: ["✈️ 항공", buildObjectPanel(getDataStore("flights"), "flight")],
      hotels: ["🏨 숙박", buildObjectPanel(getDataStore("hotels"), "hotel")],
      tours: ["🚌 투어", buildObjectPanel(getDataStore("tours"), "tour")],
      reservations: ["🎫 예약", buildObjectPanel(getDataStore("reservations"), "reservation")],
      settings: ["⚙️ 설정", buildSettingsPanel()]
    };
  
    title.textContent = panels[type][0];
    body.innerHTML = panels[type][1];
    modal.classList.add("show");
  }
  
  function buildSchedulePanel() {
    const grouped = itinerary.reduce((acc, item, index) => {
      if (!acc[item.date]) acc[item.date] = [];
      acc[item.date].push({ ...item, index });
      return acc;
    }, {});
  
    return Object.entries(grouped).map(([date, items]) => {
      const weekday = items[0].weekday;
  
      return `
        <div class="panel-day-group">
          <div class="panel-day-title">${formatDate(date)} (${weekday})</div>
          ${items.map(item => `
            <button class="master-list-item" onclick="jumpToItinerary(${item.index})">
              ${hasDisplayValue(item.time) ? `<div class="master-list-date">${item.time}</div>` : ""}
              <div class="master-list-title">${item.icon || "📍"} ${item.name}</div>
              <div class="master-list-sub">${item.dayTitle}</div>
            </button>
          `).join("")}
        </div>
      `;
    }).join("");
  }
  
  function getHotelCheckInTime(item) {
    if (!hasDisplayValue(item.checkIn)) return null;

    const time = Date.parse(item.checkIn);
    return Number.isNaN(time) ? null : time;
  }

  function sortObjectPanelEntries(entries, kind) {
    if (kind !== "hotel") return entries;

    return [...entries].sort((a, b) => {
      const aTime = getHotelCheckInTime(a[1]);
      const bTime = getHotelCheckInTime(b[1]);

      if (aTime == null && bTime == null) return 0;
      if (aTime == null) return 1;
      if (bTime == null) return -1;

      return aTime - bTime;
    });
  }

  function buildObjectPanel(data, kind) {
    const entries = sortObjectPanelEntries(Object.entries(data), kind);
  
    if (entries.length === 0) {
      return `<div class="empty-panel">표시할 정보가 없습니다.</div>`;
    }
  
    return entries.map(([key, item]) => {
      const title = item.title || item.name || "정보";
  
      let badge = "";
      let main = "";
      let sub = "";
  
      if (kind === "flight") {
        badge = "✈️ 항공";
        main = item.route || "";
        sub = [item.departure, item.arrival].filter(hasDisplayValue).join(" → ");
      }

      if (kind === "hotel") {
        badge = "🏨 숙박";
        main = [item.checkIn, item.checkOut].filter(hasDisplayValue).join(" → ");
        sub = item.address || "";
      }

      if (kind === "tour") {
        badge = "🚌 투어";
        main = item.period || "";
        sub = [item.company, shareSafeField("reservationCode", item.reservationCode)]
          .filter(hasDisplayValue)
          .join(" · ");
      }

      if (kind === "reservation") {
        badge = "🎫 예약";
        main = [item.date, item.time].filter(hasDisplayValue).join(" ");
        sub = item.platform || item.address || "";
      }

      return `
        <button class="master-list-item rich-master-item" onclick='openMasterDetail("${kind}", "${key}")'>
          <div class="master-badge">${badge}</div>
          <div class="master-list-title">${title}</div>
          ${hasDisplayValue(main) ? `<div class="master-list-main">${main}</div>` : ""}
          ${hasDisplayValue(sub) ? `<div class="master-list-sub">${sub}</div>` : ""}
        </button>
      `;
    }).join("");
  }
  
  function openMasterDetail(kind, key) {
    const stores = {
      flight: getDataStore("flights"),
      hotel: getDataStore("hotels"),
      tour: getDataStore("tours"),
      reservation: getDataStore("reservations")
    };
  
    const item = stores[kind]?.[key];
    if (!item) return;
  
    openDetailModal(kind, item);
  
    const body = document.getElementById("detailModalBody");
    const relatedIndex = findRelatedItineraryIndex(kind, key);
  
    if (relatedIndex !== -1) {
      body.insertAdjacentHTML("afterbegin", `
        <button class="jump-related-btn" onclick="jumpToItinerary(${relatedIndex})">
          🗺️ 이 일정으로 이동
        </button>
      `);
    }
  }
  
  function jumpToItinerary(index) {
    currentIndex = index;
    closeDetailModal();
    render(true);
  }
  
  function buildSettingsPanel() {
    const isDark = document.body.classList.contains("dark");
  
    return `
      <div class="settings-panel">
        <div class="detail-row">
          <div class="detail-label">화면 모드</div>
          <div class="detail-value">
            <span>${isDark ? "다크모드 사용 중" : "라이트모드 사용 중"}</span>
            <button class="settings-action-btn" onclick="toggleDarkFromPanel()">변경</button>
          </div>
        </div>
        ${buildShareModeSettingsRow()}
      </div>
    `;
  }
  
  function toggleDarkFromPanel() {
    document.body.classList.toggle("dark");
  
    const isDark = document.body.classList.contains("dark");
    localStorage.setItem("travel-theme", isDark ? "dark" : "light");
  
    const themeButton = document.getElementById("themeToggle");
    if (themeButton) {
      themeButton.textContent = isDark ? "☀️" : "🌙";
    }
  
    openMasterPanel("settings");
  }

  function findRelatedItineraryIndex(kind, key) {
    const fieldMap = {
      flight: "flightId",
      hotel: "hotelId",
      tour: "tourId",
      reservation: "reservationId"
    };
  
    const field = fieldMap[kind];
    if (!field) return -1;
  
    return itinerary.findIndex(item => item[field] === key);
  }