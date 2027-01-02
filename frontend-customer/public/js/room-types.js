/*
 * Hydrate the static "Accomodation" showcase from the backend so the customer
 * site always reflects the same room types, prices and photos that the booking
 * flow (and the staff panel) use. Falls back to the static template content if
 * the API is unavailable.
 */
(function () {
  "use strict";

  var ROOM_TYPES_ENDPOINT = "/api/public/room-types";
  var API_ORIGIN = "/api";

  function formatMoney(amount) {
    return Number(amount || 0).toLocaleString("en-US") + " VND";
  }

  // Backend returns a server path (e.g. /public/rooms/images/42); the customer
  // site reaches the backend through the /api proxy.
  function resolveImageUrl(path) {
    return path ? API_ORIGIN + path : "";
  }

  function setText(el, text) {
    if (el) el.textContent = text;
  }

  function findByRoomName(types, name) {
    var needle = String(name || "").trim().toLowerCase();
    if (!needle) return null;
    return (
      types.find(function (t) {
        return t.name && String(t.name).toLowerCase() === needle;
      }) || null
    );
  }

  function hydrateItem(item, room) {
    var img = item.querySelector(".hover img.w-100");
    if (img) {
      var url = resolveImageUrl(room.imageUrl);
      if (url) img.src = url;
      img.alt = room.name;
    }

    setText(item.querySelector("h3.fs-40"), formatMoney(room.basePrice));
    setText(item.querySelector("h3.mb-0"), room.name);

    var spans = item.querySelectorAll(".abs.z-2 .text-center.fs-14 span");
    if (spans.length >= 2) {
      setText(spans[0], "Up to " + room.maxOccupancy + " Guests");
      setText(
        spans[1],
        room.sizeInSquareMeters ? room.sizeInSquareMeters + " m\u00B2" : ""
      );
    }

    var guestsTag = item.querySelector('.d-tagline-s2 img[src*="guests.png"]');
    if (guestsTag && guestsTag.parentElement) {
      setText(guestsTag.parentElement.querySelector(".text"),
        "Up to " + room.maxOccupancy + " Guests");
    }

    var sizeTag = item.querySelector('.d-tagline-s2 img[src*="size.png"]');
    if (sizeTag && sizeTag.parentElement) {
      setText(sizeTag.parentElement.querySelector(".text"),
        room.sizeInSquareMeters ? room.sizeInSquareMeters + " m\u00B2 Size" : "");
    }

    var desc = item.querySelector(".mt-3 p");
    if (desc && room.description) desc.textContent = room.description;
  }

  function hydrateShowcase(types) {
    if (!types || !types.length) return;
    var items = Array.prototype.slice.call(
      document.querySelectorAll("#room-carousel .item")
    );
    items.forEach(function (item) {
      var nameEl = item.querySelector("h3.mb-0");
      if (!nameEl) return;
      var room = findByRoomName(types, nameEl.textContent);
      if (room) hydrateItem(item, room);
    });
  }

  function init() {
    fetch(ROOM_TYPES_ENDPOINT)
      .then(function (response) {
        if (!response.ok) throw new Error("Failed to load room types");
        return response.json();
      })
      .then(function (types) {
        window.AureliaRoomTypes = types || [];
        hydrateShowcase(types || []);
      })
      .catch(function () {
        window.AureliaRoomTypes = [];
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
