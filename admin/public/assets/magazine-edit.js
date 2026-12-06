/*
 * Редактор текстов черновика «Именного журнала» (docs/magazine/automation-spec.md, п. 3). Страница — magazine-edit.php,
 * данные — <script id="mze-data">. Поля строятся из структуры JSON рубрики. Превью — MagazinePages.renderMap
 * (тот же шаблон, что печать) в iframe только со стилями журнала: стили админки на вёрстку не влияют.
 * Переполнение — MagazinePages.findOverflow (та же проверка, что в tools/magazine-build.js).
 * Данные клиента вставляются только через textContent/value — без innerHTML.
 * Замечания ИИ-проверки (п. 6, review.json): блок у рубрики, подсветка поля, «Применить исправление» —
 * заменяет quote на fix в поле по пути (как mzr_replace_once в admin/src/magazine-review.php), сохраняет Владимир.
 */
(function () {
    'use strict';

    var MP = window.MagazinePages;
    var cfg = JSON.parse(document.getElementById('mze-data').textContent);
    var $ = function (id) { return document.getElementById(id); };
    var listEl = $('mze-list'), formEl = $('mze-form'), stateEl = $('mze-state'), bannerEl = $('mze-banner');
    var previewBox = $('mze-preview-box'), historyEl = $('mze-history'), checksEl = $('mze-checks');

    if (!MP || !MP.renderMap || !MP.findOverflow) {
        formEl.textContent = 'Шаблон журнала на сайте старый (нет MagazinePages.renderMap) — нужен деплой сайта (npm run deploy).';
        return;
    }

    function clone(v) { return JSON.parse(JSON.stringify(v)); }
    function norm(s) { return String(s == null ? '' : s).replace(/­/g, '').replace(/[\s ]+/g, ' ').trim().toLowerCase(); }
    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }
    function btn(text, cls, onClick, title) {
        var b = el('button', 'btn btn--sm ' + (cls || 'btn--secondary'), text);
        b.type = 'button';
        if (title) b.title = title;
        b.addEventListener('click', onClick);
        return b;
    }

    var draft = clone(cfg.draft);
    var savedJson = JSON.stringify(draft);
    var rev = cfg.rev;
    var resolved = {};          // индекс в _check → решено (удалится при сохранении)
    var viewing = null;         // { name, mine } — смотрим версию из истории (только чтение)
    var overflowByIdx = {};     // запись карты → число переполнений
    var busy = false;
    var leaving = false;

    // ---------- рубрики номера по карте ----------
    var entries = [];
    (function () {
        var ad = 0;
        cfg.map.forEach(function (m, idx) {
            var key = MP.RENDER[m.rubric] || m.rubric;
            if (m.rubric === 'ad') { ad++; key = ad > 1 ? 'reklama' + ad : 'reklama'; }
            entries.push({ idx: idx, key: key, pages: m.pages });
        });
    })();
    var cur = Math.min(entries.length - 1, Math.max(0, parseInt((location.hash.match(/^#r(\d+)$/) || [])[1] || '0', 10)));

    function pagesLabel(e) {
        return 'Стр. ' + (e.pages.length > 1 ? e.pages[0] + '–' + e.pages[e.pages.length - 1] : e.pages[0]);
    }
    function rubricLabel(key) { return cfg.rubricLabels[key] || key; }

    // Вопросы из _check → рубрика по началу «Рубрика: …»
    var ALIAS = {
        cover: ['обложк'], contents: ['оглавлен', 'содержан'], editor: ['редактор', 'письм'], dossier: ['досье'],
        blizkie: ['близкие', 'говорят'], togda: ['тогда'], cifry: ['цифр'], reklama: ['реклам'], hobby: ['хобби'],
        work: ['профессионал', 'работа'], style: ['стиль'], kitchen: ['кухн'], quiz: ['тест'], family: ['семья', 'семье'],
        stories: ['истори'], friends: ['друз'], horoscope: ['гороскоп'], album: ['альбом', 'архив'], crossword: ['кроссворд'],
        wishes: ['пожелан'], diploma: ['диплом'], back: ['последн', 'задн']
    };
    function checkKey(text) {
        var m = /^([^:]{1,40}):/.exec(String(text));
        if (!m) return '';
        var p = m[1].toLowerCase();
        for (var k in ALIAS) {
            if (ALIAS[k].some(function (a) { return p.indexOf(a) >= 0; })) return k;
        }
        return '';
    }
    function checksFor(key) {
        var out = [];
        (draft._check || []).forEach(function (c, i) {
            if (!resolved[i] && checkKey(c) === key.replace(/\d+$/, '')) out.push(c);
        });
        return out;
    }

    // ---------- замечания ИИ-проверки ----------
    var review = cfg.review && Array.isArray(cfg.review.issues) ? cfg.review : null;
    function issueKey(it) { return cfg.coverKeys.indexOf(it.rubric) >= 0 ? 'cover' : it.rubric; }
    function issuePath(it) {
        var p = [it.rubric];
        if (it.path !== '') String(it.path).split('.').forEach(function (s) { p.push(/^\d+$/.test(s) ? +s : s); });
        return p;
    }
    function replaceOnce(s, from, to) {
        var i = s.indexOf(from);
        if (i < 0 || !from) return s;
        var out = s.slice(0, i) + to + s.slice(i + from.length);
        return to === '' ? out.replace(/ +([,.!?:;])/g, '$1').replace(/ {2,}/g, ' ').trim() : out;
    }
    // состояние замечания по текущему черновику: open — фрагмент на месте (или модель процитировала неточно —
    // тогда без кнопки исправления), gone — текст уже изменён
    function issueState(it) {
        if (!it.found) return 'open';
        var v = getAt(draft, issuePath(it));
        return typeof v === 'string' && it.quote && v.indexOf(it.quote) >= 0 ? 'open' : 'gone';
    }
    function issuesFor(key) {
        if (!review) return [];
        return review.issues.map(function (it, i) { return { it: it, i: i }; })
            .filter(function (x) { return !x.it.dismissed && issueKey(x.it) === key && issueState(x.it) === 'open'; });
    }

    // ---------- значения по пути ----------
    function getAt(obj, path) {
        var v = obj;
        for (var i = 0; i < path.length; i++) {
            if (v == null) return undefined;
            v = v[path[i]];
        }
        return v;
    }
    function setAt(path, value) {
        var v = draft;
        for (var i = 0; i < path.length - 1; i++) v = v[path[i]];
        v[path[path.length - 1]] = value;
    }
    // Образец рубрики (magazine-draft-sample.json): индексы массивов дальше образца — по первому элементу
    function sampleAt(path) {
        var v = cfg.sample;
        for (var i = 0; i < path.length; i++) {
            if (v == null) return undefined;
            if (typeof path[i] === 'number' && Array.isArray(v)) v = v[Math.min(path[i], v.length - 1)];
            else v = v[path[i]];
        }
        return v;
    }
    function blankLike(v) {
        if (typeof v === 'string') return '';
        if (Array.isArray(v)) return v.map(blankLike);
        if (v && typeof v === 'object') {
            var o = {};
            Object.keys(v).forEach(function (k) { o[k] = blankLike(v[k]); });
            return o;
        }
        return v;
    }
    function label(path) {
        var ks = path.filter(function (x) { return typeof x === 'string'; });
        var k = ks[ks.length - 1], p = ks.length > 1 ? ks[ks.length - 2] : '';
        var L = cfg.fieldLabels;
        return L[ks[0] + '.' + k] || L[p + '.' + k] || L[k] || k;
    }

    // ---------- фото ----------
    var photoByPath = {};
    cfg.photos.forEach(function (p) { photoByPath[p.path] = p; });
    var PHOTO_KEYS = { photo: 1, photo2: 1, smallPhoto: 1, src: 1 };
    function isPhoto(path, v) {
        var k = path[path.length - 1];
        return PHOTO_KEYS[k] || (path[0] === 'photos' && path.length === 2) || /^photos\//.test(String(v || ''))
            || /^images\/.+\.(webp|jpe?g|png)$/i.test(String(v || ''));
    }
    function photoUrl(v) {
        if (!v) return '';
        if (photoByPath[v]) return new URL(photoByPath[v].url, location.href).href;
        if (/^images\//.test(v)) return new URL('/' + v, location.href).href;
        return v;
    }
    function previewData() {
        var swap = function (v) {
            if (typeof v === 'string') return /^(photos|images)\//.test(v) ? photoUrl(v) : v;
            if (Array.isArray(v)) return v.map(swap);
            if (v && typeof v === 'object') {
                var o = {};
                Object.keys(v).forEach(function (k) { o[k] = swap(v[k]); });
                return o;
            }
            return v;
        };
        var d = swap(draft);
        d.pages = cfg.pages;
        return d;
    }

    // ---------- состояние «не сохранено» ----------
    function dirty() {
        return !viewing && (JSON.stringify(draft) !== savedJson || Object.keys(resolved).length > 0);
    }
    function showState(text, cls) {
        stateEl.textContent = text || '';
        stateEl.className = 'mze-state' + (cls ? ' ' + cls : '');
    }
    function changed() {
        showState(dirty() ? 'Есть несохранённые правки' : '', dirty() ? 'is-dirty' : '');
        schedulePreview();
    }
    window.addEventListener('beforeunload', function (e) {
        if (!leaving && dirty()) { e.preventDefault(); e.returnValue = ''; }
    });

    // ---------- список рубрик ----------
    function renderList() {
        listEl.textContent = '';
        entries.forEach(function (e, i) {
            var v = draft[e.key];
            var b = el('button', 'mze-list__item' + (i === cur ? ' is-active' : ''));
            b.type = 'button';
            b.appendChild(el('span', 'mze-list__pages', pagesLabel(e)));
            b.appendChild(el('span', 'mze-list__title', rubricLabel(e.key)));
            var marks = el('span', 'mze-list__marks');
            if (v === undefined) marks.appendChild(el('span', 'mze-m mze-m--none', 'нет'));
            else if (v && v.empty === true) marks.appendChild(el('span', 'mze-m mze-m--empty', 'пусто'));
            if (overflowByIdx[e.idx]) marks.appendChild(el('span', 'mze-m mze-m--ovf', 'не влезает'));
            var q = v !== undefined ? checksFor(e.key).length : 0;
            if (q) marks.appendChild(el('span', 'mze-m mze-m--q', '? ' + q));
            var ai = v !== undefined ? issuesFor(e.key).length : 0;
            if (ai) marks.appendChild(el('span', 'mze-m mze-m--ai', 'ИИ ' + ai));
            if (!marks.childNodes.length && overflowByIdx[e.idx] === 0) marks.appendChild(el('span', 'mze-m mze-m--ok', '✓'));
            b.appendChild(marks);
            b.addEventListener('click', function () { go(i); });
            listEl.appendChild(b);
        });
    }
    function go(i) {
        cur = i;
        history.replaceState(null, '', '#r' + i);
        renderList();
        renderForm();
        renderPreview();
        formEl.scrollTop = 0;
    }

    // ---------- поля рубрики ----------
    function renderForm() {
        formEl.textContent = '';
        var e = entries[cur], key = e.key, v = draft[key];
        formEl.appendChild(el('h2', 'mze-form__title', pagesLabel(e) + ' · ' + rubricLabel(key)));
        formEl.appendChild(el('div', 'mze-ovf-msg')).hidden = true;
        var qs = v !== undefined ? checksFor(key) : [];
        if (qs.length) {
            var qb = el('div', 'mze-q');
            qb.appendChild(el('b', null, 'Вопросы к клиенту по рубрике: '));
            qs.forEach(function (q) { qb.appendChild(el('div', null, q)); });
            formEl.appendChild(qb);
        }
        renderIssues(key);
        if (v === undefined) {
            formEl.appendChild(el('p', 'dim', 'Этой рубрики нет в черновике. Соберите черновик заново (рубрики считаются по объёму заявки).'));
            return;
        }
        if (key === 'cover') {
            var g = el('fieldset', 'mze-group');
            g.appendChild(el('legend', null, 'Общее для журнала'));
            ['coverTitle', 'subtitle', 'issue', 'heroName', 'heroFullName', 'coverStyle'].forEach(function (k) {
                if (draft[k] !== undefined) renderValue(g, draft[k], [k]);
            });
            if (draft.photos && draft.photos.cover !== undefined) renderValue(g, draft.photos.cover, ['photos', 'cover']);
            formEl.appendChild(g);
        }
        if (v && v.empty === true) {
            var box = el('div', 'mze-empty');
            box.appendChild(el('p', null, 'ИИ не нашёл материала для этой рубрики. Нельзя оставлять пустую полосу: заполните по анкете или замените рубрику (решение с заказчиком).'));
            if (cfg.sample[key] !== undefined) {
                box.appendChild(btn('Заполнить', 'btn--sm', function () {
                    draft[key] = blankLike(cfg.sample[key]);
                    renderForm();
                    changed();
                    renderList();
                }, 'Поля рубрики — пустые, серым подсказка из образца (выдуманный герой: его факты не брать)'));
            }
            formEl.appendChild(box);
            return;
        }
        var root = el('div', 'mze-fields');
        Object.keys(v).forEach(function (k) { renderValue(root, v[k], [key, k]); });
        formEl.appendChild(root);
        markIssueFields(key);
        if (viewing) Array.prototype.forEach.call(formEl.querySelectorAll('input, textarea, select, button'), function (x) { x.disabled = true; });
    }

    function renderIssues(key) {
        var list = issuesFor(key);
        if (!list.length) return;
        var box = el('div', 'mze-ai');
        box.appendChild(el('b', null, 'ИИ-проверка нашла (' + list.length + '):'));
        list.forEach(function (x) {
            var it = x.it, row = el('div', 'mze-ai__row');
            row.appendChild(el('span', 'mze-ai__type', cfg.reviewTypes[it.type] || it.type));
            row.appendChild(el('span', null, ' «' + it.quote + '» — ' + it.problem));
            if (it.fix !== null) row.appendChild(el('div', 'dim', it.fix === '' ? 'Исправление: убрать фрагмент' : 'Исправление: «' + it.fix + '»'));
            var tools = el('div', 'mze-ai__tools');
            var path = issuePath(it), cur = getAt(draft, path);
            if (it.fix !== null && typeof cur === 'string') {
                var next = replaceOnce(cur, it.quote, it.fix);
                if (next !== cur && next.length <= 3000) {
                    tools.appendChild(btn('Применить исправление', 'btn--sm', function () {
                        setAt(path, replaceOnce(getAt(draft, path), it.quote, it.fix));
                        renderForm();
                        changed();
                        renderList();
                    }, 'Заменить фрагмент в поле; сохранить — кнопкой «Сохранить»'));
                }
            }
            tools.appendChild(btn('Не ошибка', 'btn--secondary', function () { dismiss(x.i); }, 'Скрыть замечание'));
            row.appendChild(tools);
            box.appendChild(row);
        });
        formEl.appendChild(box);
    }
    function markIssueFields(key) {
        var paths = issuesFor(key).map(function (x) { return JSON.stringify(issuePath(x.it)); });
        Array.prototype.forEach.call(formEl.querySelectorAll('[data-path]'), function (inp) {
            var f = inp.closest('.mze-field');
            if (f) f.classList.toggle('is-ai', paths.indexOf(inp.getAttribute('data-path')) >= 0);
        });
    }
    function dismiss(i) {
        var fd = new FormData();
        fd.append('csrf_token', cfg.csrf);
        fd.append('id', cfg.id);
        fd.append('action', 'dismiss');
        fd.append('i', String(i));
        fd.append('on', '1');
        fetch('magazine-review.php', { method: 'POST', body: fd, credentials: 'same-origin' })
            .then(function (r) { return r.json(); })
            .then(function (j) {
                if (!j.ok) { alert(j.error); return; }
                review.issues[i].dismissed = true;
                renderForm();
                renderList();
            }, function () { alert('Нет связи с сервером.'); });
    }

    function hidden(path) {
        var k = path[path.length - 1];
        return k === 'empty' || (path.length === 2 && k === 'page');
    }

    function renderValue(box, v, path, tools) {
        if (hidden(path)) return;
        var lab = typeof path[path.length - 1] === 'number' ? '' : label(path);
        if (Array.isArray(v)) return renderArray(box, v, path, lab);
        if (v && typeof v === 'object') {
            var fs = el('fieldset', 'mze-group');
            fs.appendChild(el('legend', null, lab));
            if (tools) fs.appendChild(tools);
            Object.keys(v).forEach(function (k) { renderValue(fs, v[k], path.concat(k)); });
            box.appendChild(fs);
            return;
        }
        var wrap = el('div', 'mze-field');
        var head = el('div', 'mze-field__head');
        var l = el('label', null, lab);
        head.appendChild(l);
        if (tools) head.appendChild(tools);
        wrap.appendChild(head);
        var id = 'f' + Math.random().toString(36).slice(2);
        l.htmlFor = id;

        if (typeof v === 'boolean') {
            var cb = el('input');
            cb.type = 'checkbox';
            cb.id = id;
            cb.checked = v;
            cb.addEventListener('change', function () { setAt(path, cb.checked); changed(); });
            head.insertBefore(cb, l);
            box.appendChild(wrap);
            return;
        }
        if (typeof v === 'number') {
            var num = el('input', 'mze-input mze-input--num');
            num.type = 'number';
            num.id = id;
            num.value = String(v);
            num.addEventListener('input', function () { var n = Number(num.value); if (num.value !== '' && !isNaN(n)) { setAt(path, n); changed(); } });
            wrap.appendChild(num);
            box.appendChild(wrap);
            return;
        }
        v = v == null ? '' : String(v);
        if (isPhoto(path, v)) {
            renderPhoto(wrap, v, path);
            box.appendChild(wrap);
            return;
        }
        if (path.length === 1 && path[0] === 'coverStyle') {
            var sel = el('select', 'mze-input');
            sel.id = id;
            cfg.coverStyles.forEach(function (s) {
                var o = el('option', null, s.title + ' — ' + s.hint);
                o.value = s.id;
                sel.appendChild(o);
            });
            sel.value = v;
            sel.addEventListener('change', function () { setAt(path, sel.value); changed(); });
            wrap.appendChild(sel);
            box.appendChild(wrap);
            return;
        }
        var sample = sampleAt(path);
        var long = v.length > 110 || v.indexOf('\n') >= 0 || (typeof sample === 'string' && sample.length > 110);
        var inp = el(long ? 'textarea' : 'input', 'mze-input');
        if (!long) inp.type = 'text';
        inp.id = id;
        inp.value = v;
        inp.setAttribute('data-path', JSON.stringify(path));
        if (typeof sample === 'string' && sample) inp.placeholder = sample;
        var cnt = el('span', 'mze-count', v.length + ' зн.');
        head.appendChild(cnt);
        var fit = function () {
            if (!long) return;
            inp.style.height = 'auto';
            inp.style.height = Math.min(600, inp.scrollHeight + 2) + 'px';
        };
        inp.addEventListener('input', function () {
            setAt(path, inp.value);
            cnt.textContent = inp.value.length + ' зн.';
            fit();
            changed();
        });
        wrap.appendChild(inp);
        box.appendChild(wrap);
        if (long) setTimeout(fit, 0);
    }

    function renderArray(box, arr, path, lab) {
        var fs = el('fieldset', 'mze-group mze-array');
        fs.appendChild(el('legend', null, lab + ' (' + arr.length + ')'));
        var sample = sampleAt(path.concat(0));
        var objs = arr.length ? arr.some(function (x) { return x && typeof x === 'object'; }) : !!(sample && typeof sample === 'object');
        var rerender = function () { renderForm(); changed(); };
        arr.forEach(function (item, i) {
            var tools = el('span', 'mze-tools');
            if (i > 0) tools.appendChild(btn('↑', 'btn--secondary mze-tool', function () { arr.splice(i - 1, 0, arr.splice(i, 1)[0]); rerender(); }, 'Выше'));
            if (i < arr.length - 1) tools.appendChild(btn('↓', 'btn--secondary mze-tool', function () { arr.splice(i + 1, 0, arr.splice(i, 1)[0]); rerender(); }, 'Ниже'));
            tools.appendChild(btn('✕', 'btn--secondary mze-tool', function () {
                if (confirm('Удалить этот элемент?')) { arr.splice(i, 1); rerender(); }
            }, 'Удалить'));
            if (objs && item && typeof item === 'object' && !Array.isArray(item)) {
                var card = el('div', 'mze-card');
                var head = el('div', 'mze-card__head');
                head.appendChild(el('span', null, '№ ' + (i + 1)));
                head.appendChild(tools);
                card.appendChild(head);
                Object.keys(item).forEach(function (k) { renderValue(card, item[k], path.concat(i, k)); });
                fs.appendChild(card);
            } else {
                renderValue(fs, item, path.concat(i), tools);
            }
        });
        fs.appendChild(btn('+ добавить', 'btn--secondary mze-add', function () {
            var base = arr.length ? arr[arr.length - 1] : sample;
            arr.push(base === undefined ? '' : blankLike(base));
            rerender();
        }));
        box.appendChild(fs);
    }

    function renderPhoto(wrap, v, path) {
        var row = el('div', 'mze-photo');
        var thumb = el('div', 'mze-photo__cur');
        var info = el('div', 'mze-photo__info');
        var p = photoByPath[v];
        if (v) {
            var im = el('img');
            im.src = photoUrl(v);
            im.alt = '';
            thumb.appendChild(im);
        } else {
            thumb.appendChild(el('span', 'dim', 'нет фото'));
        }
        info.appendChild(el('div', null, p ? p.role + (p.cover ? ' · ★ на обложку' : '') : (v ? 'картинка сайта: ' + v : 'фото не выбрано')));
        if (p && p.caption) info.appendChild(el('div', 'dim', p.caption));
        if (p && p.small) info.appendChild(el('div', 'mze-bad', 'мало для печати (' + p.size + ')'));
        var grid = el('div', 'mze-photo__grid');
        grid.hidden = true;
        info.appendChild(btn('Сменить фото', 'btn--secondary', function () { grid.hidden = !grid.hidden; }));
        var pick = function (val) {
            setAt(path, val);
            var parent = wrap.parentNode, next = wrap.nextSibling;
            parent.removeChild(wrap);
            var tmp = el('div');
            renderValue(tmp, val, path);
            parent.insertBefore(tmp.firstChild, next);
            changed();
        };
        cfg.photos.forEach(function (ph) {
            var b = el('button', 'mze-photo__opt' + (ph.path === v ? ' is-active' : ''));
            b.type = 'button';
            var im2 = el('img');
            im2.src = ph.url;
            im2.alt = '';
            im2.loading = 'lazy';
            b.appendChild(im2);
            b.appendChild(el('span', null, ph.role + (ph.small ? ' · мало' : '')));
            b.title = ph.caption + (ph.size ? ' · ' + ph.size : '');
            b.addEventListener('click', function () { pick(ph.path); });
            grid.appendChild(b);
        });
        var none = el('button', 'mze-photo__opt mze-photo__none', 'без фото');
        none.type = 'button';
        none.addEventListener('click', function () { pick(''); });
        grid.appendChild(none);
        row.appendChild(thumb);
        row.appendChild(info);
        wrap.appendChild(row);
        wrap.appendChild(grid);
    }

    // ---------- превью и переполнения ----------
    var FRAME_CSS = 'html,body{margin:0;padding:0;background:#fff}.mze-pg{margin:0 0 40px}.mze-pg:last-child{margin:0}'
        + '.mze-ovf{outline:4px solid #e0222b !important;outline-offset:3px}';
    function frameDoc(onload) {
        var f = el('iframe', 'mze-frame');
        f.setAttribute('title', 'Превью полосы');
        f.srcdoc = '<!doctype html><html lang="ru"><head><meta charset="utf-8"><link rel="stylesheet" href="'
            + MP.esc(new URL(cfg.siteCss, location.href).href) + '"><style>' + FRAME_CSS + '</style></head><body><div id="pg"></div></body></html>';
        f.addEventListener('load', function () { onload(f); });
        return f;
    }
    // Готовность вёрстки: шрифты и картинки (у фото без заданной высоты от них зависит высота блока)
    function settled(doc) {
        var imgs = Array.prototype.filter.call(doc.images, function (i) { return !i.complete; });
        var loaded = Promise.all(imgs.map(function (i) {
            return new Promise(function (res) { i.addEventListener('load', res); i.addEventListener('error', res); });
        }));
        var timeout = new Promise(function (res) { setTimeout(res, 4000); });
        return Promise.race([Promise.all([doc.fonts ? doc.fonts.ready : null, loaded]), timeout]).then(function () {
            return new Promise(function (res) { requestAnimationFrame(function () { res(); }); });
        });
    }

    var pFrame = null, pDoc = null, pTimer = null, pSeq = 0;
    var guidesEl = $('mze-guides'), wideEl = $('mze-wide');
    guidesEl.addEventListener('change', function () { renderPreview(); });
    wideEl.addEventListener('change', function () { fitPreview(); });
    pFrame = frameDoc(function (f) { pDoc = f.contentDocument; renderPreview(); });
    previewBox.appendChild(pFrame);
    window.addEventListener('resize', function () { fitPreview(); });

    function schedulePreview() {
        clearTimeout(pTimer);
        pTimer = setTimeout(renderPreview, 300);
    }
    function fitPreview() {
        if (!pDoc || !pFrame.dataset.w) return;
        var w = +pFrame.dataset.w, h = +pFrame.dataset.h;
        // «вписать»: полоса целиком по ширине колонки и высоте экрана; «по ширине» — крупнее, с прокруткой
        var s = Math.min(1, (previewBox.clientWidth - 2) / w);
        if (!wideEl.checked) s = Math.min(s, Math.max(200, window.innerHeight - 150) / 1145);
        pFrame.style.width = w + 'px';
        pFrame.style.height = h + 'px';
        pFrame.style.transform = 'scale(' + s + ')';
        previewBox.style.height = Math.ceil(h * s) + 'px';
    }
    function renderPreview() {
        if (!pDoc) return;
        var e = entries[cur];
        var pages = MP.renderMap(previewData(), cfg.map, { quiet: true, guides: guidesEl.checked })
            .filter(function (p) { return p.idx === e.idx; });
        $('mze-preview-title').textContent = pages.length ? pagesLabel(e) + (pages.length > 1 ? ' (' + pages.length + ' части)' : '') : 'Нечего показать: в черновике нет данных рубрики';
        var w = 816;
        pDoc.getElementById('pg').innerHTML = pages.map(function (p) {
            w = Math.max(w, p.spread ? 1610 : 816);
            return '<div class="mze-pg" style="width:' + (p.spread ? 1610 : 816) + 'px">' + p.html + '</div>';
        }).join('');
        pFrame.dataset.w = w;
        pFrame.dataset.h = pages.length * 1145 + Math.max(0, pages.length - 1) * 40;
        fitPreview();
        var seq = ++pSeq;
        settled(pDoc).then(function () { if (seq === pSeq) measureCurrent(); });
    }

    // Текст, который вылез за рамку: элементы с собственным текстом, выходящие за низ или правый край рамки
    function cutTexts(o) {
        var r = o.el.getBoundingClientRect();
        var out = [];
        Array.prototype.forEach.call(o.el.querySelectorAll('*'), function (x) {
            var own = Array.prototype.some.call(x.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim(); });
            if (!own) return;
            var b = x.getBoundingClientRect();
            if (b.bottom > r.bottom + 2 || b.right > r.right + 2) out.push(norm(x.textContent));
        });
        return out;
    }
    function measureCurrent() {
        var e = entries[cur];
        var res = MP.findOverflow(pDoc.getElementById('pg'));
        overflowByIdx[e.idx] = res.length;
        var cut = [];
        res.forEach(function (o) {
            o.el.classList.add('mze-ovf');
            cut = cut.concat(cutTexts(o));
        });
        cut = cut.filter(function (t) { return t.length >= 3; });
        var marked = 0;
        Array.prototype.forEach.call(formEl.querySelectorAll('[data-path]'), function (inp) {
            var v = norm(inp.value);
            var hit = v.length >= 3 && cut.some(function (t) { return t.indexOf(v.slice(0, 40)) >= 0 || v.indexOf(t.slice(0, 40)) >= 0; });
            inp.closest('.mze-field').classList.toggle('is-overflow', hit);
            if (hit) marked++;
        });
        var msg = formEl.querySelector('.mze-ovf-msg');
        if (msg) {
            msg.hidden = !res.length;
            msg.textContent = res.length
                ? 'Текст не помещается — сократите тексты рубрики.' + (marked ? ' Выделены поля, которые ушли за рамку (сокращать можно их или тексты выше).' : '')
                    + ' На превью рамка, из которой текст вылез, обведена красным.'
                : '';
        }
        renderList();
    }

    // Все рубрики номера — для значков в списке: скрытый iframe с полным номером
    var mFrame = null;
    function measureAll() {
        var run = function (doc) {
            var pages = MP.renderMap(previewData(), cfg.map, { quiet: true });
            doc.getElementById('pg').innerHTML = pages.map(function (p, i) {
                return '<div class="mze-pg" data-i="' + i + '" style="width:' + (p.spread ? 1610 : 816) + 'px">' + p.html + '</div>';
            }).join('');
            settled(doc).then(function () {
                var by = {};
                entries.forEach(function (e) { by[e.idx] = draft[e.key] !== undefined ? 0 : undefined; });
                Array.prototype.forEach.call(doc.querySelectorAll('.mze-pg'), function (box) {
                    var p = pages[+box.getAttribute('data-i')];
                    by[p.idx] = (by[p.idx] || 0) + MP.findOverflow(box).length;
                });
                var curIdx = entries[cur].idx;
                Object.keys(by).forEach(function (k) { if (+k !== curIdx || overflowByIdx[k] === undefined) overflowByIdx[k] = by[k]; });
                renderList();
            });
        };
        if (mFrame) { run(mFrame.contentDocument); return; }
        mFrame = frameDoc(function (f) { run(f.contentDocument); });
        mFrame.className = 'mze-frame mze-frame--measure';
        mFrame.setAttribute('aria-hidden', 'true');
        mFrame.tabIndex = -1;
        document.body.appendChild(mFrame);
    }

    // ---------- вопросы _check ----------
    function renderChecks() {
        checksEl.textContent = '';
        var list = draft._check || [];
        checksEl.appendChild(el('h2', null, 'Проверить у клиента (' + list.length + ')'));
        if (!list.length) {
            checksEl.appendChild(el('p', 'dim', 'Вопросов нет.'));
            return;
        }
        checksEl.appendChild(el('p', 'dim', 'Отметьте «решено», когда ответ внесён в текст: при сохранении вопрос уйдёт из списка.'));
        list.forEach(function (c, i) {
            var row = el('label', 'mze-checks__row' + (resolved[i] ? ' is-done' : ''));
            var cb = el('input');
            cb.type = 'checkbox';
            cb.checked = !!resolved[i];
            cb.disabled = !!viewing;
            cb.addEventListener('change', function () {
                if (cb.checked) resolved[i] = true; else delete resolved[i];
                row.classList.toggle('is-done', cb.checked);
                renderList();
                showState(dirty() ? 'Есть несохранённые правки' : '', dirty() ? 'is-dirty' : '');
            });
            row.appendChild(cb);
            row.appendChild(el('span', null, ' решено — '));
            row.appendChild(el('span', null, c));
            var k = checkKey(c);
            var at = entries.findIndex(function (e) { return e.key === k; });
            if (at >= 0) {
                var a = el('a', 'mze-checks__go', '→ ' + rubricLabel(entries[at].key));
                a.href = '#r' + at;
                a.addEventListener('click', function (ev) { ev.preventDefault(); go(at); window.scrollTo(0, 0); });
                row.appendChild(a);
            }
            checksEl.appendChild(row);
        });
    }

    // ---------- сохранение ----------
    function post(fields) {
        var fd = new FormData();
        fd.append('csrf_token', cfg.csrf);
        fd.append('id', cfg.id);
        fd.append('rev', String(rev));
        Object.keys(fields).forEach(function (k) { fd.append(k, fields[k]); });
        return fetch('magazine-edit.php', { method: 'POST', body: fd, credentials: 'same-origin' })
            .then(function (r) { return r.text(); })
            .then(function (t) {
                try { return JSON.parse(t); } catch (e) { return { ok: false, error: 'Сервер ответил не JSON: ' + t.slice(0, 200) }; }
            }, function () { return { ok: false, error: 'Нет связи с сервером — правки не сохранены, попробуйте ещё раз.' }; });
    }
    function conflictBanner(text) {
        bannerEl.hidden = false;
        bannerEl.className = 'mze-banner mze-banner--error';
        bannerEl.textContent = text + ' ';
        bannerEl.appendChild(btn('Обновить страницу', 'btn--sm', function () {
            if (!dirty() || confirm('Ваши несохранённые правки пропадут. Обновить?')) { leaving = true; location.reload(); }
        }));
    }
    function save() {
        if (busy || viewing) return;
        if (!dirty()) { showState('Нечего сохранять'); return; }
        busy = true;
        showState('Сохраняю…');
        var d = clone(draft);
        d._check = (draft._check || []).filter(function (c, i) { return !resolved[i]; });
        post({ action: 'save', draft: JSON.stringify(d) }).then(function (j) {
            busy = false;
            if (!j.ok) {
                showState('Не сохранено', 'is-error');
                if (j.conflict) conflictBanner(j.error); else alert('Не сохранено: ' + j.error);
                return;
            }
            rev = j.rev;
            draft._check = j.check;
            resolved = {};
            savedJson = JSON.stringify(draft);
            cfg.history = j.history;
            showState('Сохранено в ' + j.saved_at, 'is-ok');
            renderChecks();
            renderList();
            if (!historyEl.hidden) renderHistory();
            measureAll();
        });
    }
    $('mze-save').addEventListener('click', save);
    document.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && (e.code === 'KeyS' || String(e.key).toLowerCase() === 's' || e.key === 'ы')) {
            e.preventDefault();
            save();
        }
    });

    // ---------- версии ----------
    function fmt(iso) {
        if (!iso) return '—';
        var d = new Date(iso);
        return isNaN(d) ? iso : d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    }
    function renderHistory() {
        historyEl.textContent = '';
        historyEl.appendChild(el('h2', null, 'Версии черновика'));
        historyEl.appendChild(el('p', 'dim', 'Перед каждым сохранением, сборкой ИИ заново и заливкой исполнителем прежний черновик копируется сюда (последние 20).'));
        if (!cfg.history.length) {
            historyEl.appendChild(el('p', 'dim', 'Копий пока нет.'));
            return;
        }
        var tbl = el('table', 'mze-hist');
        cfg.history.forEach(function (h) {
            var tr = el('tr');
            tr.appendChild(el('td', null, fmt(h.at)));
            tr.appendChild(el('td', 'dim', h.by || ''));
            tr.appendChild(el('td', 'dim', 'правка № ' + h.rev));
            var td = el('td');
            td.appendChild(btn('Посмотреть', 'btn--secondary', function () { view(h); }));
            td.appendChild(btn('Вернуть', 'btn--secondary', function () { restore(h); }));
            tr.appendChild(td);
            tbl.appendChild(tr);
        });
        historyEl.appendChild(tbl);
    }
    $('mze-history-btn').addEventListener('click', function () {
        historyEl.hidden = !historyEl.hidden;
        if (!historyEl.hidden) renderHistory();
    });
    function view(h) {
        fetch('magazine-edit.php?id=' + encodeURIComponent(cfg.id) + '&action=version&name=' + encodeURIComponent(h.name), { credentials: 'same-origin' })
            .then(function (r) { return r.json(); })
            .then(function (j) {
                if (!j.ok) { alert(j.error); return; }
                if (!viewing) viewing = { mine: draft };
                viewing.name = h.name;
                draft = j.draft;
                bannerEl.hidden = false;
                bannerEl.className = 'mze-banner';
                bannerEl.textContent = 'Версия от ' + fmt(h.at) + (h.by ? ' (' + h.by + ')' : '') + ' — только просмотр. ';
                bannerEl.appendChild(btn('Вернуть эту версию', 'btn--sm', function () { restore(h); }));
                bannerEl.appendChild(btn('Закрыть — к текущему черновику', 'btn--secondary', closeView));
                $('mze-save').disabled = true;
                renderAll();
            });
    }
    function closeView() {
        if (!viewing) return;
        draft = viewing.mine;
        viewing = null;
        bannerEl.hidden = true;
        $('mze-save').disabled = false;
        renderAll();
    }
    function restore(h) {
        var mine = viewing ? viewing.mine : draft;
        var unsaved = JSON.stringify(mine) !== savedJson || Object.keys(resolved).length > 0;
        if (!confirm('Сделать версию от ' + fmt(h.at) + ' текущей? Текущий черновик сохранится в истории.'
            + (unsaved ? '\nВнимание: ваши несохранённые правки пропадут.' : ''))) return;
        post({ action: 'restore', name: h.name }).then(function (j) {
            if (!j.ok) {
                if (j.conflict) conflictBanner(j.error); else alert(j.error);
                return;
            }
            leaving = true;
            location.reload();
        });
    }

    function renderAll() {
        renderList();
        renderForm();
        renderPreview();
        renderChecks();
        measureAll();
    }

    if (cfg.edited) showState('Правлено вручную: ' + fmt(cfg.edited.at) + ', ' + cfg.edited.by);
    renderList();
    renderForm();
    renderChecks();
    measureAll();
})();
