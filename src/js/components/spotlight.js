// Подсветка карточки за курсором (приём из портфолио vladimirdev.ru): элементам с классом .js-spotlight
// пишет координаты курсора в CSS-переменные --mx/--my. Само пятно рисует миксин spotlight() в _mixin.scss.
// На сенсорных экранах не нужно — там нет наведения.
(function () {
    if (!window.matchMedia || !window.matchMedia('(hover: hover)').matches) return;

    document.addEventListener('pointermove', function (e) {
        const el = e.target && e.target.closest ? e.target.closest('.js-spotlight') : null;
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        el.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
})();
