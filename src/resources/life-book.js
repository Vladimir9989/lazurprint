(function () {
    'use strict';

    const gallery = document.querySelector('.lb-hero__media');
    if (!gallery || typeof Swiper !== 'function') return;

    const slider = gallery.querySelector('.lb-hero__slider');
    const controls = gallery.querySelector('.lb-hero__controls');
    const previous = gallery.querySelector('.lb-hero__prev');
    const next = gallery.querySelector('.lb-hero__next');
    const autoplayToggle = gallery.querySelector('.lb-hero__autoplay');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const swiper = new Swiper(slider, {
        loop: true,
        effect: 'fade',
        fadeEffect: { crossFade: true },
        speed: reducedMotion.matches ? 0 : 500,
        autoplay: {
            delay: 4000,
            disableOnInteraction: false,
            pauseOnMouseEnter: true
        },
        navigation: { prevEl: previous, nextEl: next },
        a11y: {
            prevSlideMessage: 'Предыдущее фото',
            nextSlideMessage: 'Следующее фото',
            slideLabelMessage: '{{index}} из {{slidesLength}}'
        }
    });

    function syncAutoplay() {
        autoplayToggle.textContent = swiper.autoplay.running ? 'Пауза' : 'Запустить показ';
        slider.querySelector('.swiper-wrapper').setAttribute('aria-live', swiper.autoplay.running ? 'off' : 'polite');
    }

    swiper.on('autoplayStart autoplayStop', syncAutoplay);
    autoplayToggle.addEventListener('click', function () {
        if (swiper.autoplay.running) swiper.autoplay.stop();
        else swiper.autoplay.start();
    });
    [previous, next].forEach(function (button) {
        button.addEventListener('focus', function () { swiper.autoplay.stop(); });
    });
    reducedMotion.addEventListener('change', function (event) {
        swiper.params.speed = event.matches ? 0 : 500;
        if (event.matches) swiper.autoplay.stop();
    });
    if (reducedMotion.matches) swiper.autoplay.stop();
    syncAutoplay();
    controls.hidden = false;
})();
