    function flyToCurrent(options = {}) {
      const place = itinerary[currentIndex];
      const zoom = getPlaceZoom(place);
      const animate = options.animate !== false;

      stopMapMotion();

      const onComplete = () => {
        openCurrentPopup();
        checkTripComplete();
      };

      if (animate) {
        map.flyTo(pointOf(place), zoom, {
          animate: true,
          duration: 1.0
        });
        onMapMoveEndOnce(onComplete);
      } else {
        map.setView(pointOf(place), zoom, { animate: false });
        onComplete();
      }
    }

    function animateMove(fromIndex, toIndex) {
      if (isTransitioning) return;
      isTransitioning = true;

      const from = itinerary[fromIndex];
      const to = itinerary[toIndex];
      const route = makeRoutePoints(from, to);

      stopMapMotion();

      if (movingMarker) {
        map.removeLayer(movingMarker);
        movingMarker = null;
      }

      movingMarker = L.marker(route[0], {
        icon: createMovingIcon(to.moveType)
      }).addTo(map);

      const fromLatLng = L.latLng(pointOf(from));
      const toLatLng = L.latLng(pointOf(to));
      const distanceKm = fromLatLng.distanceTo(toLatLng) / 1000;
      const isLongMove = to.moveType === "flight" || distanceKm > 500;

      let segmentIndex = 0;
      let step = 0;
      const stepsPerSegment = 35;

      function finishMove() {
        if (movingMarker) {
          map.removeLayer(movingMarker);
          movingMarker = null;
        }

        currentIndex = toIndex;
        render(false);

        const place = itinerary[currentIndex];
        const zoom = getPlaceZoom(place);
        stopMapMotion();

        if (isLongMove) {
          map.flyTo(pointOf(place), zoom, { animate: true, duration: 0.9 });
          onMapMoveEndOnce(() => {
            isTransitioning = false;
            openCurrentPopup();
            checkTripComplete();
          });
        } else {
          map.setView(pointOf(place), zoom, { animate: false });
          isTransitioning = false;
          openCurrentPopup();
          checkTripComplete();
        }
      }

      function animateSegment() {
        if (segmentIndex >= route.length - 1) {
          finishMove();
          return;
        }

        const start = route[segmentIndex];
        const end = route[segmentIndex + 1];

        const t = step / stepsPerSegment;
        const lat = start[0] + (end[0] - start[0]) * t;
        const lng = start[1] + (end[1] - start[1]) * t;

        movingMarker.setLatLng([lat, lng]);

        step++;

        if (step > stepsPerSegment) {
          step = 0;
          segmentIndex++;
        }

        requestAnimationFrame(animateSegment);
      }

      function startMarkerAnimation() {
        requestAnimationFrame(animateSegment);
      }

      if (isLongMove) {
        map.flyToBounds(L.latLngBounds(route), {
          padding: [70, 70],
          duration: 1.0,
          animate: true
        });
        onMapMoveEndOnce(startMarkerAnimation);
      } else {
        startMarkerAnimation();
      }
    }

    function goNext() {
      if (isTransitioning || currentIndex >= itinerary.length - 1) return;
      animateMove(currentIndex, currentIndex + 1);
    }

    function goPrev() {
      if (isTransitioning || currentIndex <= 0) return;
      animateMove(currentIndex, currentIndex - 1);
    }
