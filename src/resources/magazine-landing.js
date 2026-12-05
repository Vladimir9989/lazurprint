/*
 * Страница «Именной журнал» (imennoy-zhurnal.html): листалка примера и живая обложка.
 * Обложку рисует MagazinePages (magazine-pages.js + magazine-pages.css) — тот же код, что в печати и анкете.
 * Без скрипта на месте обложки остаётся картинка mz-sample-cover.webp, листалка показывает первый разворот.
 */
(function () {
    'use strict';

    function initFlip() {
        var root = document.querySelector('[data-mz-flip]');
        if (!root) return;
        var imgs = root.querySelectorAll('.mz-flip__view img');
        var p = root.querySelector('[data-mz-p]');
        var t = root.querySelector('[data-mz-t]');
        var prev = root.querySelector('[data-mz-prev]');
        var next = root.querySelector('[data-mz-next]');
        if (!imgs.length || !prev || !next) return;
        var i = 0;

        function show(n) {
            i = (n + imgs.length) % imgs.length;
            for (var k = 0; k < imgs.length; k++) imgs[k].classList.toggle('is-active', k === i);
            if (p) p.textContent = imgs[i].getAttribute('data-p') || '';
            if (t) t.textContent = imgs[i].getAttribute('data-t') || '';
        }

        prev.addEventListener('click', function () { show(i - 1); });
        next.addEventListener('click', function () { show(i + 1); });

        // свайп на телефоне
        var x0 = null;
        var view = root.querySelector('.mz-flip__view');
        if (view) {
            view.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
            view.addEventListener('touchend', function (e) {
                if (x0 === null) return;
                var dx = e.changedTouches[0].clientX - x0;
                if (Math.abs(dx) > 40) show(dx < 0 ? i + 1 : i - 1);
                x0 = null;
            }, { passive: true });
        }
    }

    function initLiveCover() {
        var box = document.querySelector('[data-mz-live]');
        var input = document.getElementById('mz-name');
        if (!box || !input || !window.MagazinePages) return;

        var state = { title: 'МУЖЧИНА ГОДА', sub: 'Наш папа', style: 'gloss' };
        // Тестовый номер; в анкете сюда придут ответы и фото клиента.
        var sample = {
            theme: 'Мужчина года',
            issue: '№ 1 · 2027',
            photos: { cover: 'images/img/magazine/mz-cover-portrait.webp' },
            cover: {
                price: 'Цена: бесценно',
                ann: [
                    { t: 'Главный материал', s: 'что о нём говорят близкие' },
                    { t: 'Тогда и сейчас', s: 'фотохроника — стр. 8' },
                    { t: 'В цифрах', s: 'статистика года — стр. 10' },
                    { t: 'Гороскоп', s: 'шуточный, но точный' }
                ],
                nums: [
                    { n: '30', t: 'лет на одном заводе' },
                    { n: '7 кг', t: 'щука, в которую никто не поверил' },
                    { n: '12', t: 'порций плова из одного казана' },
                    { n: '∞', t: 'починенных соседских кранов' }
                ]
            }
        };

        function render() {
            var name = input.value.trim();
            var d = Object.assign({}, sample, {
                coverTitle: state.title,
                subtitle: state.sub,
                heroName: name || 'Имя героя'
            });
            box.innerHTML = window.MagazinePages.cover(d, { style: state.style, draft: true });
            fit();
        }

        // Полоса 816×1145 с вылетами 11 px: показываем обрезной формат, масштаб по ширине рамки.
        function fit() {
            var sheet = box.querySelector('.mzj-sheet');
            if (!sheet) return;
            var s = box.clientWidth / 794;
            sheet.style.transform = 'translate(' + (-11 * s) + 'px,' + (-11 * s) + 'px) scale(' + s + ')';
        }

        input.addEventListener('input', render);

        var groups = document.querySelectorAll('[data-mz-chips]');
        for (var g = 0; g < groups.length; g++) {
            (function (group) {
                group.addEventListener('click', function (e) {
                    var btn = e.target.closest('.mz-chip');
                    if (!btn) return;
                    var chips = group.querySelectorAll('.mz-chip');
                    for (var k = 0; k < chips.length; k++) {
                        var on = chips[k] === btn;
                        chips[k].classList.toggle('is-on', on);
                        chips[k].setAttribute('aria-pressed', on ? 'true' : 'false');
                    }
                    if (group.getAttribute('data-mz-chips') === 'style') {
                        state.style = btn.getAttribute('data-v');
                    } else {
                        state.title = btn.getAttribute('data-v');
                        state.sub = btn.getAttribute('data-sub') || '';
                    }
                    render();
                });
            })(groups[g]);
        }

        var t;
        window.addEventListener('resize', function () {
            clearTimeout(t);
            t = setTimeout(fit, 100);
        });

        // Рисуем, когда блок близко к экрану: шрифты журнала и портрет не нужны раньше.
        if ('IntersectionObserver' in window) {
            var io = new IntersectionObserver(function (entries) {
                if (entries[0].isIntersecting) {
                    io.disconnect();
                    render();
                }
            }, { rootMargin: '400px' });
            io.observe(box);
        } else {
            render();
        }
    }

    function init() {
        initFlip();
        initLiveCover();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
}());
