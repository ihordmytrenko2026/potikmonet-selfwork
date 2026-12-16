document.addEventListener("DOMContentLoaded", async () => {
  await window.goalsReady;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const slider = document.querySelector(".goals-swiper");

  const initSlider = () => {
    if (typeof window.Swiper !== "function") return;
    const controls = slider.querySelector(".goals-controls");
    const autoplay = slider.querySelector(".goals-autoplay");

    // Start only after the layout and the controls are available.
    const swiper = new window.Swiper(slider, {
      init: false,
      loop: true,
      slidesPerView: 1,
      spaceBetween: 24,
      speed: motion.matches ? 0 : 600,
      autoplay: motion.matches ? false : {
        delay: 3500,
        disableOnInteraction: false,
        pauseOnMouseEnter: true,
      },
      breakpoints: { 768: { slidesPerView: 2 }, 1024: { slidesPerView: 3 } },
      pagination: { el: slider.querySelector(".swiper-pagination"), clickable: true },
      navigation: {
        nextEl: slider.querySelector(".swiper-button-next"),
        prevEl: slider.querySelector(".swiper-button-prev"),
      },
      a11y: {
        prevSlideMessage: "Попередній слайд",
        nextSlideMessage: "Наступний слайд",
        paginationBulletMessage: "Перейти до слайда {{index}}",
        slideLabelMessage: "{{index}} з {{slidesLength}}",
      },
    });
    controls.hidden = false;
    swiper.init();

    if (!motion.matches) {
      autoplay.hidden = false;
      autoplay.addEventListener("click", () => {
        if (swiper.autoplay.running) {
          swiper.autoplay.stop();
          autoplay.textContent = "Відновити автопрокрутку";
        } else {
          swiper.autoplay.start();
          autoplay.textContent = "Призупинити автопрокрутку";
        }
      });
    }
  };

  if (slider) {
    const loadSlider = () => {
      observer?.disconnect();
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/swiper@11.2.10/swiper-bundle.min.js";
      script.addEventListener("load", initSlider, { once: true });
      script.addEventListener("error", () => {
        const fallback = document.createElement("script");
        fallback.src = "assets/vendor/swiper.js";
        fallback.addEventListener("load", initSlider, { once: true });
        document.head.append(fallback);
      }, { once: true });
      document.head.append(script);
    };
    const observer = typeof IntersectionObserver === "function"
      ? new IntersectionObserver(entries => {
          if (entries.some(entry => entry.isIntersecting)) loadSlider();
        }, { rootMargin: "600px" })
      : null;
    if (observer) observer.observe(slider);
    else loadSlider();
  }

  const gallerySelector = "#assets-gallery [data-fancybox='potik-gallery']";
  const gallery = document.querySelector("#assets-gallery");
  if (gallery && document.querySelector(gallerySelector)) {
    const loadGallery = () => {
      observer?.disconnect();
      const stylesheet = document.createElement("link");
      stylesheet.rel = "stylesheet";
      stylesheet.href = "https://cdn.jsdelivr.net/npm/@fancyapps/ui@5.0.36/dist/fancybox/fancybox.css";
      document.head.append(stylesheet);

      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/@fancyapps/ui@5.0.36/dist/fancybox/fancybox.umd.js";
      script.addEventListener("load", () => {
        window.Fancybox?.bind(gallerySelector, {
          Carousel: { transition: motion.matches ? false : "fade" },
          Images: { zoom: !motion.matches, Panzoom: { maxScale: 3 } },
          animated: !motion.matches,
          showClass: motion.matches ? false : "f-fadeIn",
          hideClass: motion.matches ? false : "f-fadeOut",
        });
      }, { once: true });
      document.head.append(script);
    };

    const observer = typeof IntersectionObserver === "function"
      ? new IntersectionObserver(entries => {
          if (entries.some(entry => entry.isIntersecting)) loadGallery();
        }, { rootMargin: "600px" })
      : null;
    if (observer) observer.observe(gallery);
    else loadGallery();
  }

  if (document.querySelector("#typed-text") && !motion.matches && typeof window.Typed === "function") {
    new window.Typed("#typed-text", {
      strings: ["Змоделюй свій бюджет.", "Порівняй три сценарії.", "Заплануй ціль у гривні."],
      typeSpeed: 50,
      backSpeed: 30,
      backDelay: 1200,
      loop: false,
      showCursor: false,
    });
  }
});
