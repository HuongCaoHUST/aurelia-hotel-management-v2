/*
 * Small performance helpers for the customer site.
 * - Only load/play background videos when they are close to the viewport.
 * - Pause them again when they leave, to avoid decoding while scrolling elsewhere.
 */
(function () {
  "use strict";

  function setupLazyVideos() {
    var videos = Array.prototype.slice.call(document.querySelectorAll("video[data-lazy-video]"));
    if (!videos.length) return;

    function play(video) {
      if (video.preload === "none") video.preload = "metadata";
      var attempt = video.play();
      if (attempt && typeof attempt.catch === "function") {
        attempt.catch(function () {
          /* autoplay might be blocked; the poster stays visible */
        });
      }
    }

    if (!("IntersectionObserver" in window)) {
      videos.forEach(play);
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) play(entry.target);
        else entry.target.pause();
      });
    }, { rootMargin: "250px 0px", threshold: 0.01 });

    videos.forEach(function (video) {
      observer.observe(video);
    });
  }

  document.addEventListener("DOMContentLoaded", setupLazyVideos);
})();
