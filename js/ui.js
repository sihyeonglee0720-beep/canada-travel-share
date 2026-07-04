let showAllTimeline = false;
let travelStatsToggleBound = false;

const SHARE_SENSITIVE_FIELDS = new Set([
  "reservationCode",
  "bookingId",
  "confirmationNumber",
  "tourvisCode",
  "phone",
  "email",
  "kakao",
  "emergency",
  "hostPhone",
  "contact",
  "ticketNumber",
  "passengerName"
]);

function isForceShareMode() {
  return window.FORCE_SHARE_MODE === true;
}

function isShareModeEnabled() {
  if (isForceShareMode()) return true;
  return localStorage.getItem("shareMode") === "true";
}

function isShareSensitiveField(field) {
  return SHARE_SENSITIVE_FIELDS.has(field);
}

function shareSafeField(field, value) {
  if (isShareModeEnabled() && isShareSensitiveField(field)) return null;
  return value;
}

function updateShareModeUI() {
  const enabled = isShareModeEnabled();
  const forced = isForceShareMode();

  document.body.classList.toggle("share-mode", enabled);
  document.body.classList.toggle("share-mode-locked", forced);

  const badge = document.getElementById("shareModeBadge");
  if (badge) badge.hidden = !enabled;

  const toggleButton = document.getElementById("shareModeToggle");
  if (toggleButton) {
    toggleButton.hidden = forced;
    toggleButton.disabled = forced;
    toggleButton.setAttribute("aria-pressed", enabled ? "true" : "false");
    toggleButton.textContent = "🔗";
    toggleButton.title = forced
      ? "공유 페이지에서는 공유 모드가 고정됩니다"
      : (enabled ? "공유 모드 끄기" : "공유 모드 켜기");
  }
}

function toggleShareMode(options = {}) {
  if (isForceShareMode()) return;

  const reopenSettings = options.reopenSettings === true;
  const next = typeof options.enabled === "boolean" ? options.enabled : !isShareModeEnabled();

  localStorage.setItem("shareMode", next ? "true" : "false");
  updateShareModeUI();
  render(false);

  if (reopenSettings) {
    openMasterPanel("settings");
  } else {
    closeDetailModal();
  }
}

function toggleShareFromPanel() {
  toggleShareMode({ reopenSettings: true });
}

function hasDisplayValue(value) {
  if (value == null) return false;
  const text = String(value).trim();
  if (!text) return false;
  if (text === "-" || text === "메모 없음") return false;
  return true;
}

function formatDate(dateString) {
  const d = new Date(dateString);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function moveLabel(type) {
  if (type === "flight") return "✈️ 항공 이동";
  if (type === "bus") return "🚌 버스 이동";
  if (type === "car") return "🚗 차량 이동";
  if (type === "walk") return "🚶 도보 이동";
  if (type === "train") return "🚆 대중교통 이동";
  if (type === "boat") return "⛴️ 수상 이동";
  return "📍 장소 이동";
}

function getStopProgress() {
  const current = currentIndex + 1;
  const total = itinerary.length;
  const percent = Math.round((current / total) * 100);
  return { current, total, percent };
}

function calculateTravelStats() {
  const regions = getTripRegions();

  return {
    days: new Set(itinerary.map(item => item.date)).size,
    places: itinerary.length,
    flights: Object.keys(flights).length,
    hotels: Object.keys(hotels).length,
    tours: Object.keys(tours).length,
    reservations: Object.keys(reservations).length,
    regions: regions.length
  };
}

const TRIP_REGION_RULES = [
  { region: "Incheon", patterns: [/incheon/i, /인천/i] },
  { region: "North Vancouver", patterns: [/north vancouver/i, /deep cove/i, /capilano/i, /lonsdale/i] },
  { region: "Yoho", patterns: [/yoho/i, /emerald lake/i, /natural bridge/i] },
  { region: "Radium", patterns: [/radium(?:\s+hot\s+springs)?/i, /레이디엄/i] },
  { region: "Jasper", patterns: [/jasper/i, /hinton/i, /athabasca/i, /pyramid lake/i, /patricia lake/i, /icefield/i] },
  { region: "Banff", patterns: [/banff/i, /밴프/i, /lake louise/i] },
  { region: "Canmore", patterns: [/canmore/i, /캔모어/i] },
  { region: "Vancouver", patterns: [/vancouver/i, /밴쿠버/i, /richmond,\s*bc/i] },
  { region: "Calgary", patterns: [/calgary/i, /캘거리/i] },
  { region: "Niagara", patterns: [/niagara/i, /나이아가라/i] },
  { region: "Kingston", patterns: [/kingston/i, /킹스턴/i] },
  { region: "Québec", patterns: [/qu[eé]bec city/i, /old qu[eé]bec/i, /퀘벡/i, /\bqu[eé]bec\b/i] },
  { region: "Montréal", patterns: [/montr[eé]al/i, /montreal/i, /몬트리올/i] },
  { region: "Ottawa", patterns: [/ottawa/i, /오타와/i] },
  { region: "Toronto", patterns: [/toronto/i, /토론토/i, /north york/i, /mississauga/i] }
];

function inferRegionFromText(text) {
  if (!hasDisplayValue(text)) return null;

  const source = String(text);

  for (const rule of TRIP_REGION_RULES) {
    if (rule.patterns.some(pattern => pattern.test(source))) {
      return rule.region;
    }
  }

  return null;
}

function normalizeRegionValue(value) {
  if (!hasDisplayValue(value)) return null;

  return inferRegionFromText(value) || String(value).trim();
}

function getRegionFromPlace(place) {
  if (hasDisplayValue(place.region)) {
    return normalizeRegionValue(place.region);
  }

  if (hasDisplayValue(place.city)) {
    return normalizeRegionValue(place.city);
  }

  const sourceText = [place.address, place.dayTitle, place.name, place.memo]
    .filter(hasDisplayValue)
    .join(" ");

  return inferRegionFromText(sourceText);
}

function getTripRegions() {
  const regions = [];
  const seen = new Set();

  itinerary.forEach(place => {
    const region = getRegionFromPlace(place);
    if (!region || seen.has(region)) return;

    seen.add(region);
    regions.push(region);
  });

  return regions;
}

function formatTripRegionsList(regions) {
  return regions.length ? regions.join(" · ") : "";
}

function isTravelStatsExpanded() {
  return localStorage.getItem("travel-stats-expanded") === "true";
}

function applyTravelStatsExpanded(expanded) {
  const root = document.getElementById("travelStats");
  const toggle = document.getElementById("travelStatsToggle");
  const body = document.getElementById("travelStatsBody");

  if (!root || !toggle || !body) return;

  root.classList.toggle("is-collapsed", !expanded);
  root.classList.toggle("is-expanded", expanded);
  toggle.setAttribute("aria-expanded", expanded ? "true" : "false");
  body.hidden = !expanded;
}

function initTravelStatsToggle() {
  if (travelStatsToggleBound) return;

  const toggle = document.getElementById("travelStatsToggle");
  if (!toggle) return;

  travelStatsToggleBound = true;
  applyTravelStatsExpanded(isTravelStatsExpanded());

  toggle.onclick = () => {
    const nextExpanded = !isTravelStatsExpanded();
    localStorage.setItem("travel-stats-expanded", nextExpanded ? "true" : "false");
    applyTravelStatsExpanded(nextExpanded);
  };
}

function buildTravelStatsSummary(stats) {
  return `${stats.days} Days · ${stats.places} Places · ${stats.regions} Regions`;
}

function renderTripRegions() {
  const container = document.getElementById("travelRegions");
  if (!container) return;

  const regions = getTripRegions();

  if (!regions.length) {
    container.classList.add("is-hidden");
    container.innerHTML = "";
    return;
  }

  container.classList.remove("is-hidden");
  container.innerHTML = `
    <div class="travel-regions-head">
      <span class="travel-regions-count">${regions.length}</span>
      <span class="travel-regions-label">Regions</span>
    </div>
    <div class="travel-regions-list">${formatTripRegionsList(regions)}</div>
  `;
}

function renderTravelStats() {
  const summary = document.getElementById("travelStatsSummary");
  const grid = document.getElementById("travelStatsGrid");

  if (!summary || !grid) return;

  initTravelStatsToggle();

  const stats = calculateTravelStats();
  const items = [
    { value: stats.days, label: "Days" },
    { value: stats.places, label: "Places" },
    { value: stats.flights, label: "Flights" },
    { value: stats.hotels, label: "Hotels" },
    { value: stats.tours, label: "Tours" },
    { value: stats.reservations, label: "Reservations" }
  ];

  summary.textContent = buildTravelStatsSummary(stats);

  grid.innerHTML = items.map(item => `
    <div class="travel-stat">
      <div class="travel-stat-value">${item.value}</div>
      <div class="travel-stat-label">${item.label}</div>
    </div>
  `).join("");

  renderTripRegions();
}

function renderDateTabs() {
  const dateTabs = document.getElementById("dateTabs");
  dateTabs.innerHTML = "";

  const uniqueDates = [...new Set(itinerary.map(item => item.date))];

  uniqueDates.forEach(date => {
    const firstIndex = itinerary.findIndex(item => item.date === date);
    const active = itinerary[currentIndex].date === date;

    const btn = document.createElement("button");
    btn.className = `date-tab ${active ? "active" : ""}`;
    btn.textContent = `${formatDate(date)} (${itinerary[firstIndex].weekday})`;

    btn.onclick = () => {
      currentIndex = firstIndex;
      render(true);
    };

    dateTabs.appendChild(btn);
  });
}

function renderCard() {
  const place = itinerary[currentIndex];
  const progress = getStopProgress();

  document.getElementById("moveBadge").textContent = moveLabel(place.moveType);
  document.getElementById("placeName").textContent = place.name;
  document.getElementById("dayTitle").textContent =
    `${formatDate(place.date)} (${place.weekday}) · ${place.dayTitle}`;

  const timeRow = document.querySelector(".time-row");
  if (timeRow) {
    if (hasDisplayValue(place.time)) {
      timeRow.classList.remove("is-hidden");
      document.getElementById("time").textContent = place.time;
    } else {
      timeRow.classList.add("is-hidden");
    }
  }

  const addressRow = document.getElementById("addressRow");
  if (addressRow) {
    if (hasDisplayValue(place.address)) {
      addressRow.classList.remove("hidden");
      document.getElementById("address").textContent = place.address;
    } else {
      addressRow.classList.add("hidden");
    }
  }

  const phoneRow = document.getElementById("phoneRow");
  if (phoneRow) {
    const phoneValue = shareSafeField("phone", place.phone);
    if (hasDisplayValue(phoneValue)) {
      phoneRow.classList.remove("hidden");
      const link = document.getElementById("phoneLink");
      link.textContent = phoneValue;
      link.href = `tel:${phoneValue.replace(/[^\d+]/g, "")}`;
    } else {
      phoneRow.classList.add("hidden");
    }
  }

  const reservationRow = document.getElementById("reservationRow");
  if (reservationRow) {
    if (hasDisplayValue(place.reservation)) {
      reservationRow.classList.remove("hidden");
      document.getElementById("reservation").textContent = place.reservation;
    } else {
      reservationRow.classList.add("hidden");
    }
  }

  const infoRows = document.querySelector(".info-rows");
  if (infoRows) {
    const hasVisibleInfoRow = [addressRow, phoneRow, reservationRow].some(
      row => row && !row.classList.contains("hidden")
    );
    infoRows.classList.toggle("is-hidden", !hasVisibleInfoRow);
  }

  const memoEl = document.getElementById("memo");
  if (memoEl) {
    if (hasDisplayValue(place.memo)) {
      memoEl.classList.remove("is-hidden");
      memoEl.textContent = place.memo;
    } else {
      memoEl.classList.add("is-hidden");
      memoEl.textContent = "";
    }
  }

  document.getElementById("progressFill").style.width = `${progress.percent}%`;
  document.getElementById("progressText").textContent =
    `${progress.current} / ${progress.total} stops · ${progress.percent}%`;

  renderRelatedButtons(place);
}

function getDataStore(name) {
  if (window[name]) return window[name];

  try {
    return eval(name);
  } catch {
    return {};
  }
}
function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function extractTime(datetime) {
  if (!hasDisplayValue(datetime)) return "";
  const parts = String(datetime).trim().split(" ");
  return parts.length > 1 ? parts[parts.length - 1] : String(datetime).trim();
}

function formatTimeRange(departure, arrival) {
  const dep = extractTime(departure);
  const arr = extractTime(arrival);
  if (dep && arr) return `${dep} → ${arr}`;
  return dep || arr || "";
}

function getFlightSummaryLines(data) {
  const lines = [
    data.route,
    formatTimeRange(data.departure, data.arrival)
  ];

  const reservationCode = shareSafeField("reservationCode", data.reservationCode);
  if (hasDisplayValue(reservationCode)) {
    lines.push(`예약 ${reservationCode}`);
  }

  return lines.filter(hasDisplayValue).slice(0, 3);
}

function getHotelSummaryLines(data) {
  const lines = [];

  if (hasDisplayValue(data.checkIn) && hasDisplayValue(data.checkOut)) {
    lines.push(`${data.checkIn} → ${data.checkOut}`);
  } else if (hasDisplayValue(data.checkIn)) {
    lines.push(`Check-in ${data.checkIn}`);
  } else if (hasDisplayValue(data.checkOut)) {
    lines.push(`Check-out ${data.checkOut}`);
  }

  const bookingId = shareSafeField("bookingId", data.bookingId);
  if (hasDisplayValue(bookingId)) {
    lines.push(`Booking ID ${bookingId}`);
  }

  if (hasDisplayValue(data.platform)) {
    lines.push(data.platform);
  }

  return lines.slice(0, 3);
}

function getTourSummaryLines(data) {
  const lines = [
    data.period,
    data.company
  ];

  const reservationCode = shareSafeField("reservationCode", data.reservationCode);
  if (hasDisplayValue(reservationCode)) {
    lines.push(reservationCode);
  }

  return lines.filter(hasDisplayValue).slice(0, 3);
}

function getReservationCardTitle(data) {
  if (hasDisplayValue(data.title)) return data.title;
  if (hasDisplayValue(data.name)) return data.name;
  if (hasDisplayValue(data.platform)) return data.platform;
  return "예약";
}

function getReservationTypeLabel(data) {
  if (hasDisplayValue(data.platform)) return data.platform;
  return "예약";
}

function getReservationSummaryLines(data) {
  const lines = [];

  const reservationCode = shareSafeField("reservationCode", data.reservationCode);
  const bookingId = shareSafeField("bookingId", data.bookingId);
  const confirmationNumber = shareSafeField("confirmationNumber", data.confirmationNumber);

  if (hasDisplayValue(data.date)) lines.push(data.date);
  if (hasDisplayValue(data.time)) lines.push(data.time);
  if (hasDisplayValue(reservationCode)) lines.push(`예약번호 ${reservationCode}`);
  if (hasDisplayValue(bookingId)) lines.push(`Booking ID ${bookingId}`);
  if (hasDisplayValue(confirmationNumber)) lines.push(`예약번호 ${confirmationNumber}`);

  return lines.slice(0, 3);
}

function createWalletCard({ emoji, kind, data, typeLabel, title, lines }) {
  const visibleLines = lines.filter(hasDisplayValue);
  const card = document.createElement("div");
  card.className = `wallet-card wallet-card--${kind}`;

  card.innerHTML = `
    <div class="wallet-card-shine" aria-hidden="true"></div>
    <div class="wallet-card-top">
      <div class="wallet-card-badge">${emoji}</div>
      <div class="wallet-card-type">${escapeHtml(typeLabel)}</div>
    </div>
    <div class="wallet-card-title">${escapeHtml(title)}</div>
    <div class="wallet-card-body">
      ${visibleLines.map(line => `<div class="wallet-card-line">${escapeHtml(line)}</div>`).join("")}
    </div>
    <div class="wallet-card-footer">
      <button type="button" class="wallet-card-action">상세보기</button>
    </div>
  `;

  card.querySelector(".wallet-card-action").onclick = () => openDetailModal(kind, data);
  return card;
}

function renderWalletCards(place) {
  const container = document.getElementById("walletCards");
  if (!container) return;

  container.innerHTML = "";

  const flightsData = getDataStore("flights");
  const hotelsData = getDataStore("hotels");
  const toursData = getDataStore("tours");
  const reservationsData = getDataStore("reservations");
  const cards = [];

  if (place.flightId && flightsData[place.flightId]) {
    const data = flightsData[place.flightId];
    cards.push(createWalletCard({
      emoji: "✈️",
      kind: "flight",
      typeLabel: "항공",
      data,
      title: data.title || `${data.airline || ""} ${data.flightNo || ""}`.trim(),
      lines: getFlightSummaryLines(data)
    }));
  }

  if (place.hotelId && hotelsData[place.hotelId]) {
    const data = hotelsData[place.hotelId];
    cards.push(createWalletCard({
      emoji: "🏨",
      kind: "hotel",
      typeLabel: "숙박",
      data,
      title: data.title || "숙박",
      lines: getHotelSummaryLines(data)
    }));
  }

  if (place.tourId && toursData[place.tourId]) {
    const data = toursData[place.tourId];
    cards.push(createWalletCard({
      emoji: "🚌",
      kind: "tour",
      typeLabel: "투어",
      data,
      title: data.title || "투어",
      lines: getTourSummaryLines(data)
    }));
  }

  if (place.reservationId && reservationsData[place.reservationId]) {
    const data = reservationsData[place.reservationId];
    cards.push(createWalletCard({
      emoji: "🎫",
      kind: "reservation",
      typeLabel: getReservationTypeLabel(data),
      data,
      title: getReservationCardTitle(data),
      lines: getReservationSummaryLines(data)
    }));
  }

  if (cards.length === 0) {
    container.classList.add("is-hidden");
    return;
  }

  container.classList.remove("is-hidden");
  cards.forEach(card => container.appendChild(card));
}

function renderRelatedButtons(place) {
  renderWalletCards(place);

  const container = document.getElementById("relatedButtons");
  if (container) {
    container.innerHTML = "";
    container.classList.add("is-hidden");
    container.style.display = "none";
  }
}
  

function openDetailModal(kind, data) {
  ensureDetailModal();

  const modal = document.getElementById("detailModal");
  const title = document.getElementById("detailModalTitle");
  const body = document.getElementById("detailModalBody");

  title.textContent = data.title || "상세 정보";
  body.innerHTML = buildDetailHtml(kind, data);

  modal.classList.add("show");
}

function closeDetailModal() {
  const modal = document.getElementById("detailModal");
  if (modal) modal.classList.remove("show");
}

function ensureDetailModal() {
  if (document.getElementById("detailModal")) return;

  const modal = document.createElement("div");
  modal.id = "detailModal";
  modal.className = "detail-modal";

  modal.innerHTML = `
    <div class="detail-modal-backdrop" onclick="closeDetailModal()"></div>
    <div class="detail-modal-card">
      <div class="detail-modal-header">
        <div id="detailModalTitle" class="detail-modal-title"></div>
        <button class="detail-modal-close" onclick="closeDetailModal()">×</button>
      </div>
      <div id="detailModalBody" class="detail-modal-body"></div>
    </div>
  `;

  document.body.appendChild(modal);
}

function buildDetailHtml(kind, data) {
  if (kind === "flight") return buildFlightHtml(data);
  if (kind === "hotel") return buildHotelHtml(data);
  if (kind === "tour") return buildTourHtml(data);
  if (kind === "reservation") return buildReservationHtml(data);
  return buildGenericHtml(data);
}

function row(label, value, options = {}) {
  if (options.field && isShareModeEnabled() && isShareSensitiveField(options.field)) {
    return "";
  }

  if (!hasDisplayValue(value)) return "";

  const safeValue = String(value).trim();
  let content = safeValue;

  if (options.phone) {
    content = `<a href="tel:${safeValue.replace(/[^\d+]/g, "")}" class="detail-link">${safeValue}</a>`;
  } else if (options.email) {
    content = `<a href="mailto:${safeValue}" class="detail-link">${safeValue}</a>`;
  }

  return `
    <div class="detail-row">
      <div class="detail-label">${label}</div>
      <div class="detail-value"><span>${content}</span></div>
    </div>
  `;
}

function buildFlightHtml(data) {
  return `
    ${row("항공사", data.airline)}
    ${row("편명", data.flightNo)}
    ${row("예약번호", data.reservationCode, { field: "reservationCode" })}
    ${row("투어비스 예약번호", data.tourvisCode, { field: "tourvisCode" })}
    ${row("구간", data.route)}
    ${row("출발", data.departure)}
    ${row("도착", data.arrival)}
    ${row("비행시간", data.duration)}
    ${row("기종", data.aircraft)}
    ${memoBlock(data.memo)}
  `;
}

function buildHotelHtml(data) {
  return `
    ${row("숙소명", data.title)}
    ${row("예약 플랫폼", data.platform)}
    ${row("Booking ID / 예약코드", data.bookingId, { field: "bookingId" })}
    ${row("체크인", data.checkIn)}
    ${row("체크아웃", data.checkOut)}
    ${row("주소", data.address)}
    ${row("연락처", data.phone, { field: "phone", phone: true })}
    ${memoBlock(data.memo)}
  `;
}

function buildTourHtml(data) {
  return `
    ${row("투어명", data.title)}
    ${row("기간", data.period)}
    ${row("파트너", data.company)}
    ${row("예약번호", data.reservationCode, { field: "reservationCode" })}
    ${row("현지 연락처", data.phone, { field: "phone", phone: true })}
    ${row("카카오톡 ID", data.kakao, { field: "kakao" })}
    ${row("이메일", data.email, { field: "email", email: true })}
    ${row("비상 연락처", data.emergency, { field: "emergency", phone: true })}
    ${row("승차", data.pickup)}
    ${row("하차", data.dropoff)}
    ${memoBlock(data.memo)}
  `;
}

function buildReservationHtml(data) {
  return `
    ${row("예약명", data.title)}
    ${row("구분", data.platform)}
    ${row("날짜", data.date)}
    ${row("시간", data.time)}
    ${row("확인번호", data.confirmationNumber, { field: "confirmationNumber" })}
    ${row("주소", data.address)}
    ${memoBlock(data.memo)}
  `;
}

function buildGenericHtml(data) {
  return Object.entries(data)
    .filter(([key]) => !isShareModeEnabled() || !isShareSensitiveField(key))
    .map(([key, value]) => row(key, value))
    .join("");
}

function memoBlock(value) {
  if (!hasDisplayValue(value)) return "";
  return `
    <div class="detail-memo">
      ${String(value).replaceAll("\n", "<br>")}
    </div>
  `;
}

function renderTimeline() {
  const timeline = document.getElementById("timeline");
  timeline.innerHTML = "";

  const currentDate = itinerary[currentIndex].date;

  const visibleItems = showAllTimeline
    ? itinerary.map((item, index) => ({ ...item, index }))
    : itinerary
        .map((item, index) => ({ ...item, index }))
        .filter(item => item.date === currentDate);

  const header = document.createElement("div");
  header.className = "timeline-toggle-row";
  header.innerHTML = `
    <button class="timeline-toggle-btn" onclick="toggleTimelineMode()">
      ${showAllTimeline ? "📍 오늘 일정만 보기" : "🧭 전체 일정 보기"}
    </button>
  `;
  timeline.appendChild(header);

  visibleItems.forEach((place) => {
    const item = document.createElement("div");
    item.className = `timeline-item ${place.index === currentIndex ? "active" : ""}`;

    item.onclick = () => {
      currentIndex = place.index;
      render(true);
    };

    const timeText = place.time ? ` · ${place.time}` : "";

    item.innerHTML = `
      <div class="timeline-date">${formatDate(place.date)} (${place.weekday})${timeText}</div>
      <div class="timeline-name">${place.icon || "📍"} ${place.name}</div>
      <div class="timeline-meta">${place.dayTitle}</div>
    `;

    timeline.appendChild(item);
  });
}

function toggleTimelineMode() {
  showAllTimeline = !showAllTimeline;
  render(false);
}

let tripCompleteShowTimer = null;
let tripCompleteHideTimer = null;
let tripCompleteCleanupTimer = null;
let hasShownTripCompleteAtCurrentVisit = false;

function isAtLastItineraryStop() {
  return currentIndex === itinerary.length - 1;
}

function clearTripCompleteTimers() {
  if (tripCompleteShowTimer) {
    clearTimeout(tripCompleteShowTimer);
    tripCompleteShowTimer = null;
  }

  if (tripCompleteHideTimer) {
    clearTimeout(tripCompleteHideTimer);
    tripCompleteHideTimer = null;
  }

  if (tripCompleteCleanupTimer) {
    clearTimeout(tripCompleteCleanupTimer);
    tripCompleteCleanupTimer = null;
  }
}

function hideTripCompleteOverlay() {
  clearTripCompleteTimers();

  const overlay = document.getElementById("tripCompleteOverlay");
  const dim = document.getElementById("mapTripDim");
  const mapEl = document.getElementById("map");

  if (overlay) {
    overlay.classList.remove("is-visible", "is-hiding");
    overlay.setAttribute("aria-hidden", "true");
  }

  if (dim) {
    dim.classList.remove("is-visible");
    dim.setAttribute("aria-hidden", "true");
  }

  if (mapEl) {
    mapEl.classList.remove("map-trip-complete");
  }
}

function showTripCompleteOverlay() {
  if (hasShownTripCompleteAtCurrentVisit || !isAtLastItineraryStop()) return;

  const overlay = document.getElementById("tripCompleteOverlay");
  if (!overlay) return;

  const stats = calculateTravelStats();
  const daysEl = document.getElementById("tripCompleteDays");
  const placesEl = document.getElementById("tripCompletePlaces");

  if (daysEl) daysEl.textContent = `${stats.days} Days`;
  if (placesEl) placesEl.textContent = `${stats.places} Places Visited`;

  const dim = document.getElementById("mapTripDim");
  const mapEl = document.getElementById("map");

  if (dim) {
    dim.classList.add("is-visible");
    dim.setAttribute("aria-hidden", "false");
  }

  if (mapEl) {
    mapEl.classList.add("map-trip-complete");
  }

  overlay.setAttribute("aria-hidden", "false");
  overlay.classList.remove("is-hiding");

  requestAnimationFrame(() => {
    overlay.classList.add("is-visible");
  });

  hasShownTripCompleteAtCurrentVisit = true;

  tripCompleteHideTimer = setTimeout(() => {
    overlay.classList.add("is-hiding");
    overlay.classList.remove("is-visible");

    if (dim) dim.classList.remove("is-visible");
    if (mapEl) mapEl.classList.remove("map-trip-complete");

    tripCompleteCleanupTimer = setTimeout(() => {
      overlay.classList.remove("is-hiding");
      overlay.setAttribute("aria-hidden", "true");

      if (dim) dim.setAttribute("aria-hidden", "true");
      tripCompleteCleanupTimer = null;
    }, 550);
  }, 2500);
}

function checkTripComplete() {
  if (!isAtLastItineraryStop()) {
    hasShownTripCompleteAtCurrentVisit = false;
    hideTripCompleteOverlay();
    return;
  }

  if (hasShownTripCompleteAtCurrentVisit || isTransitioning) return;

  clearTripCompleteTimers();

  tripCompleteShowTimer = setTimeout(() => {
    tripCompleteShowTimer = null;

    if (!isAtLastItineraryStop() || hasShownTripCompleteAtCurrentVisit || isTransitioning) return;

    showTripCompleteOverlay();
  }, 350);
}

function initTheme() {
  const savedTheme = localStorage.getItem("travel-theme");

  if (savedTheme === "dark") {
    document.body.classList.add("dark");
  }

  updateShareModeUI();

  const shareModeButton = document.getElementById("shareModeToggle");
  if (shareModeButton && !shareModeButton.dataset.bound) {
    shareModeButton.dataset.bound = "true";
    shareModeButton.onclick = () => toggleShareMode();
  }

  const themeButton = document.getElementById("themeToggle");

  if (themeButton) {
    themeButton.textContent = document.body.classList.contains("dark") ? "☀️" : "🌙";

    themeButton.onclick = () => {
      document.body.classList.toggle("dark");

      const isDark = document.body.classList.contains("dark");
      localStorage.setItem("travel-theme", isDark ? "dark" : "light");
      themeButton.textContent = isDark ? "☀️" : "🌙";
    };
  }
}

function render(shouldFly) {
  renderDateTabs();
  renderTravelStats();
  renderCard();
  renderTimeline();
  drawAllRoutes();
  drawMarkers();

  if (shouldFly) {
    flyToCurrent();
  }
}

function openMasterPanel(type) {
  ensureDetailModal();

  const modal = document.getElementById("detailModal");
  const title = document.getElementById("detailModalTitle");
  const body = document.getElementById("detailModalBody");

  const config = {
    schedule: ["📅 전체 일정", buildScheduleList()],
    flights: ["✈️ 항공 정보", buildDataList(flights, "flight")],
    hotels: ["🏨 숙박 정보", buildDataList(hotels, "hotel")],
    tours: ["🚌 투어 정보", buildDataList(tours, "tour")],
    reservations: ["🎫 예약 정보", buildDataList(reservations, "reservation")],
    settings: ["⚙️ 설정", buildSettingsPanel()]
  };

  title.textContent = config[type][0];
  body.innerHTML = config[type][1];
  modal.classList.add("show");
}

function buildScheduleList() {
  return itinerary.map((item, index) => `
    <button class="master-list-item" onclick="jumpToItinerary(${index})">
      <div class="master-list-date">${formatDate(item.date)} (${item.weekday}) ${item.time || ""}</div>
      <div class="master-list-title">${item.icon || "📍"} ${item.name}</div>
      <div class="master-list-sub">${item.dayTitle}</div>
    </button>
  `).join("");
}

function jumpToItinerary(index) {
  currentIndex = index;
  closeDetailModal();
  render(true);
}

function buildDataList(dataObj, kind) {
  return Object.values(dataObj).map(item => `
    <button class="master-list-item" onclick='openDetailFromMaster(${JSON.stringify(kind)}, ${JSON.stringify(item)})'>
      <div class="master-list-title">${item.title || item.name}</div>
      <div class="master-list-sub">
        ${item.route || item.period || item.checkIn || item.date || ""}
      </div>
    </button>
  `).join("");
}

function openDetailFromMaster(kind, item) {
  openDetailModal(kind, item);
}

function buildShareModeSettingsRow() {
  const isShare = isShareModeEnabled();

  if (isForceShareMode()) {
    return `
      <div class="detail-row">
        <div class="detail-label">공유 모드</div>
        <div class="detail-value">
          <span>공유 모드 ON · 고정</span>
        </div>
      </div>
    `;
  }

  return `
    <div class="detail-row">
      <div class="detail-label">공유 모드</div>
      <div class="detail-value">
        <span>${isShare ? "공유 모드 ON" : "개인정보 표시 중"}</span>
        <button class="settings-action-btn" onclick="toggleShareFromPanel()">${isShare ? "끄기" : "켜기"}</button>
      </div>
    </div>
  `;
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
  if (themeButton) themeButton.textContent = isDark ? "☀️" : "🌙";

  openMasterPanel("settings");
}