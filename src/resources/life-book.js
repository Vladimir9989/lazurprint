(function () {
    'use strict';

    const gallery = document.querySelector('.lb-hero__media');
    if (!gallery || typeof Swiper !== 'function') return;

    const slider = gallery.querySelector('.lb-hero__slider');
    const pagination = gallery.querySelector('.lb-hero__pagination');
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
        pagination: {
            el: pagination,
            clickable: true,
            bulletClass: 'lb-hero__dot',
            bulletActiveClass: 'is-active',
            renderBullet: function (index, className) {
                return '<button class="' + className + '" type="button" aria-label="Показать иллюстрацию ' + (index + 1) + '"></button>';
            }
        },
        a11y: {
            slideLabelMessage: '{{index}} из {{slidesLength}}'
        }
    });

    function syncAutoplay() {
        slider.querySelector('.swiper-wrapper').setAttribute('aria-live', swiper.autoplay.running ? 'off' : 'polite');
    }

    swiper.on('autoplayStart autoplayStop', syncAutoplay);
    reducedMotion.addEventListener('change', function (event) {
        swiper.params.speed = event.matches ? 0 : 500;
        if (event.matches) swiper.autoplay.stop();
        else swiper.autoplay.start();
    });
    if (reducedMotion.matches) swiper.autoplay.stop();
    syncAutoplay();
})();
