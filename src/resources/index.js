// Главная страница: слайдеры (hero-баннер, «Наша продукция», дипломы), счётчики цифр, увеличение диплома.
// Нужен swiper-bundle.min.js раньше этого файла.
(function () {
    function initSwiper(selector, options) {
        if (typeof Swiper === 'undefined' || !document.querySelector(selector)) return null;
        return new Swiper(selector, options);
    }

    // Слайдер продукции (блок «Наша продукция»). Подпись справа (заголовок + описание) меняется
    // вместе со слайдом — берём data-title/data-desc с активного слайда. В Swiper 11 loop не клонирует
    // слайды, а переставляет их, поэтому slides[activeIndex] — именно видимый слайд.
    const productsInfoTitle = document.querySelector('.products-showcase__info-title');
    const productsInfoDesc = document.querySelector('.products-showcase__info-desc');
    const productsInfoBlock = document.querySelector('.products-showcase__info');

    function updateProductsInfo(swiper) {
        const activeSlide = swiper.slides[swiper.activeIndex];
        if (!activeSlide || !productsInfoTitle || !productsInfoDesc || !productsInfoBlock) return;

        const title = activeSlide.dataset.title;
        const desc = activeSlide.dataset.desc;
        if (!title && !desc) return;

        productsInfoBlock.classList.add('is-changing');
        setTimeout(function () {
            productsInfoTitle.textContent = title || '';
            productsInfoDesc.textContent = desc || '';
            productsInfoBlock.classList.remove('is-changing');
        }, 200);
    }

    initSwiper('.products-showcase__swiper', {
        slidesPerView: 1,
        loop: true,
        grabCursor: true,
        effect: 'fade',
        fadeEffect: {
            crossFade: true,
        },
        autoplay: {
            delay: 3500,
            disableOnInteraction: false,
        },
        pagination: {
            el: '.swiper-pagination-products',
            dynamicBullets: true,
        },
        on: {
            init: updateProductsInfo,
            slideChange: updateProductsInfo,
        },
    });

    // Hero-баннер
    initSwiper('.hero__banner', {
        autoplay: {
            delay: 4000,
        },
        slidesPerView: 'auto',
        spaceBetween: 20,
        centeredSlides: true,
        loop: true,
        grabCursor: true,
        // Swiper при смене брейкпоинта меняет только указанные в нём параметры, поэтому centeredSlides
        // задан в обоих: иначе после сужения окна ниже 1320px и обратного расширения центровка не возвращалась.
        breakpoints: {
            1320: {
                centeredSlides: true,
            },
            300: {
                centeredSlides: false,
            },
        },
        pagination: {
            el: '.swiper-pagination-banner',
            dynamicBullets: true,
        },
    });

    // Дипломы (куб)
    initSwiper('.benefit__left-cnt', {
        loop: true,
        autoplay: {
            delay: 5000,
        },
        effect: 'cube',
        grabCursor: true,
        cubeEffect: {
            shadow: true,
            slideShadows: true,
            shadowOffset: 20,
            shadowScale: 0.94,
        },
        navigation: {
            nextEl: '.swiper-button-next1',
            prevEl: '.swiper-button-prev1',
        },
    });

    // Счётчики цифр — считают один раз, когда блок .counter впервые появляется на экране, дальше стоят на итоговых числах
    const counter = document.querySelector('.counter');
    const COUNT_TIME = 1500;
    const COUNTERS = [
        // [id, итоговое число, шаг]
        ['out-1', 114, 1],
        ['out-2', 29, 1],
        ['out-3', 98, 1],
        ['out-4', 93, 1],
        ['out-5', 445, 10],
        ['out-6', 104, 1],
    ];
    const running = {}; // id → интервал (защита от второго счёта поверх первого)

    function outNum(id, num, step) {
        const el = document.getElementById(id);
        if (!el) return;
        clearInterval(running[id]);
        let n = 0;
        const t = Math.round(COUNT_TIME / (num / step));
        running[id] = setInterval(function () {
            n = n + step;
            if (n >= num) {
                n = num;
                clearInterval(running[id]);
            }
            el.textContent = n;
        }, t);
    }

    if (counter && 'IntersectionObserver' in window) {
        new IntersectionObserver(function (entries, obs) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    COUNTERS.forEach(function (c) { outNum(c[0], c[1], c[2]); });
                    obs.unobserve(entry.target);
                }
            });
        }, { threshold: [0.5] }).observe(counter);
    } else if (counter) {
        // старый браузер без IntersectionObserver — сразу итоговые числа, а не пустые места
        COUNTERS.forEach(function (c) {
            const el = document.getElementById(c[0]);
            if (el) el.textContent = c[1];
        });
    }

    // Увеличение диплома по клику
    const benefitModal = document.querySelector('.benefit-modal');
    const benefitModalCnt = document.querySelector('.benefit-modal__cnt');
    const benefitModalClose = document.querySelector('.benefit__modal-close');
    if (!benefitModal || !benefitModalCnt) return;

    document.querySelectorAll('.benefit__slide img').forEach(function (img) {
        img.addEventListener('click', function () {
            const big = document.createElement('img');
            big.src = img.src;
            big.alt = img.alt || 'Наши дипломы';
            benefitModalCnt.innerHTML = '';
            benefitModalCnt.appendChild(big);
            benefitModal.classList.add('benefit-modal--active');
        });
    });

    if (benefitModalClose) {
        benefitModalClose.addEventListener('click', function () {
            benefitModal.classList.remove('benefit-modal--active');
        });
    }

    benefitModal.addEventListener('click', function (e) {
        if (e.target === benefitModal) benefitModal.classList.remove('benefit-modal--active');
    });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') benefitModal.classList.remove('benefit-modal--active');
    });
})();

// Блок «Контакты» (.contacts-hub): статус «работаем / не работаем» по времени Екатеринбурга,
// кнопка «Скопировать» у почты, адреса-кнопки переключают карту «Наши офисы» (сама карта — map.js).
(function () {
    const status = document.querySelector('[data-work-status]');
    const statusText = status && status.querySelector('[data-work-status-text]');

    if (status && statusText) {
        // нерабочие праздники с постоянной датой (переносы выходных по годам не учитываем)
        const HOLIDAYS = ['01-01', '01-02', '01-03', '01-04', '01-05', '01-06', '01-07', '01-08',
            '02-23', '03-08', '05-01', '05-09', '06-12', '11-04'];
        const OPEN = 9;
        const CLOSE = 18;
        const DAY_NAMES = ['в воскресенье', 'в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу'];

        const pad = function (n) { return (n < 10 ? '0' : '') + n; };
        // Екатеринбург — UTC+5 без перехода на летнее время: getUTC* этой даты = местное время
        const ekbNow = function () { return new Date(Date.now() + 5 * 3600 * 1000); };
        const isWorkDay = function (d) {
            const wd = d.getUTCDay();
            if (wd === 0 || wd === 6) return false;
            return HOLIDAYS.indexOf(pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate())) === -1;
        };

        const update = function () {
            const now = ekbNow();
            const hours = now.getUTCHours() + now.getUTCMinutes() / 60;

            if (isWorkDay(now) && hours >= OPEN && hours < CLOSE) {
                status.dataset.state = 'open';
                statusText.textContent = 'Сейчас работаем — до 18:00 по Екатеринбургу';
                return;
            }

            // ближайший рабочий день: сегодня (если ещё утро) или следующий
            const next = new Date(now.getTime());
            if (!(isWorkDay(now) && hours < OPEN)) {
                for (let i = 0; i < 20; i++) {
                    next.setUTCDate(next.getUTCDate() + 1);
                    if (isWorkDay(next)) break;
                }
            }
            const startOf = function (d) { return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };
            const diff = Math.round((startOf(next) - startOf(now)) / 86400000);
            const when = diff === 0 ? 'сегодня' : diff === 1 ? 'завтра' : DAY_NAMES[next.getUTCDay()];

            status.dataset.state = 'closed';
            statusText.textContent = 'Сейчас не работаем — откроемся ' + when + ' в 9:00 по Екатеринбургу';
        };

        update();
        setInterval(update, 60 * 1000);
    }

    // «Скопировать» почту
    const copyFallback = function (text) {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        document.body.removeChild(area);
        return ok;
    };

    document.querySelectorAll('[data-copy]').forEach(function (btn) {
        const label = btn.querySelector('[data-copy-text]') || btn;
        const initial = label.textContent;
        let timer = null;

        const show = function (text, done) {
            label.textContent = text;
            btn.classList.toggle('is-done', done);
            clearTimeout(timer);
            timer = setTimeout(function () {
                label.textContent = initial;
                btn.classList.remove('is-done');
            }, 2000);
        };

        btn.addEventListener('click', function () {
            const text = btn.dataset.copy;
            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(text).then(function () {
                    show('Скопировано ✓', true);
                }, function () {
                    const ok = copyFallback(text);
                    show(ok ? 'Скопировано ✓' : 'Не получилось', ok);
                });
            } else {
                const ok = copyFallback(text);
                show(ok ? 'Скопировано ✓' : 'Не получилось', ok);
            }
        });
    });

    // Адрес → выбрать офис на карте и прокрутить к ней
    const mapBlock = document.getElementById('map');
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    document.querySelectorAll('[data-show-office]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            const office = document.querySelector('.offices__item[data-office="' + btn.dataset.showOffice + '"]');
            if (office) office.click();
            if (mapBlock) mapBlock.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
        });
    });
})();
