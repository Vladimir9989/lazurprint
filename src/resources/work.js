// Блок отзывов (html/reviews.html): слайдер .reviews__list со стрелками и «Читать дальше» у длинных отзывов.
// Полный отзыв открывается карточкой .reviews-pop поверх страницы (position: absolute в body),
// поэтому блоки ниже не сдвигаются. Закрывается «Свернуть», Esc, кликом мимо, листанием слайдера, ресайзом.
// Нужен swiper-bundle.min.js раньше этого файла. Подключать только на страницах с отзывами.
(function () {
    const list = document.querySelector('.reviews__list');
    if (!list) return;

    const cards = Array.prototype.slice.call(list.querySelectorAll('.reviews__card'));
    let pop = null;
    let current = null; // кнопка «Читать дальше», чей отзыв открыт

    // ---------- закрыть / открыть ----------
    function closePop(returnFocus) {
        if (!pop || !current) return;
        const trigger = current;
        current = null;
        trigger.setAttribute('aria-expanded', 'false');
        const hadFocus = pop.contains(document.activeElement);
        pop.classList.remove('is-open');
        if (returnFocus || hadFocus) trigger.focus({ preventScroll: true });
    }

    function placePop(card) {
        const r = card.getBoundingClientRect();
        const docWidth = document.documentElement.clientWidth;
        // карточка у края слайдера может быть видна наполовину — прижимаем всплывашку к экрану
        const left = Math.min(Math.max(r.left, 8), Math.max(8, docWidth - r.width - 8));
        pop.style.left = (left + window.pageXOffset) + 'px';
        pop.style.top = (r.top + window.pageYOffset) + 'px';
        pop.style.width = r.width + 'px';
        pop.style.minHeight = r.height + 'px';
    }

    function openPop(trigger) {
        const card = trigger.closest('.reviews__card');
        if (!card) return;

        if (!pop) {
            pop = document.createElement('div');
            pop.className = 'reviews-pop';
            pop.setAttribute('role', 'region');
            pop.setAttribute('aria-label', 'Отзыв полностью');
            document.body.appendChild(pop);
        }

        if (current) current.setAttribute('aria-expanded', 'false');
        current = trigger;
        trigger.setAttribute('aria-expanded', 'true');

        const head = card.querySelector('.reviews__head');
        const text = card.querySelector('.reviews__text');
        pop.innerHTML = '';
        if (head) pop.appendChild(head.cloneNode(true));
        if (text) {
            const full = text.cloneNode(true);
            full.classList.add('reviews__text--full');
            pop.appendChild(full);
        }
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'reviews__more';
        closeBtn.textContent = 'Свернуть';
        closeBtn.addEventListener('click', function () { closePop(true); });
        pop.appendChild(closeBtn);

        placePop(card);
        // кадр на применение позиции, потом анимация появления
        requestAnimationFrame(function () {
            pop.classList.add('is-open');
            closeBtn.focus({ preventScroll: true });
        });
    }

    // ---------- слайдер ----------
    let swiper = null;
    if (typeof Swiper !== 'undefined') {
        swiper = new Swiper(list, {
            spaceBetween: 20,
            grabCursor: true,
            watchOverflow: true,
            navigation: {
                prevEl: '.reviews__arrow--prev',
                nextEl: '.reviews__arrow--next',
                disabledClass: 'reviews__arrow--disabled',
            },
            breakpoints: {
                1124: { slidesPerView: 4.15 },
                850: { slidesPerView: 3.15 },
                590: { slidesPerView: 2.15 },
                320: { slidesPerView: 1.15 },
            },
        });
        swiper.on('slideChange', function () { closePop(false); });
    }

    // ---------- какие отзывы обрезаны ----------
    function markLong() {
        cards.forEach(function (card) {
            const text = card.querySelector('.reviews__text');
            if (!text) return;
            card.classList.toggle('reviews__card--long', text.scrollHeight > text.clientHeight + 2);
        });
    }
    markLong();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(markLong);

    let resizeTimer = null;
    window.addEventListener('resize', function () {
        closePop(false);
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(markLong, 150);
    });

    // ---------- события ----------
    list.addEventListener('click', function (e) {
        const btn = e.target.closest('.reviews__more');
        if (!btn) return;
        if (current === btn) closePop(true);
        else openPop(btn);
    });

    document.addEventListener('pointerdown', function (e) {
        if (!current || !pop) return;
        if (pop.contains(e.target) || e.target.closest('.reviews__more')) return;
        closePop(false);
    });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && current) closePop(true);
    });
})();
