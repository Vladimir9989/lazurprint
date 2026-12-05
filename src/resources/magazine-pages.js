/*
 * Полосы «Именного журнала» — разметка из данных героя.
 * Один код для страницы услуги (живая обложка), анкеты (превью) и печати (tools/magazine-build.js).
 * Стили — magazine-pages.css (префикс .mzj-). Макет — qa/reports/026, docs/magazine/design/.
 *
 *   MagazinePages.cover(d, { style, draft, guides })   → '<div class="mzj-sheet …">…</div>'
 *   MagazinePages.reklama(d) / contents(d, { map }) / editor(d) / dossier(d) / blizkie(d) / togda(d) / cifry(d)
 *     / hobby(d) / family(d) / wishes(d) / diploma(d) / back(d) / work / style / kitchen / quiz / horoscope
 *   o.page — номер полосы (иначе по карте на 16); o.spread — хобби и пожелания разворотом (номер на 24);
 *   o.ad — какая по счёту реклама (d.reklama, d.reklama2, d.reklama3)
 *   MagazinePages.fitTitle(title) → { lines, px, pxRetro }
 *
 * Данные d: см. tools/magazine/sample-hero.json. Тексты экранируются, HTML из данных не вставляется.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.MagazinePages = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    // Герои (отчёт 027): класс приёмов на корне полосы и ширина букв шрифта для подбора кегля.
    // titleK — заголовок обложки (по самому длинному слову), nameK — имя. Палитра и шрифты — в magazine-pages.css.
    var HEROES = {
        papa: { titleK: 0.8, nameK: 0.5 },
        mama: { titleK: 0.8, nameK: 0.42 },
        babushka: { titleK: 0.92, nameK: 0.44 },
        dedushka: { titleK: 0.78, nameK: 0.64 }
    };
    function hero(d) { return d && HEROES[d.hero] ? d.hero : 'papa'; }

    // Название: каждое слово — строка; кегль по самому длинному слову (правило из макета).
    function fitTitle(title, k) {
        k = k || 0.8;
        var words = String(title || '').toUpperCase().split(/\s+/).filter(Boolean);
        var longest = Math.max.apply(null, words.map(function (w) { return w.length; }).concat([4]));
        return {
            words: words,
            lines: words.join('\n'),
            px: Math.min(172, Math.floor(718 / (longest * k))),
            pxRetro: Math.min(140, Math.floor(676 / (longest * k * 1.075)))
        };
    }

    function namePx(name, width, max, k) {
        return Math.min(max, Math.floor(width / (Math.max(String(name || '').length, 6) * (k || 0.5))));
    }

    // Заглушка QR 21×21 с тремя «глазками» (настоящий QR на видеопоздравление — на этапе анкеты).
    var qrCache = {};
    function qrSvg(color) {
        if (qrCache[color]) return qrCache[color];
        var d = '', seed = 7;
        for (var y = 0; y < 21; y++) {
            for (var x = 0; x < 21; x++) {
                var on, fx = x >= 14 ? 14 : 0, fy = y >= 14 ? 14 : 0;
                var inF = (x < 7 && y < 7) || (x >= 14 && y < 7) || (x < 7 && y >= 14);
                if (inF) {
                    var dx = x - fx, dy = y - fy;
                    on = dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
                } else {
                    seed = (seed * 1103515245 + 12345) % 2147483648;
                    on = (seed >> 8) % 2 === 0;
                }
                if (on) d += 'M' + x + ' ' + y + 'h1v1h-1z';
            }
        }
        qrCache[color] = '<svg viewBox="0 0 21 21" aria-hidden="true" shape-rendering="crispEdges"><path fill="' + color + '" d="' + d + '"/></svg>';
        return qrCache[color];
    }

    function guides(on, spread) {
        if (!on) return '';
        var s = '<div class="mzj-g-trim"></div>';
        if (spread) {
            s += '<div class="mzj-abs" style="left:805px;top:0;bottom:0;border-left:1px dashed #ff2d95;z-index:50"></div>'
                + '<div class="mzj-abs" style="left:49px;top:49px;width:718px;height:1047px;border:1px solid rgba(0,160,255,.75);z-index:50"></div>'
                + '<div class="mzj-abs" style="left:843px;top:49px;width:718px;height:1047px;border:1px solid rgba(0,160,255,.75);z-index:50"></div>';
        } else {
            s += '<div class="mzj-g-safe"></div>';
        }
        return s;
    }

    function folio(d, n) {
        return esc(n + ' · ' + (d.theme || '') + ' · ' + (d.issue || ''));
    }
    function folioR(d, n) {
        return esc((d.theme || '') + ' · ' + (d.issue || '') + ' · ' + n);
    }

    function img(src, cls, extra) {
        if (!src) return '';
        return '<img class="' + cls + '" src="' + esc(src) + '" alt=""' + (extra || '') + '>';
    }

    // ---------- Обложка ----------
    function cover(d, o) {
        o = o || {};
        var style = o.style || d.coverStyle || 'gloss';
        var hk = HEROES[hero(d)];
        var t = fitTitle(d.coverTitle, hk.titleK);
        var name = d.heroName || '';
        var nk = hk.nameK;
        var c = d.cover || {};
        // штамп-бейдж (звание или главное достижение, до 20 знаков; перенос строки — «\n»)
        var badge = c.badge ? '<div class="mzj-badge"><span>' + esc(c.badge) + '</span></div>' : '';
        var annL = (c.ann || []).slice(0, 2), annR = (c.ann || []).slice(2, 4);
        var h = '<div class="mzj-sheet mzj-cover mzj-cover--' + style + (o.guides ? ' mzj-guides' : '') + '">';

        if (style === 'business') {
            h += '<div class="mzj-panel"></div>'
                + img(d.photos && d.photos.cover, 'mzj-photo')
                + '<div class="mzj-strip mzj-k"><span>' + esc(d.issue) + '</span><span>' + esc(c.price || 'Цена: бесценно') + '</span></div>'
                + '<div class="mzj-ctitle mzj-title" style="font-size:' + t.px + 'px">' + esc(t.lines) + '</div>'
                + '<div class="mzj-nums">' + (c.nums || []).slice(0, 4).map(function (a) {
                    return '<div class="mzj-num"><div class="mzj-num-n">' + esc(a.n) + '</div><div class="mzj-num-t">' + esc(a.t) + '</div></div>';
                }).join('') + '</div>'
                + '<div class="mzj-bar"></div>'
                + '<div class="mzj-namebox"><div class="mzj-sub mzj-k">' + esc(d.subtitle) + '</div>'
                + '<div class="mzj-name" style="font-size:' + namePx(name, 600, 54, nk) + 'px">' + esc(name) + '</div></div>'
                + '<div class="mzj-qrbox"><span class="mzj-qr">' + qrSvg('#111111') + '</span></div>'
                + '<div class="mzj-imprint mzj-k">Типография «Лазурь»</div>';
        } else if (style === 'retro') {
            h += '<div class="mzj-frame"></div>'
                + '<div class="mzj-strip mzj-k"><span>Семейное издание</span><span>★ ' + esc(d.issue) + ' ★</span><span>Выходит раз в жизнь</span></div>'
                + '<div class="mzj-ctitle mzj-title" style="font-size:' + t.pxRetro + 'px">' + esc(t.lines) + '</div>'
                + '<div class="mzj-arch">' + img(d.photos && d.photos.cover, '') + '</div>'
                + annBlock(annL, 'l', true) + annBlock(annR, 'r', true)
                + '<div class="mzj-stamp"><span class="mzj-k" style="font-size:11px">Цена</span><b>бесценно</b></div>'
                + '<div class="mzj-namebox"><div class="mzj-sub mzj-k">— ' + esc(d.subtitle) + ' —</div>'
                + '<div class="mzj-name" style="font-size:' + namePx(name, 660, 50, nk) + 'px">' + esc(name) + '</div></div>'
                + '<div class="mzj-qrbox"><span class="mzj-qr">' + qrSvg('#3B2A1E') + '</span></div>'
                + '<div class="mzj-imprint mzj-k">Отпечатано в типографии «Лазурь»</div>';
        } else {
            h += img(d.photos && d.photos.cover, 'mzj-photo')
                + '<div class="mzj-vign"></div><div class="mzj-topshade"></div>'
                + '<div class="mzj-strip mzj-k"><span>' + esc(d.issue) + '</span><span>Семейное издание</span><span>' + esc(c.price || 'Цена: бесценно') + '</span></div>'
                + '<div class="mzj-ctitle mzj-title" style="font-size:' + t.px + 'px">' + esc(t.lines) + '</div>'
                + '<div class="mzj-botshade"></div>'
                + annBlock(annL, 'l', false) + annBlock(annR, 'r', false)
                + '<div class="mzj-namebox"><span class="mzj-sub mzj-k">' + esc(d.subtitle) + '</span>'
                + '<div class="mzj-name" style="font-size:' + namePx(name, 620, 64, nk) + 'px">' + esc(name) + '</div></div>'
                + '<div class="mzj-imprint mzj-k">Типография «Лазурь» · печать от 1 экземпляра</div>'
                + '<div class="mzj-qrbox"><span class="mzj-qr">' + qrSvg('#111111') + '</span><div class="mzj-qrlabel mzj-k">видео</div></div>';
        }
        h += badge;
        if (o.draft) {
            h += '<div class="mzj-draft-mark">ЧЕРНОВИК</div><div class="mzj-draft-badge mzj-k">Ваша обложка — черновик</div>';
        }
        return h + guides(o.guides, false) + '</div>';
    }

    function annBlock(list, side, retro) {
        return '<div class="mzj-ann mzj-ann--' + side + '">' + list.map(function (a) {
            return '<div>' + (retro ? '<div class="mzj-star">✦</div>' : '<div class="mzj-ann-bar"></div>')
                + '<div class="mzj-ann-t">' + esc(a.t) + '</div><div class="mzj-ann-s">' + esc(a.s) + '</div></div>';
        }).join('') + '</div>';
    }

    // ---------- Полоса 2: «Реклама» ----------
    function reklama(d, o) {
        o = o || {};
        var r = (o.ad > 1 ? d['reklama' + o.ad] : d.reklama) || {};
        var brandPx = Math.min(118, Math.floor(718 / (Math.max(String(r.brand || '').length, 6) * 0.5)));
        return '<div class="mzj-sheet mzj-reklama' + (r.palette ? ' mzj-reklama--' + esc(r.palette) : '') + (o.guides ? ' mzj-guides' : '') + '">'
            + '<div class="mzj-rays"></div>'
            + img(r.photo, 'mzj-photo')
            + '<div class="mzj-adtag mzj-k">Реклама</div>'
            + '<div class="mzj-new mzj-k">' + esc(r.kicker || 'Новинка сезона') + '</div>'
            + '<div class="mzj-head"><div class="mzj-brand" style="font-size:' + brandPx + 'px">' + esc(r.brand) + '</div>'
            + '<div class="mzj-claim">' + esc(r.claim) + '</div></div>'
            + '<div class="mzj-feats">' + (r.feats || []).slice(0, 3).map(function (f) {
                return '<div><div class="mzj-feat-n">' + esc(f.n) + '</div><div class="mzj-feat-t">' + esc(f.t) + '</div></div>';
            }).join('') + '</div>'
            + '<div class="mzj-bottom"><div class="mzj-cta">' + esc(r.cta) + '</div><div class="mzj-fine">' + esc(r.fine) + '</div></div>'
            + '<div class="mzj-folio"><span>' + esc(o.page || r.page || 2) + '</span><span>' + esc(d.theme + ' · ' + d.issue) + '</span></div>'
            + guides(o.guides, false) + '</div>';
    }

    // ---------- Полосы 6–7: «О нём говорят близкие» ----------
    function blizkie(d, o) {
        o = o || {};
        var b = d.blizkie || {};
        var reps = (b.replicas || []).slice(0, 6);
        var head = b.headline || '';
        var len = head.length;
        var headPx = len <= 28 ? 64 : len <= 48 ? 54 : len <= 70 ? 44 : 36;
        var rep = function (r) {
            return '<div class="mzj-rep"><p class="mzj-body">' + esc(r.text) + '</p>'
                + '<div class="mzj-rep-who"><span class="mzj-k">' + esc(r.who) + '</span><i> · ' + esc(r.rel) + '</i></div></div>';
        };
        var showSmall = reps.length <= 4 && b.smallPhoto;
        return '<div class="mzj-spread mzj-blizkie' + (o.guides ? ' mzj-guides' : '') + '">'
            + '<div class="mzj-left">' + img(b.photo, 'mzj-img')
            + '<div class="mzj-leftshade"></div>'
            + '<div class="mzj-lefttag mzj-k">Главный материал</div>'
            + '<div class="mzj-leftq"><div class="mzj-leftq-t">«' + esc(b.portraitQuote) + '»</div>'
            + '<div class="mzj-leftq-c">' + esc(b.photoCaption) + '</div></div>'
            + '<div class="mzj-leftfolio mzj-folio" style="color:#fff">' + folio(d, o.page || 6) + '</div></div>'
            + '<div class="mzj-right">'
            + '<div class="mzj-rubric"><span class="mzj-k mzj-red">' + esc(b.rubric || 'О нём говорят близкие') + '</span><span class="mzj-line"></span></div>'
            + '<h1 class="mzj-h1" style="font-size:' + headPx + 'px">' + esc(head) + '</h1>'
            + '<p class="mzj-lead">' + esc(b.lead) + '</p>'
            + '<div class="mzj-rule3"></div>'
            + '<div class="mzj-reps mzj-reps--a">' + reps.slice(0, 2).map(rep).join('') + '</div>'
            + '<blockquote class="mzj-pull"><span class="mzj-pull-q">«</span><span class="mzj-pull-t">' + esc(b.pull) + '</span></blockquote>'
            + '<div class="mzj-reps mzj-reps--b">' + reps.slice(2).map(rep).join('') + '</div>'
            + (showSmall ? '<figure class="mzj-small"><img src="' + esc(b.smallPhoto) + '" alt=""><figcaption>' + esc(b.smallCaption) + '</figcaption></figure>' : '')
            + '<div class="mzj-rightfolio mzj-folio">' + folioR(d, o.page ? o.page + 1 : 7) + '</div>'
            + '</div>'
            + guides(o.guides, true) + '</div>';
    }

    // ---------- Полосы 8–9: «Тогда и сейчас» (3 пары; места из макета) ----------
    var TOGDA_SLOTS = [
        { then: 'left:0;top:300px;width:330px;transform:rotate(-3deg)', thenH: 440, tapeRot: 4,
            now: 'right:0;top:330px;width:350px', nowH: 500 },
        { then: 'left:6px;top:22px;width:340px;transform:rotate(2.5deg)', thenH: 226, tapeRot: -3,
            now: 'right:0;top:70px;width:350px', nowH: 234 },
        { then: 'left:0;top:40px;width:290px;transform:rotate(-2deg)', thenH: 266, tapeRot: 2,
            now: 'right:0;top:34px;width:400px', nowH: 266 }
    ];
    function pairHtml(p, s) {
        return '<div class="mzj-old" style="' + s.then + '"><div class="mzj-tape" style="transform:rotate(' + s.tapeRot + 'deg)"></div>'
            + '<img class="mzj-pimg" src="' + esc(p.then.photo) + '" alt="" style="height:' + s.thenH + 'px">'
            + '<div class="mzj-cap">' + esc(p.then.cap) + '</div>'
            + '<span class="mzj-yr mzj-yr--then">' + esc(p.then.year) + '</span></div>'
            + '<div class="mzj-now" style="' + s.now + '">'
            + '<img class="mzj-pimg" src="' + esc(p.now.photo) + '" alt="" style="height:' + s.nowH + 'px">'
            + '<span class="mzj-yr mzj-yr--now">' + esc(p.now.year) + '</span>'
            + '<div class="mzj-cap">' + esc(p.now.cap) + '</div></div>';
    }
    function togda(d, o) {
        o = o || {};
        var t = d.togda || {};
        var pairs = (t.pairs || []).slice(0, 3);
        var h = '<div class="mzj-spread mzj-togda' + (o.guides ? ' mzj-guides' : '') + '">'
            + '<div class="mzj-pageL">'
            + '<div class="mzj-rubric"><span class="mzj-k mzj-red">Тогда и сейчас</span><span class="mzj-line"></span><span class="mzj-k">Фотохроника</span></div>'
            + '<h1 class="mzj-h1" style="font-size:66px;line-height:.98">' + esc(t.headline) + '<br><i>' + esc(t.headline2) + '</i></h1>'
            + '<p class="mzj-body" style="margin-top:14px;max-width:520px">' + esc(t.lead) + '</p>'
            + (pairs[0] ? pairHtml(pairs[0], TOGDA_SLOTS[0]) : '')
            + '<div class="mzj-folio mzj-abs" style="left:0;bottom:3px">' + folio(d, o.page || 8) + '</div>'
            + '</div>'
            + '<div class="mzj-pageR">'
            + '<div class="mzj-pair" style="height:430px">' + (pairs[1] ? pairHtml(pairs[1], TOGDA_SLOTS[1]) : '') + '</div>'
            + '<div class="mzj-sep"></div>'
            + '<div class="mzj-pair" style="height:440px">' + (pairs[2] ? pairHtml(pairs[2], TOGDA_SLOTS[2]) : '') + '</div>'
            + '<div class="mzj-same"><span class="mzj-k">Не изменилось</span><span class="mzj-body">' + esc(t.same) + '</span></div>'
            + '<div class="mzj-folio mzj-abs" style="right:0;bottom:3px">' + folioR(d, o.page ? o.page + 1 : 9) + '</div>'
            + '</div>';
        return h + guides(o.guides, true) + '</div>';
    }

    // ---------- Полоса 10: «В цифрах» ----------
    function cifry(d, o) {
        o = o || {};
        var c = d.cifry || {};
        return '<div class="mzj-sheet mzj-cifry' + (o.guides ? ' mzj-guides' : '') + '"><div class="mzj-in">'
            + '<div class="mzj-rubric"><span class="mzj-k">В цифрах</span><span class="mzj-line"></span><span class="mzj-k">Статистика года</span></div>'
            + '<h1 class="mzj-h1">' + esc(c.headline) + '<br><i>в цифрах</i></h1>'
            + '<p class="mzj-lead">' + esc(c.lead) + '</p>'
            + '<div class="mzj-facts">' + (c.facts || []).slice(0, 8).map(function (f) {
                var n = String(f.n), px = n.length <= 2 ? 104 : n.length <= 4 ? 88 : n.length <= 6 ? 72 : 58;
                return '<div class="mzj-fact"><div class="mzj-fact-n" style="font-size:' + px + 'px">' + esc(n) + '</div>'
                    + '<div class="mzj-fact-t">' + esc(f.t) + '</div></div>';
            }).join('') + '</div>'
            + '<div class="mzj-folio">' + folio(d, o.page || 10) + '</div>'
            + '</div>' + guides(o.guides, false) + '</div>';
    }

    // ---------- Вспомогательное для полос 3–5, 11–16 ----------
    // Карта номера на 16 полос по умолчанию (как pageMaps["16"] в magazine-data.json).
    var MAP16 = [
        { pages: [1], rubric: 'cover' }, { pages: [2], rubric: 'ad' }, { pages: [3], rubric: 'contents' },
        { pages: [4], rubric: 'editor' }, { pages: [5], rubric: 'dossier' }, { pages: [6, 7], rubric: 'talk' },
        { pages: [8, 9], rubric: 'then_now' }, { pages: [10], rubric: 'numbers' }, { pages: [11], rubric: 'hobby' },
        { pages: [12, 13], rubric: 'family' }, { pages: [14], rubric: 'wishes' }, { pages: [15], rubric: 'diploma' },
        { pages: [16], rubric: 'back' }
    ];
    // Рубрика карты → ключ данных героя
    var DATA_KEY = { ad: 'reklama', talk: 'blizkie', then_now: 'togda', numbers: 'cifry' };
    var TOC_TITLE = {
        editor: 'Письмо редактора', dossier: 'Досье', talk: 'Говорят близкие', then_now: 'Тогда и сейчас',
        numbers: 'В цифрах', hobby: 'Хобби', family: 'Семья', wishes: 'Пожелания', diploma: 'Диплом',
        work: 'Профессионал года', style: 'Стиль', kitchen: 'Кухня', quiz: 'Тест', horoscope: 'Гороскоп',
        stories: 'Истории', friends: 'Друзья', photos2: 'Фотоальбом', crossword: 'Кроссворд', back: 'Последняя страница'
    };

    function pageOf(o, rubric, i) {
        if (o && o.page) return o.page;
        for (var k = 0; k < MAP16.length; k++) if (MAP16[k].rubric === rubric) return MAP16[k].pages[i || 0];
        return '';
    }

    // Кегль по длине текста: steps = [[до_символов, px], …], последний — минимум
    function pxBy(len, steps) {
        for (var i = 0; i < steps.length; i++) if (len <= steps[i][0]) return steps[i][1];
        return steps[steps.length - 1][1];
    }
    function totalLen(list, key) {
        return (list || []).reduce(function (s, x) { return s + String((key ? x[key] : x) || '').length; }, 0);
    }
    function paras(list, cls) {
        return (list || []).map(function (p) { return '<p class="' + (cls || 'mzj-body') + '">' + esc(p) + '</p>'; }).join('');
    }

    // Штрихкод-украшение (не настоящий EAN), полосы из строки
    function barcodeSvg(str) {
        var x = 0, d = '', s = String(str || 'lazur'), seed = 0;
        for (var i = 0; i < s.length; i++) seed = (seed * 31 + s.charCodeAt(i)) % 2147483648;
        d += 'M0 0h2v60h-2zM4 0h2v60h-2z'; x = 8;
        while (x < 150) {
            seed = (seed * 1103515245 + 12345) % 2147483648;
            var w = 1 + ((seed >> 9) % 3), gap = 1 + ((seed >> 13) % 3);
            d += 'M' + x + ' 0h' + w + 'v54h-' + w + 'z';
            x += w + gap;
        }
        d += 'M' + x + ' 0h2v60h-2zM' + (x + 4) + ' 0h2v60h-2z';
        return '<svg viewBox="0 0 ' + (x + 6) + ' 60" preserveAspectRatio="none" aria-hidden="true"><path fill="#111" d="' + d + '"/></svg>';
    }

    // ---------- Полоса 3: «Содержание» + «Редакция» ----------
    function contents(d, o) {
        o = o || {};
        var c = d.contents || {};
        var map = o.map || MAP16;
        var items = [];
        map.forEach(function (m) {
            if (m.rubric === 'cover' || m.rubric === 'ad' || m.rubric === 'contents') return;
            var dd = d[DATA_KEY[m.rubric] || m.rubric] || {};
            var title = (c.titles && c.titles[m.rubric]) || (m.rubric === 'talk' && dd.rubric) || TOC_TITLE[m.rubric] || m.rubric;
            items.push({ p: m.pages[0], t: title, s: dd.toc || dd.headline || '' });
        });
        var dense = items.length > 11;
        var feat = c.feature || {};
        return '<div class="mzj-sheet mzj-contents' + (dense ? ' mzj-contents--dense' : '') + (o.guides ? ' mzj-guides' : '') + '"><div class="mzj-in">'
            + '<div class="mzj-rubric"><span class="mzj-k mzj-red">В номере</span><span class="mzj-line"></span><span class="mzj-k">' + esc(d.issue) + '</span></div>'
            + '<h1 class="mzj-h1">Содержание</h1>'
            + '<div class="mzj-cols"><ol class="mzj-toc">' + items.map(function (it) {
                return '<li><span class="mzj-toc-n">' + esc(it.p) + '</span><span class="mzj-toc-b"><span class="mzj-toc-t">' + esc(it.t) + '</span>'
                    + (it.s ? '<span class="mzj-toc-s">' + esc(it.s) + '</span>' : '') + '</span></li>';
            }).join('') + '</ol>'
            + '<aside class="mzj-side">'
            + (feat.photo ? '<figure class="mzj-feat"><img src="' + esc(feat.photo) + '" alt=""><span class="mzj-feat-p">' + esc(feat.page) + '</span>'
                + '<figcaption>' + esc(feat.caption) + '</figcaption></figure>' : '')
            + '<div class="mzj-mast"><div class="mzj-mast-h mzj-k">Редакция</div>' + (c.masthead || []).map(function (m) {
                return '<div class="mzj-mast-r"><div class="mzj-mast-k mzj-k">' + esc(m.role) + '</div><div class="mzj-mast-v">' + esc(m.names) + '</div></div>';
            }).join('') + '</div></aside></div>'
            + '<div class="mzj-folio">' + folio(d, pageOf(o, 'contents')) + '</div>'
            + '</div>' + guides(o.guides, false) + '</div>';
    }

    // ---------- Полоса 4: «Письмо редактора» ----------
    function editor(d, o) {
        o = o || {};
        var e = d.editor || {};
        var len = totalLen(e.letter);
        var bodyPx = pxBy(len, [[700, 22], [900, 19.5], [1200, 17], [1500, 15.5], [99999, 14]]);
        return '<div class="mzj-sheet mzj-editor' + (o.guides ? ' mzj-guides' : '') + '"><div class="mzj-in">'
            + '<div class="mzj-rubric"><span class="mzj-k mzj-red">Письмо редактора</span><span class="mzj-line"></span></div>'
            + '<h1 class="mzj-h1" style="font-size:' + pxBy(String(e.headline || '').length, [[16, 82], [26, 66], [40, 54], [999, 44]]) + 'px">' + esc(e.headline) + '</h1>'
            + '<div class="mzj-ed-grid">'
            + '<div class="mzj-letter" style="font-size:' + bodyPx + 'px">' + paras(e.letter, 'mzj-ed-p')
            + (e.ps ? '<p class="mzj-ed-p mzj-ed-ps"><b>P.S.</b> ' + esc(e.ps) + '</p>' : '')
            + '<div class="mzj-sign"><div class="mzj-sign-n">' + esc(e.sign) + '</div><div class="mzj-k mzj-sign-r">' + esc(e.signRole) + '</div></div>'
            + '</div>'
            + '<figure class="mzj-ed-photo">' + img(e.photo, '') + '<figcaption>' + esc(e.photoCaption) + '</figcaption></figure>'
            + '</div>'
            + '<div class="mzj-folio">' + folio(d, pageOf(o, 'editor')) + '</div>'
            + '</div>' + guides(o.guides, false) + '</div>';
    }

    // ---------- Полоса 5: «Досье» ----------
    function dossier(d, o) {
        o = o || {};
        var s = d.dossier || {};
        var fields = (s.fields || []).slice(0, 8);
        var vPx = pxBy(totalLen(fields, 'v'), [[260, 19], [380, 17], [520, 15.5], [99999, 14]]);
        return '<div class="mzj-sheet mzj-dossier' + (o.guides ? ' mzj-guides' : '') + '">'
            + '<div class="mzj-folder"><div class="mzj-tab mzj-k">Дело № ' + esc(s.caseNo || '1') + '</div>'
            + '<div class="mzj-card">'
            + '<div class="mzj-rubric"><span class="mzj-k mzj-red">Досье</span><span class="mzj-line"></span><span class="mzj-k">' + esc(d.theme) + '</span></div>'
            + '<div class="mzj-ds-top">'
            + '<div class="mzj-ds-photo"><div class="mzj-clip"></div>' + img(s.photo, '') + '</div>'
            + '<div class="mzj-ds-id">'
            + '<div class="mzj-k mzj-ds-lbl">Объект наблюдения</div>'
            + '<div class="mzj-ds-name">' + esc(s.fullName || d.heroName) + '</div>'
            + '<div class="mzj-k mzj-ds-lbl">Позывной в семье</div><div class="mzj-ds-alias">' + esc(s.alias || d.subtitle) + '</div>'
            + '<div class="mzj-k mzj-ds-lbl">Характер, по данным семьи</div>'
            + '<div class="mzj-words">' + (s.words || []).slice(0, 3).map(function (w, i) {
                return '<span class="mzj-word" style="transform:rotate(' + [-3, 2, -1.5][i] + 'deg)">' + esc(w) + '</span>';
            }).join('') + '</div>'
            + '</div></div>'
            + '<dl class="mzj-fields" style="font-size:' + vPx + 'px">' + fields.map(function (f) {
                return '<div class="mzj-field"><dt class="mzj-k">' + esc(f.k) + '</dt><dd>' + esc(f.v) + '</dd></div>';
            }).join('') + '</dl>'
            + (s.phrase ? '<div class="mzj-ds-phrase"><span class="mzj-k">Фирменная фраза</span><span class="mzj-ds-q">«' + esc(s.phrase) + '»</span></div>' : '')
            + '<div class="mzj-stamp-ds mzj-k">' + esc(s.stamp || 'Совершенно несекретно') + '</div>'
            + '</div></div>'
            + '<div class="mzj-folio mzj-ds-folio">' + folio(d, pageOf(o, 'dossier')) + '</div>'
            + guides(o.guides, false) + '</div>';
    }

    // ---------- «Хобби»: полоса 11 (номер на 16) или разворот 12–13 (o.spread) ----------
    function hobby(d, o) {
        o = o || {};
        var h = d.hobby || {};
        var r = h.record || {};
        var rec = r.n ? '<div class="mzj-record"><div class="mzj-k">' + esc(r.label || 'Рекорд') + '</div><div class="mzj-record-n">' + esc(r.n) + '</div><div class="mzj-record-t">' + esc(r.t) + '</div></div>' : '';
        var photo = '<div class="mzj-hb-photo">' + img(h.photo, 'mzj-img') + '<div class="mzj-hb-shade"></div>'
            + '<div class="mzj-hb-tag mzj-k">Хобби · ' + esc(h.kicker) + '</div>'
            + '<div class="mzj-hb-cap">' + esc(h.caption) + '</div></div>';
        var head = '<h1 class="mzj-h1" style="font-size:' + pxBy(String(h.headline || '').length, o.spread ? [[22, 72], [36, 60], [999, 48]] : [[22, 58], [36, 48], [999, 40]]) + 'px">' + esc(h.headline) + '</h1>'
            + '<p class="mzj-lead">' + esc(h.lead) + '</p>';
        if (o.spread) {
            var pL = o.page, pR = o.page + 1;
            var tips = (h.tips || []).slice(0, 6);
            return '<div class="mzj-spread mzj-hobby mzj-hobby--spread' + (o.guides ? ' mzj-guides' : '') + '">'
                + photo + rec
                + '<div class="mzj-hb-left">' + head
                + '<div class="mzj-folio mzj-abs" style="left:0;bottom:3px">' + esc(pL + ' · ' + d.theme + ' · ' + d.issue) + '</div></div>'
                + '<div class="mzj-pageR">'
                + '<div class="mzj-rubric"><span class="mzj-k mzj-red">Хобби</span><span class="mzj-line"></span><span class="mzj-k">' + esc(h.kicker) + '</span></div>'
                + '<div class="mzj-text mzj-drop" style="font-size:' + pxBy(totalLen(h.story), [[1100, 17.5], [1500, 16], [1900, 15], [99999, 14]]) + 'px">' + paras(h.story, 'mzj-tp') + '</div>'
                + '<div class="mzj-hb-low">'
                + (h.photo2 ? '<figure class="mzj-hb-p2">' + img(h.photo2, '') + '<figcaption>' + esc(h.caption2) + '</figcaption></figure>' : '')
                + (tips.length ? '<div class="mzj-tips"><div class="mzj-k mzj-tips-h">' + esc(h.tipsTitle || 'Правила мастера') + '</div><ol>'
                    + tips.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol></div>' : '')
                + '</div>'
                + '<div class="mzj-folio mzj-fm-folio">' + esc(d.theme + ' · ' + d.issue + ' · ' + pR) + '</div>'
                + '</div>' + guides(o.guides, true) + '</div>';
        }
        return '<div class="mzj-sheet mzj-hobby' + (o.guides ? ' mzj-guides' : '') + '">'
            + photo + rec
            + '<div class="mzj-in">' + head
            + '<div class="mzj-text mzj-drop" style="font-size:' + pxBy(totalLen((h.story || []).slice(0, 3)), [[700, 16.5], [950, 15], [1200, 14], [99999, 13]]) + 'px">' + paras((h.story || []).slice(0, 3), 'mzj-tp') + '</div>'
            + '<div class="mzj-folio">' + folio(d, pageOf(o, 'hobby')) + '</div>'
            + '</div>' + guides(o.guides, false) + '</div>';
    }

    // ---------- Полосы 12–13: «Семья» ----------
    function family(d, o) {
        o = o || {};
        var f = d.family || {};
        var mem = (f.members || []).slice(0, 8);
        var tr = f.tradition || {};
        var pL = o.page || pageOf(o, 'family', 0), pR = o.page ? o.page + 1 : pageOf(o, 'family', 1);
        return '<div class="mzj-spread mzj-family' + (o.guides ? ' mzj-guides' : '') + '">'
            + '<div class="mzj-pageL">'
            + '<div class="mzj-rubric"><span class="mzj-k mzj-red">Семья</span><span class="mzj-line"></span><span class="mzj-k">Главный материал номера</span></div>'
            + '<h1 class="mzj-h1" style="font-size:' + pxBy(String(f.headline || '').length, [[20, 76], [32, 62], [999, 50]]) + 'px">' + esc(f.headline) + '</h1>'
            + '<p class="mzj-lead">' + esc(f.lead) + '</p>'
            + '<div class="mzj-folio mzj-abs" style="left:0;bottom:3px">' + esc(pL + ' · ' + d.theme + ' · ' + d.issue) + '</div>'
            + '</div>'
            + '<figure class="mzj-fm-photo">' + img(f.photo, 'mzj-img') + '<figcaption>' + esc(f.caption) + '</figcaption></figure>'
            + '<div class="mzj-pageR">'
            + '<div class="mzj-rubric"><span class="mzj-k">' + esc(f.rosterTitle || 'Состав бригады') + '</span><span class="mzj-line"></span></div>'
            + '<div class="mzj-roster' + (mem.length > 6 ? ' mzj-roster--8' : '') + '">' + mem.map(function (m) {
                return '<div class="mzj-mem"><div class="mzj-mem-i">' + esc(String(m.name || '?').charAt(0)) + '</div><div>'
                    + '<div class="mzj-mem-n">' + esc(m.name) + '</div><div class="mzj-k mzj-mem-r">' + esc(m.rel) + '</div>'
                    + (m.note ? '<div class="mzj-mem-t">' + esc(m.note) + '</div>' : '') + '</div></div>';
            }).join('') + '</div>'
            + '<div class="mzj-trad"><div class="mzj-k mzj-trad-k">' + esc(tr.title || 'Семейная традиция') + '</div>'
            + '<div class="mzj-trad-t">' + esc(tr.text) + '</div>'
            + (tr.note ? '<p class="mzj-body mzj-trad-n">' + esc(tr.note) + '</p>' : '') + '</div>'
            + (f.smallPhoto ? '<figure class="mzj-fm-small">' + img(f.smallPhoto, '') + '<figcaption>' + esc(f.smallCaption) + '</figcaption></figure>' : '')
            + '<div class="mzj-folio mzj-fm-folio">' + esc(d.theme + ' · ' + d.issue + ' · ' + pR) + '</div>'
            + '</div>'
            + guides(o.guides, true) + '</div>';
    }

    // ---------- «Пожелания»: полоса 14 (номер на 16) или разворот 21–22 (o.spread) ----------
    var NOTE_TINTS = ['#FFF8EC', '#F3EEE4', '#FBEDE8', '#EEF3EE'];
    var NOTE_ROT = [-1.2, 1, .6, -.8, 1.3, -.5, .9, -1.1];
    function notesHtml(items, from, big) {
        var px = pxBy(totalLen(items, 'text'), big ? [[400, 26], [550, 23], [750, 20], [950, 18], [99999, 15]] : [[500, 22], [750, 19], [1000, 17], [1300, 15], [99999, 13]]);
        return '<div class="mzj-notes" style="font-size:' + px + 'px">' + items.map(function (it, k) {
            var i = k + (from || 0);
            return '<div class="mzj-note" style="background:' + NOTE_TINTS[i % 4] + ';transform:rotate(' + NOTE_ROT[i % 8] + 'deg)">'
                + '<p>' + esc(it.text) + '</p><div class="mzj-note-w"><b>' + esc(it.who) + '</b>' + (it.rel ? ', ' + esc(it.rel) : '') + '</div></div>';
        }).join('') + '</div>';
    }
    function wishes(d, o) {
        o = o || {};
        var w = d.wishes || {};
        var head = '<div class="mzj-rubric"><span class="mzj-k mzj-red">Пожелания</span><span class="mzj-line"></span><span class="mzj-k">Слово близким</span></div>'
            + '<h1 class="mzj-h1">' + esc(w.headline) + '</h1>'
            + (w.lead ? '<p class="mzj-lead">' + esc(w.lead) + '</p>' : '');
        var video = w.video ? '<div class="mzj-video"><span class="mzj-qr">' + qrSvg('#16161A') + '</span><div><div class="mzj-k mzj-red">Смотрите видео</div>'
            + '<div class="mzj-video-t">' + esc(w.video) + '</div><div class="mzj-video-s">Наведите камеру телефона на код</div></div></div>' : '';
        if (o.spread) {
            var all = (w.items || []).slice(0, 14);
            var nL = Math.min(all.length, Math.max(2, Math.floor(all.length * 0.4)));  // слева заголовок — карточек меньше
            return '<div class="mzj-spread mzj-wishes mzj-wishes--spread' + (o.guides ? ' mzj-guides' : '') + '">'
                + '<div class="mzj-in">' + head + notesHtml(all.slice(0, nL), 0, true)
                + '<div class="mzj-folio">' + esc(o.page + ' · ' + d.theme + ' · ' + d.issue) + '</div></div>'
                + '<div class="mzj-in mzj-in--r">' + notesHtml(all.slice(nL), nL, true) + video
                + '<div class="mzj-folio" style="text-align:right">' + esc(d.theme + ' · ' + d.issue + ' · ' + (o.page + 1)) + '</div></div>'
                + guides(o.guides, true) + '</div>';
        }
        return '<div class="mzj-sheet mzj-wishes' + (o.guides ? ' mzj-guides' : '') + '"><div class="mzj-in">'
            + head + notesHtml((w.items || []).slice(0, 6), 0) + video
            + '<div class="mzj-folio">' + folio(d, pageOf(o, 'wishes')) + '</div>'
            + '</div>' + guides(o.guides, false) + '</div>';
    }

    // ---------- Полоса 15: «Диплом» ----------
    function diploma(d, o) {
        o = o || {};
        var p = d.diploma || {};
        var name = p.fullName || d.heroName || '';
        var nom = p.nomination || '';
        var ring = 'РЕДАКЦИЯ ЖУРНАЛА · ' + String(d.theme || '').toUpperCase() + ' · ' + String(p.year || '') + ' ·';
        return '<div class="mzj-sheet mzj-diploma' + (o.guides ? ' mzj-guides' : '') + '">'
            + '<div class="mzj-cut"><span class="mzj-cut-s">✂</span><span class="mzj-k mzj-cut-t">вырежьте по линии и повесьте на стену</span></div>'
            + '<div class="mzj-dp-frame"><div class="mzj-dp-in">'
            + '<div class="mzj-k mzj-dp-pub">Редакция журнала «' + esc(d.theme) + '»</div>'
            + '<div class="mzj-dp-title">Диплом</div>'
            + '<div class="mzj-dp-orn">✦ ✦ ✦</div>'
            + '<div class="mzj-dp-small">торжественно вручается</div>'
            + '<div class="mzj-dp-name" style="font-size:' + pxBy(name.length, [[18, 64], [26, 54], [36, 44], [999, 36]]) + 'px">' + esc(name) + '</div>'
            + '<div class="mzj-dp-small">как победителю конкурса</div>'
            + '<div class="mzj-k mzj-dp-theme">«' + esc(d.theme) + ' ' + esc(p.year) + '»</div>'
            + '<div class="mzj-dp-small">в номинации</div>'
            + '<div class="mzj-dp-nom" style="font-size:' + pxBy(nom.length, [[16, 56], [26, 44], [999, 34]]) + 'px">«' + esc(nom) + '»</div>'
            + (p.reason ? '<p class="mzj-dp-reason">' + esc(p.reason) + '</p>' : '')
            + '<div class="mzj-dp-foot">'
            + '<div class="mzj-dp-date"><div class="mzj-dp-line">' + esc(p.date) + '</div><div class="mzj-k">Дата и место</div></div>'
            + '<div class="mzj-seal"><svg viewBox="0 0 160 160" aria-hidden="true"><defs><path id="mzjRing" d="M80,80 m-60,0 a60,60 0 1,1 120,0 a60,60 0 1,1 -120,0"/></defs>'
            + '<circle cx="80" cy="80" r="76" fill="none" stroke="#C8372D" stroke-width="3"/><circle cx="80" cy="80" r="46" fill="none" stroke="#C8372D" stroke-width="1.5"/>'
            + '<text fill="#C8372D" font-family="Oswald, sans-serif" font-size="13" textLength="372" lengthAdjust="spacing"><textPath href="#mzjRing" textLength="372" lengthAdjust="spacing">' + esc(ring) + '</textPath></text>'
            + '<text x="80" y="92" text-anchor="middle" fill="#C8372D" font-size="38">★</text></svg></div>'
            + '<div class="mzj-dp-signs">' + (p.signs || []).slice(0, 2).map(function (s) {
                return '<div><div class="mzj-dp-line mzj-dp-sig">' + esc(s.name) + '</div><div class="mzj-k">' + esc(s.role) + '</div></div>';
            }).join('') + '</div>'
            + '</div></div></div>'
            + '<div class="mzj-folio mzj-dp-folio">' + folio(d, pageOf(o, 'diploma')) + '</div>'
            + guides(o.guides, false) + '</div>';
    }

    // ---------- Полоса 14 (номер на 24): «Профессионал года» ----------
    function work(d, o) {
        o = o || {};
        var w = d.work || {};
        var c = w['case'] || {};
        return '<div class="mzj-sheet mzj-work' + (o.guides ? ' mzj-guides' : '') + '"><div class="mzj-in">'
            + '<div class="mzj-rubric"><span class="mzj-k mzj-red">' + esc(w.rubric || 'Профессионал года') + '</span><span class="mzj-line"></span><span class="mzj-k">' + esc(w.kicker) + '</span></div>'
            + '<h1 class="mzj-h1" style="font-size:' + pxBy(String(w.headline || '').length, [[24, 60], [40, 50], [999, 42]]) + 'px">' + esc(w.headline) + '</h1>'
            + '<div class="mzj-wk-grid"><div>'
            + '<p class="mzj-lead">' + esc(w.lead) + '</p>'
            + '<ol class="mzj-timeline">' + (w.timeline || []).slice(0, 6).map(function (t) {
                return '<li><span class="mzj-tl-y">' + esc(t.y) + '</span><span class="mzj-tl-t">' + esc(t.t) + '</span></li>';
            }).join('') + '</ol></div>'
            + '<figure class="mzj-wk-photo">' + img(w.photo, '') + '<figcaption>' + esc(w.caption) + '</figcaption></figure></div>'
            + '<div class="mzj-wk-stats">' + (w.stats || []).slice(0, 3).map(function (x) {
                return '<div><div class="mzj-wk-n">' + esc(x.n) + '</div><div class="mzj-wk-t">' + esc(x.t) + '</div></div>';
            }).join('') + '</div>'
            + (c.text ? '<div class="mzj-case"><div class="mzj-k mzj-red">' + esc(c.title || 'Случай на работе') + '</div>'
                + '<p class="mzj-case-t" style="font-size:' + pxBy(String(c.text).length, [[200, 21], [320, 18], [999, 16]]) + 'px">' + esc(c.text) + '</p></div>' : '')
            + '<div class="mzj-folio">' + folio(d, o.page || 14) + '</div>'
            + '</div>' + guides(o.guides, false) + '</div>';
    }

    // ---------- Полоса 15: «Его/Её стиль» — модная полоса с выносками на фото ----------
    // points: [{ x, y — % от рамки фото, t — заголовок, s — подпись }]; выноски справа на высоте точки
    function style(d, o) {
        o = o || {};
        var st = d.style || {};
        var PH = { left: 49, top: 262, w: 430, h: 616 }, LBL = 512;
        var pts = (st.points || []).slice(0, 5).slice().sort(function (a, b) { return a.y - b.y; });
        var lastY = -999;
        var callouts = pts.map(function (p) {
            var px = PH.left + PH.w * p.x / 100, py = PH.top + PH.h * p.y / 100;
            var ly = Math.max(py, lastY + 112); lastY = ly;  // выноски не налезают друг на друга
            return '<span class="mzj-st-dot" style="left:' + (px - 6) + 'px;top:' + (py - 6) + 'px"></span>'
                + '<span class="mzj-st-line" style="left:' + px + 'px;top:' + py + 'px;width:' + (LBL - 10 - px) + 'px"></span>'
                + (ly !== py ? '<span class="mzj-st-line mzj-st-line--v" style="left:' + (LBL - 10) + 'px;top:' + py + 'px;height:' + (ly - py) + 'px"></span>' : '')
                + '<div class="mzj-st-lbl" style="left:' + LBL + 'px;top:' + (ly - 12) + 'px"><div class="mzj-st-t">' + esc(p.t) + '</div><div class="mzj-st-s">' + esc(p.s) + '</div></div>';
        }).join('');
        return '<div class="mzj-sheet mzj-style' + (o.guides ? ' mzj-guides' : '') + '">'
            + '<div class="mzj-st-head"><div class="mzj-rubric"><span class="mzj-k mzj-red">Мода</span><span class="mzj-line"></span><span class="mzj-k">' + esc(st.season) + '</span></div>'
            + '<div class="mzj-st-title">' + esc(st.title || 'Его стиль') + '</div>'
            + '<div class="mzj-st-sub">' + esc(st.sub) + '</div></div>'
            + '<div class="mzj-st-photo" style="left:' + PH.left + 'px;top:' + PH.top + 'px;width:' + PH.w + 'px;height:' + PH.h + 'px">' + img(st.photo, 'mzj-img') + '</div>'
            + callouts
            + '<div class="mzj-st-foot">'
            + '<div class="mzj-st-never"><div class="mzj-k mzj-red">Ни за что не наденет</div>' + (st.never || []).slice(0, 4).map(function (n) {
                return '<div class="mzj-st-x">' + esc(n) + '</div>';
            }).join('') + '</div>'
            + '<div class="mzj-st-verdict"><div class="mzj-k">Вердикт модного критика</div><div class="mzj-st-v">«' + esc(st.verdict) + '»</div>'
            + '<div class="mzj-st-who">' + esc(st.verdictWho) + '</div></div>'
            + '</div>'
            + '<div class="mzj-folio mzj-st-folio">' + folio(d, o.page || 15) + '</div>'
            + guides(o.guides, false) + '</div>';
    }

    // ---------- Полоса 16: «Кухня» ----------
    function kitchen(d, o) {
        o = o || {};
        var k = d.kitchen || {};
        var steps = (k.steps || []).slice(0, 6);
        var stepPx = pxBy(totalLen(steps), [[500, 15.5], [750, 14], [99999, 13]]);
        return '<div class="mzj-sheet mzj-kitchen' + (o.guides ? ' mzj-guides' : '') + '">'
            + '<div class="mzj-kt-photo">' + img(k.photo, 'mzj-img') + '<div class="mzj-hb-shade"></div>'
            + '<div class="mzj-hb-tag mzj-k">Кухня · ' + esc(k.kicker || 'Фирменное блюдо') + '</div>'
            + '<div class="mzj-hb-cap">' + esc(k.caption) + '</div></div>'
            + '<div class="mzj-in">'
            + '<h1 class="mzj-h1" style="font-size:' + pxBy(String(k.headline || '').length, [[24, 50], [40, 42], [999, 36]]) + 'px">' + esc(k.headline) + '</h1>'
            + '<p class="mzj-lead">' + esc(k.lead) + '</p>'
            + '<div class="mzj-kt-meta mzj-k">' + (k.meta || []).map(esc).join('<i>·</i>') + '</div>'
            + '<div class="mzj-kt-grid">'
            + '<div class="mzj-ingr"><div class="mzj-k mzj-red">Понадобится</div><ul>' + (k.ingredients || []).slice(0, 12).map(function (x) {
                return '<li><span>' + esc(x.n) + '</span><i></i><b>' + esc(x.a) + '</b></li>';
            }).join('') + '</ul></div>'
            + '<ol class="mzj-steps" style="font-size:' + stepPx + 'px">' + steps.map(function (t, i) {
                return '<li><span class="mzj-step-n">' + (i + 1) + '</span><span>' + esc(t) + '</span></li>';
            }).join('') + '</ol></div>'
            + (k.secret ? '<div class="mzj-secret"><span class="mzj-k">Секрет шефа</span><span class="mzj-secret-t">' + esc(k.secret) + '</span></div>' : '')
            + '<div class="mzj-folio">' + folio(d, o.page || 16) + '</div>'
            + '</div>' + guides(o.guides, false) + '</div>';
    }

    // ---------- Полоса 17: тест «Насколько хорошо вы знаете…» ----------
    function quiz(d, o) {
        o = o || {};
        var q = d.quiz || {};
        var qs = (q.questions || []).slice(0, 6);
        var L = 'абвг';
        var answers = qs.map(function (x, i) { return (i + 1) + ' — ' + L.charAt(x.a || 0); }).join(', ');
        return '<div class="mzj-sheet mzj-quiz' + (o.guides ? ' mzj-guides' : '') + '"><div class="mzj-in">'
            + '<div class="mzj-rubric"><span class="mzj-k mzj-red">Тест</span><span class="mzj-line"></span><span class="mzj-k">Проверьте себя и гостей</span></div>'
            + '<h1 class="mzj-h1" style="font-size:' + pxBy(String(q.headline || '').length, [[36, 54], [56, 46], [999, 40]]) + 'px">' + esc(q.headline) + '</h1>'
            + '<p class="mzj-lead">' + esc(q.lead) + '</p>'
            + '<ol class="mzj-qs">' + qs.map(function (x, i) {
                return '<li><div class="mzj-q-n">' + (i + 1) + '</div><div><div class="mzj-q-t">' + esc(x.q) + '</div>'
                    + (x.opts || []).slice(0, 4).map(function (op, j) {
                        return '<div class="mzj-q-o"><span class="mzj-q-box"></span><b>' + L.charAt(j) + ')</b> ' + esc(op) + '</div>';
                    }).join('') + '</div></li>';
            }).join('') + '</ol>'
            + '<div class="mzj-q-foot">'
            + '<div class="mzj-q-res"><div class="mzj-k mzj-red">Результаты</div>' + (q.results || []).slice(0, 3).map(function (r) {
                return '<div class="mzj-q-r"><b>' + esc(r.r) + '</b><span>' + esc(r.t) + '</span></div>';
            }).join('') + '</div>'
            + '<div class="mzj-q-ans"><div class="mzj-k">Ответы</div><div class="mzj-q-ans-t">' + esc(answers) + '</div>'
            + (q.answersNote ? '<div class="mzj-q-ans-s">' + esc(q.answersNote) + '</div>' : '') + '</div>'
            + '</div>'
            + '<div class="mzj-folio">' + folio(d, o.page || 17) + '</div>'
            + '</div>' + guides(o.guides, false) + '</div>';
    }

    // ---------- Полоса 20: «Персональный гороскоп» ----------
    function horoscope(d, o) {
        o = o || {};
        var h = d.horoscope || {};
        var secs = (h.sections || []).slice(0, 6);
        var px = pxBy(totalLen(secs, 't'), [[700, 18.5], [900, 16.5], [1100, 15], [99999, 13.5]]);
        return '<div class="mzj-sheet mzj-horo' + (o.guides ? ' mzj-guides' : '') + '"><div class="mzj-in">'
            + '<div class="mzj-rubric"><span class="mzj-k">Персональный гороскоп</span><span class="mzj-line"></span><span class="mzj-k">' + esc(h.year) + '</span></div>'
            + '<div class="mzj-hr-top">'
            + '<div class="mzj-hr-sign"><div class="mzj-hr-glyph">' + esc(h.glyph) + '\uFE0E</div></div>'
            + '<div><div class="mzj-k mzj-hr-gold">' + esc(h.signDates) + '</div>'
            + '<h1 class="mzj-h1">' + esc(h.sign) + '</h1>'
            + '<p class="mzj-lead">' + esc(h.lead) + '</p></div></div>'
            + '<div class="mzj-hr-grid" style="font-size:' + px + 'px">' + secs.map(function (x) {
                return '<div class="mzj-hr-sec"><div class="mzj-k mzj-hr-gold">✦ ' + esc(x.k) + '</div><p>' + esc(x.t) + '</p></div>';
            }).join('') + '</div>'
            + '<div class="mzj-hr-lucky">' + (h.lucky || []).slice(0, 3).map(function (x) {
                return '<div><div class="mzj-k">' + esc(x.k) + '</div><div class="mzj-hr-lv">' + esc(x.v) + '</div></div>';
            }).join('') + '</div>'
            + (h.note ? '<div class="mzj-hr-note">' + esc(h.note) + '</div>' : '')
            + '<div class="mzj-folio">' + folio(d, o.page || 20) + '</div>'
            + '</div>' + guides(o.guides, false) + '</div>';
    }

    // ---------- Полоса 16: задняя обложка (цитата героя) ----------
    function back(d, o) {
        o = o || {};
        var b = d.back || {};
        var q = b.quote || '';
        return '<div class="mzj-sheet mzj-back' + (o.guides ? ' mzj-guides' : '') + '">'
            + img(b.photo, 'mzj-photo') + '<div class="mzj-bk-shade"></div>'
            + '<div class="mzj-bk-q"><div class="mzj-bk-mark">«</div>'
            + '<div class="mzj-bk-t" style="font-size:' + pxBy(q.length, [[30, 64], [50, 54], [80, 44], [999, 36]]) + 'px">' + esc(q) + '</div>'
            + '<div class="mzj-bk-who"><span class="mzj-bk-bar"></span><span class="mzj-k">' + esc(b.who || d.heroName) + '</span></div>'
            + (b.note ? '<div class="mzj-bk-note">' + esc(b.note) + '</div>' : '') + '</div>'
            + '<div class="mzj-bk-foot">'
            + '<div class="mzj-bk-imp"><div class="mzj-k">' + esc(d.theme + ' · ' + d.issue) + '</div>'
            + '<div>Именной журнал. Тираж — ' + esc(b.copies || '1 экземпляр') + '.<br>Отпечатано в типографии «Лазурь», г. Реж · lazurprint.ru</div></div>'
            + '<div class="mzj-bk-code"><div class="mzj-bk-bars">' + barcodeSvg(d.heroName + d.issue) + '</div><div class="mzj-k">Цена: бесценно</div></div>'
            + '</div>' + guides(o.guides, false) + '</div>';
    }

    // Класс героя на корень полосы: .mzj-h-mama и т. п. (у папы класса нет — его значения по умолчанию).
    function withHero(fn) {
        return function (d, o) {
            var html = fn(d, o);
            var h = hero(d);
            return h === 'papa' ? html : html.replace(/^<div class="mzj-(sheet|spread) /, '<div class="mzj-$1 mzj-h-' + h + ' ');
        };
    }
    var api = {
        cover: cover, reklama: reklama, contents: contents, editor: editor, dossier: dossier,
        blizkie: blizkie, togda: togda, cifry: cifry, hobby: hobby, family: family,
        wishes: wishes, diploma: diploma, back: back,
        work: work, style: style, kitchen: kitchen, quiz: quiz, horoscope: horoscope
    };
    Object.keys(api).forEach(function (k) { api[k] = withHero(api[k]); });
    api.esc = esc;
    api.fitTitle = fitTitle;
    api.MAP16 = MAP16;
    api.HEROES = HEROES;
    return api;
}));
