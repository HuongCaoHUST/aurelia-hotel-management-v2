const swiper = new Swiper('.swiper', {

  autoplay: {
     delay: 3000,
     disableOnInteraction: false
   },

  // Optional parameters
  direction: 'horizontal',
  loop: true,
  speed: 1200,
  watchSlidesProgress: true,
  parallax: true,

  // If we need pagination
   pagination: {
      el: ".swiper-pagination",
      type: "fraction",
    },

  // Navigation arrows
  navigation: {
    nextEl: '.swiper-button-next',
    prevEl: '.swiper-button-prev',
  },

});

// Pause the hero autoplay while it is off-screen to avoid continuous repaints
// during page scrolling.
const heroSection = document.querySelector('#section-intro');
if (heroSection && swiper.autoplay && 'IntersectionObserver' in window) {
  new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) swiper.autoplay.start();
      else swiper.autoplay.stop();
    });
  }, { threshold: 0.01 }).observe(heroSection);
}