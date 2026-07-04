    let currentIndex = 0;
    let placeMarkers = [];
    let routeLayers = [];
    let movingMarker = null;
    let popupTimer = null;
    let isTransitioning = false;
    let mapMoveEndHandler = null;

    const map = L.map("map", {
      worldCopyJump: false,
      zoomControl: true
    }).setView([37.4602, 126.4407], 5);

    const MAP_TILE_URLS = {
      light: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
      dark: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
    };

    const MAP_TILE_ATTRIBUTION = "&copy; OpenStreetMap contributors &copy; CARTO";

    let baseTileLayer = null;

    function createBaseTileLayer(isDark) {
      return L.tileLayer(isDark ? MAP_TILE_URLS.dark : MAP_TILE_URLS.light, {
        maxZoom: 19,
        noWrap: false,
        subdomains: "abcd",
        attribution: MAP_TILE_ATTRIBUTION
      });
    }

    function applyMapTheme(isDark) {
      if (baseTileLayer) {
        map.removeLayer(baseTileLayer);
      }

      baseTileLayer = createBaseTileLayer(isDark).addTo(map);
    }

    function isDarkThemeEnabled() {
      return document.body.classList.contains("dark")
        || localStorage.getItem("travel-theme") === "dark";
    }

    applyMapTheme(isDarkThemeEnabled());

    const themeObserver = new MutationObserver(() => {
      applyMapTheme(document.body.classList.contains("dark"));
    });

    themeObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ["class"]
    });

    function pointOf(place) {
      return [place.lat, place.lngDisplay ?? place.lng];
    }

    function getPlaceZoom(place) {
      if (place.moveType === "flight") return 10;
      if (place.moveType === "bus") return 11;
      if (place.moveType === "train") return 12;
      return 15;
    }

    function stopMapMotion() {
      map.stop();
      map.closePopup();
      clearTimeout(popupTimer);
      if (mapMoveEndHandler) {
        map.off("moveend", mapMoveEndHandler);
        mapMoveEndHandler = null;
      }
    }

    function onMapMoveEndOnce(fn) {
      if (mapMoveEndHandler) {
        map.off("moveend", mapMoveEndHandler);
      }
      mapMoveEndHandler = fn;
      map.once("moveend", fn);
    }

    function openCurrentPopup() {
      if (placeMarkers[currentIndex]) {
        placeMarkers[currentIndex].openPopup();
      }
    }
    function makeRoutePoints(from, to) {
      const fromPoint = pointOf(from);
      const toPoint = pointOf(to);

      if (to.moveType === "flight" || from.moveType === "flight") {
        if (from.name.includes("인천") && to.name.includes("토론토")) {
          return [
            [37.4602, 126.4407],
            [45.0, 150.0],
            [56.0, 178.0],
            [61.0, 205.0],
            [56.0, 240.0],
            [43.6532, 280.6168]
          ];
        }

        if (from.name.includes("밴쿠버") && to.name.includes("인천")) {
          return [
            [49.1967, 236.8185],
            [55.0, 215.0],
            [57.0, 185.0],
            [47.0, 155.0],
            [37.4602, 126.4407]
          ];
        }

        return [fromPoint, toPoint];
      }

      return [fromPoint, toPoint];
    }

    function createPinIcon(icon, active = false) {
      const pulseHtml = active
        ? `<span class="pin-pulse"></span><span class="pin-pulse pin-pulse-2"></span>`
        : "";

      return L.divIcon({
        className: "",
        html: `
          <div class="pin-wrap">
            ${pulseHtml}
            <div class="pin-icon ${active ? "active-pin" : ""}">
              ${icon || "📍"}
            </div>
          </div>
        `,
        iconSize: [44, 44],
        iconAnchor: [22, 22]
      });
    }

    function createMovingIcon(type) {
      let emoji = "📍";
      if (type === "flight") emoji = "✈️";
      if (type === "bus") emoji = "🚌";
      if (type === "car") emoji = "🚗";
      if (type === "walk") emoji = "🚶";
      if (type === "train") emoji = "🚆";
      if (type === "boat") emoji = "⛴️";

      return L.divIcon({
        className: "",
        html: `<div class="moving-icon">${emoji}</div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18]
      });
    }

    function drawAllRoutes() {
      routeLayers.forEach(layer => map.removeLayer(layer));
      routeLayers = [];

      const isDark = document.body.classList.contains("dark");
      const activeColor = isDark ? "#0a84ff" : "#007aff";
      const inactiveColor = isDark ? "rgba(152,152,157,0.35)" : "rgba(120,120,128,0.35)";

      for (let i = 0; i < itinerary.length - 1; i++) {
        const from = itinerary[i];
        const to = itinerary[i + 1];
        const route = makeRoutePoints(from, to);
        const isActive = i === currentIndex - 1 || i === currentIndex;

        const layer = L.polyline(route, {
          color: isActive ? activeColor : inactiveColor,
          weight: isActive ? 5 : 3,
          opacity: isActive ? 0.92 : 0.32,
          dashArray: to.moveType === "flight" ? "10, 12" : null
        }).addTo(map);

        routeLayers.push(layer);
      }
    }

    function drawMarkers() {
      placeMarkers.forEach(marker => map.removeLayer(marker));
      placeMarkers = [];

      itinerary.forEach((place, index) => {
        const marker = L.marker(pointOf(place), {
          icon: createPinIcon(place.icon, index === currentIndex),
          zIndexOffset: index === currentIndex ? 1000 : 0
        })
        .addTo(map)
        .bindPopup(`
          <strong>${place.name}</strong><br>
          ${formatDate(place.date)} · ${place.time}<br>
          ${place.address}
        `, { autoPan: false });

        marker.on("click", () => {
          currentIndex = index;
          render(false);
          flyToCurrent();
        });

        placeMarkers.push(marker);
      });
    }
