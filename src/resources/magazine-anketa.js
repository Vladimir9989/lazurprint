// Анкета «Именной журнал» (imennoy-zhurnal-anketa.html). ТЗ — docs/magazine-spec.md, раздел 6, этап 3.
// Вопросы, рубрики, примеры, роли фото — magazine-data.json. Ответы хранятся в localStorage (ключ lazurMagazine),
// фото — в IndexedDB (база lazurMagazine, уменьшенные JPEG). На сервер всё уходит только по кнопке «Отправить»
// (magazine.php: start → фото по одному → finish).
// Экраны: старт → карта журнала → рубрика (2–7 вопросов на экране) → фото по ролям → обложка (живое превью
// шаблоном MagazinePages.cover — тот же, что в печати) → объём и получение → отправка. Помощник «Редактор» —
// magazine-ai.js (window.MagazineAI, подключается раньше), сюда он встраивается через AI.tools() и др.
(function () {
    var app = document.getElementById('mza-app');
    if (!app) return;

    var STORAGE_KEY = 'lazurMagazine';
    var IMG_DIR = 'images/img/magazine/anketa/';
    var SERVICE = { contents: 1, back: 1, friends: 1, photos2: 1, crossword: 1 };
    var DATA = null;
    var state = null;
    var storageOk = true;
    var saveTimer = null;
    var PHOTOS = []; // кэш фото из IndexedDB: { id, role, order, blob, w, h, srcMax, small, caption }
    var objectUrls = [];
    var AI = null; // «Редактор журнала» (magazine-ai.js); нет файла — анкета работает без него

    // ---------- хранилище ----------
    function defaultState() {
        return {
            v: 1, started: false, hero: '', theme: '', heroName: '', gender: '', birthYear: '', giverRole: '',
            needBy: '', city: '', mode: 'quick', profile: '', answers: {}, wishes: [], swaps: {},
            coverStyle: 'gloss', coverPhotoId: '', photoLater: {}, updatedAt: 0,
            order: { pages: 0, copies: 1, urgent: null, delivery: '', cdekCity: '', cdekPoint: '', upsells: [], comment: '' },
            contacts: { name: '', phone: '', email: '', contactWay: 'any', showAsExample: false, consent: false },
            sentAt: 0, moreLink: '', aiSid: '', aiOk: false
        };
    }

    function loadState() {
        var s = defaultState();
        try {
            var parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
            if (parsed && typeof parsed === 'object') {
                for (var k in s) if (parsed[k] !== undefined) s[k] = parsed[k];
            }
        } catch (e) { /* пустое состояние */ }
        if (!Array.isArray(s.wishes)) s.wishes = [];
        if (!s.answers || typeof s.answers !== 'object') s.answers = {};
        if (!s.swaps || typeof s.swaps !== 'object') s.swaps = {};
        if (!s.photoLater || typeof s.photoLater !== 'object') s.photoLater = {};
        var d = defaultState();
        ['order', 'contacts'].forEach(function (k) {
            if (!s[k] || typeof s[k] !== 'object') s[k] = d[k];
            for (var f in d[k]) if (s[k][f] === undefined) s[k][f] = d[k][f];
        });
        if (!Array.isArray(s.order.upsells)) s.order.upsells = [];
        return s;
    }

    function checkStorage() {
        try {
            localStorage.setItem('__mza_test__', '1');
            localStorage.removeItem('__mza_test__');
            return true;
        } catch (e) { return false; }
    }

    function saveNow() {
        clearTimeout(saveTimer);
        state.updatedAt = Date.now();
        if (!storageOk) return;
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) {
            storageOk = false;
            showStorageWarning();
        }
    }

    function saveSoon() {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(function () { saveNow(); setSavedLabel(); }, 500);
    }

    // ---------- помощники ----------
    function el(tag, attrs, children) {
        var n = document.createElement(tag);
        if (attrs) {
            for (var k in attrs) {
                if (attrs[k] === null || attrs[k] === undefined || attrs[k] === false) continue;
                if (k === 'class') n.className = attrs[k];
                else if (k === 'text') n.textContent = attrs[k];
                else if (k.indexOf('on') === 0) n.addEventListener(k.slice(2), attrs[k]);
                else n.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
            }
        }
        (children || []).forEach(function (c) {
            if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
        });
        return n;
    }

    function btn(text, cls, onclick) {
        return el('button', { type: 'button', class: 'mza-btn ' + (cls || ''), text: text, onclick: onclick });
    }

    function render(nodes) {
        // ссылки на фото, которые использует новый экран, не отзываем — он собран до вызова render
        var keep = {};
        nodes.forEach(function (n) {
            if (n && n.querySelectorAll) Array.prototype.forEach.call(n.querySelectorAll('img'), function (i) { keep[i.getAttribute('src')] = 1; });
        });
        revokeUrls(keep);
        while (app.firstChild) app.removeChild(app.firstChild);
        var w = warnBox();
        if (w) app.appendChild(w);
        nodes.forEach(function (n) { if (n) app.appendChild(n); });
        var header = document.querySelector('.header');
        var offset = (header && getComputedStyle(header).position === 'fixed' ? header.offsetHeight : 0) + 16;
        window.scrollTo(0, Math.max(0, app.getBoundingClientRect().top + window.pageYOffset - offset));
    }

    function warnBox() {
        if (storageOk) return null;
        return el('p', {
            class: 'mza-warn',
            text: 'В этом режиме браузера ответы не сохранятся после закрытия страницы. Время от времени нажимайте «Скачать копию ответов».'
        });
    }

    function showStorageWarning() {
        var w = warnBox();
        if (w && !app.querySelector('.mza-warn')) app.insertBefore(w, app.firstChild);
    }

    function savedLabel() {
        return el('p', { class: 'mza-saved', id: 'mza-saved', 'aria-live': 'polite', text: storageOk ? 'Ответы сохраняются на этом устройстве' : '' });
    }

    function setSavedLabel() {
        var s = document.getElementById('mza-saved');
        if (s) s.textContent = storageOk ? 'Сохранено на этом устройстве' : 'Ответ не сохраняется — скачайте копию';
    }

    function byId(list, id) {
        for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
        return null;
    }

    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function fmtDate(d) { return pad(d.getDate()) + '.' + pad(d.getMonth() + 1); }
    function parseDate(s) {
        var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
        return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
    }
    function isoDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

    // ---------- герой, тема, подстановки ----------
    function theme() { return byId(DATA.themes, state.theme) || DATA.themes[0]; }

    // Со страницы услуги приходит ?hero=papa|mama|babushka|dedushka (переключатель героя, отчёт 027):
    // ставим тему, род и основной стиль обложки героя — только если анкета ещё не начата.
    var HERO_START = {
        papa: { theme: 'man', gender: 'm', coverStyle: 'gloss' },
        mama: { theme: 'parent', gender: 'f', coverStyle: 'business' },
        babushka: { theme: 'grand', gender: 'f', coverStyle: 'retro' },
        dedushka: { theme: 'grand', gender: 'm', coverStyle: 'gloss' }
    };
    function applyHeroParam() {
        var m = /[?&]hero=(\w+)/.exec(location.search);
        var h = m && HERO_START[m[1]] ? m[1] : '';
        if (!h || state.started) return;
        var p = HERO_START[h];
        state.hero = h;
        if (byId(DATA.themes, p.theme)) state.theme = p.theme;
        state.gender = p.gender;
        state.coverStyle = p.coverStyle;
        saveNow();
    }

    function heroGender() {
        var g = theme().gender;
        if (g === 'm' || g === 'f' || g === 'pair') return g;
        return state.gender === 'f' ? 'f' : 'm';
    }

    function heroAge() {
        var y = parseInt(state.birthYear, 10);
        var now = new Date().getFullYear();
        return y > 1900 && y <= now ? now - y : null;
    }

    function autoProfile() {
        var g = heroGender();
        if (g === 'pair') return 'any';
        var age = heroAge();
        if (age !== null) {
            for (var i = 0; i < DATA.profiles.length; i++) {
                var p = DATA.profiles[i];
                if (p.gender === g && age >= p.ageFrom && age <= p.ageTo) return p.id;
            }
        }
        return DATA.profileDefault[g] || 'any';
    }

    function profile() {
        var p = state.profile && byId(DATA.profiles, state.profile);
        if (p && (p.gender === heroGender())) return p.id;
        return autoProfile();
    }

    // «Пара года»: {g:его|её} → «их»
    var PLURAL = {
        'он': 'они', 'она': 'они', 'его': 'их', 'её': 'их', 'ему': 'им', 'ей': 'им', 'нём': 'них', 'ней': 'них',
        'ним': 'ними', 'него': 'них', 'неё': 'них', 'был': 'были', 'была': 'были', 'какой': 'какие', 'какая': 'какие', 'каким': 'какими'
    };

    function pluralForm(a, b) {
        var changed = false;
        var out = a.split(' ').map(function (w) {
            var low = w.toLowerCase();
            if (!PLURAL[low]) return w;
            changed = true;
            var r = PLURAL[low];
            if (w === w.toUpperCase()) return r.toUpperCase();
            if (w.charAt(0) !== low.charAt(0)) return r.charAt(0).toUpperCase() + r.slice(1);
            return r;
        }).join(' ');
        return changed ? out : a + '/' + b;
    }

    function sub(text) {
        var g = heroGender();
        var name = state.heroName.trim() || (g === 'f' ? 'героиня' : g === 'pair' ? 'пара' : 'герой');
        var age = heroAge();
        return String(text || '')
            .replace(/\{name\}/g, name)
            .replace(/\{pair\}/g, name)
            .replace(/\{age\}/g, age !== null ? String(age) : '')
            .replace(/\{theme\}/g, theme().title)
            .replace(/\{year\}/g, String((parseDate(state.needBy) || new Date()).getFullYear()))
            .replace(/\{g:([^|}]*)\|([^}]*)\}/g, function (m, a, b) {
                return g === 'f' ? b : g === 'pair' ? pluralForm(a, b) : a;
            });
    }

    function example(q) {
        var ex = q.examples || {};
        return ex[profile()] || ex.any || '';
    }

    // ---------- рубрики и вопросы ----------
    function rubricData(id) { return byId(DATA.rubrics, id) || byId(DATA.swapRubrics, id); }

    function rubricTitle(r) {
        var t = theme();
        return sub((!r.swapped && t.rubricTitles && t.rubricTitles[r.slot]) || r.title);
    }

    function questionIds(r) {
        var t = theme();
        var required = t.required || [];
        var out = [];
        r.questions.forEach(function (id) {
            var ids = t.replace && t.replace[id] ? t.replace[id] : [id];
            ids.forEach(function (qid) {
                var q = DATA.questions[qid];
                if (!q) return;
                if (state.mode === 'quick' && !q.quick && required.indexOf(qid) < 0) return;
                out.push(qid);
            });
        });
        return out;
    }

    // Рубрики анкеты в порядке полос: быстрый режим — номер на 16, подробный — все рубрики (номер на 32).
    function rubrics() {
        var map = DATA.pageMaps[state.mode === 'quick' ? '16' : '32'];
        var seen = {};
        var list = [];
        map.forEach(function (m) {
            if (SERVICE[m.rubric] || seen[m.rubric]) return;
            seen[m.rubric] = true;
            var base = byId(DATA.rubrics, m.rubric);
            if (!base) return;
            var swapId = state.swaps[base.id];
            var src = (swapId && canSwapTo(byId(DATA.swapRubrics, swapId))) ? byId(DATA.swapRubrics, swapId) : base;
            var r = {
                slot: base.id, id: src.id, title: src.title, needFacts: src.needFacts,
                questions: src.questions, swappable: !!base.swappable, swapped: src !== base,
                photoRoles: (src.photoRoles || []).filter(function (id) { return !!byId(photoRoles(), id); }),
                img: src === base ? IMG_DIR + base.id + '.webp' : ''
            };
            r.qids = questionIds(r);
            if (r.qids.length) list.push(r);
        });
        return list;
    }

    function canSwapTo(s) {
        if (!s) return false;
        return !s.gender || s.gender === heroGender() || heroGender() === 'pair';
    }

    function isAnswered(qid) {
        var q = DATA.questions[qid];
        if (q && q.type === 'wishes') return state.wishes.some(function (w) { return (w.text || '').trim() !== ''; });
        return typeof state.answers[qid] === 'string' && state.answers[qid].trim() !== '';
    }

    function rubricDone(r) {
        return r.qids.filter(isAnswered).length;
    }

    // Готовность журнала: вопросы рубрик + роли фото (роль с фото — готова, «добавлю позже» — нет)
    function totals() {
        var total = 0;
        var done = 0;
        rubrics().forEach(function (r) { total += r.qids.length; done += rubricDone(r); });
        photoRoles().forEach(function (role) { total += 1; if (rolePhotos(role.id).length) done += 1; });
        return { total: total, done: done, pct: total ? Math.round(done / total * 100) : 0 };
    }

    // ---------- сроки ----------
    // Ориентир по ТЗ (раздел 5): от 7 рабочих дней после анкеты + запас, СДЭК — ещё ~4 дня.
    function minusWorkDays(d, n) {
        var r = new Date(d.getTime());
        while (n > 0) {
            r.setDate(r.getDate() - 1);
            var wd = r.getDay();
            if (wd !== 0 && wd !== 6) n--;
        }
        return r;
    }

    function isPickupCity() {
        var c = state.city.trim().toLowerCase();
        return !c || c.indexOf('реж') === 0;
    }

    function deadlines() {
        var need = parseDate(state.needBy);
        if (!need) return null;
        var send = new Date(need.getTime());
        if (!isPickupCity()) send.setDate(send.getDate() - 4);
        var fill = minusWorkDays(send, 8);
        var today = new Date();
        today.setHours(0, 0, 0, 0);
        return { need: need, fill: fill, late: fill < today, past: need <= today };
    }

    function deadlineText() {
        var d = deadlines();
        if (!d) return 'Укажите дату — подскажем, до какого дня заполнить анкету.';
        if (d.past) return 'Эта дата уже прошла — проверьте, пожалуйста.';
        if (d.late) return 'Времени мало, но шанс есть: срочное изготовление (+50 % к цене). Точный срок назовём, когда свяжемся.';
        return 'Чтобы журнал был у вас к ' + fmtDate(d.need) + ', заполните анкету до ' + fmtDate(d.fill) +
            '. Макет на согласование пришлём примерно через 3 рабочих дня после анкеты' +
            (isPickupCity() ? '.' : ', доставка СДЭК — ещё несколько дней.');
    }

    // ---------- экран 1: старт ----------
    function screenStart() {
        var err = el('p', { class: 'mza-error', role: 'alert' });

        // тема
        var themeBox = el('div', { class: 'mza-themes', role: 'radiogroup', 'aria-label': 'Тема выпуска' });
        function drawThemes() {
            while (themeBox.firstChild) themeBox.removeChild(themeBox.firstChild);
            DATA.themes.forEach(function (t) {
                var on = state.theme === t.id;
                themeBox.appendChild(el('button', {
                    type: 'button', class: 'mza-theme' + (on ? ' is-on' : ''), role: 'radio', 'aria-checked': on ? 'true' : 'false',
                    onclick: function () {
                        state.theme = t.id;
                        if (t.gender === 'm' || t.gender === 'f') state.gender = t.gender;
                        // другая тема — оформление героя со страницы услуги больше не подходит
                        if (state.hero && (HERO_START[state.hero] || {}).theme !== t.id) state.hero = '';
                        state.profile = '';
                        saveSoon();
                        drawThemes();
                        drawHero();
                    }
                }, [
                    el('span', { class: 'mza-theme__cover' }, [
                        el('span', { class: 'mza-theme__mast', text: coverTitleFor(t) }),
                        el('span', { class: 'mza-theme__no', text: '№ 1 · ' + new Date().getFullYear() })
                    ]),
                    el('span', { class: 'mza-theme__title', text: t.title }),
                    el('span', { class: 'mza-theme__note', text: t.occasion })
                ]));
            });
        }

        // герой
        var heroBox = el('div', { class: 'mza-fields' });
        function drawHero() {
            while (heroBox.firstChild) heroBox.removeChild(heroBox.firstChild);
            var t = theme();
            var pair = t.gender === 'pair';
            heroBox.appendChild(field(pair ? 'Как зовут пару в семье' : 'Как зовут героя в семье', input('heroName', {
                placeholder: pair ? 'Например: Коля и Валя' : 'Например: Николай Иванович, папа, деда Коля', maxlength: 80
            }), 'Так обращаются к нему дома — так и напишем в журнале.'));

            if (t.gender === 'any') {
                var gBox = el('div', { class: 'mza-seg', role: 'radiogroup', 'aria-label': 'Герой или героиня' });
                [['m', 'Он'], ['f', 'Она']].forEach(function (o) {
                    var on = (state.gender || 'm') === o[0];
                    gBox.appendChild(el('button', {
                        type: 'button', class: 'mza-seg__btn' + (on ? ' is-on' : ''), role: 'radio', 'aria-checked': on ? 'true' : 'false', text: o[1],
                        onclick: function () { state.gender = o[0]; state.profile = ''; saveSoon(); drawHero(); }
                    }));
                });
                if (!state.gender) state.gender = 'm';
                heroBox.appendChild(field('Он или она', gBox));
            }

            var row = el('div', { class: 'mza-row' });
            row.appendChild(field(pair ? 'Год свадьбы' : 'Год рождения', input('birthYear', {
                type: 'number', inputmode: 'numeric', min: '1920', max: String(new Date().getFullYear()), placeholder: pair ? '1989' : '1962'
            }, function () { if (!pair) drawProfile(); }), pair ? 'По желанию.' : 'Чтобы подобрать примеры ответов.'));
            row.appendChild(field('Кто вы ' + sub('{g:ему|ей}'), input('giverRole', {
                list: 'mza-roles', placeholder: 'дочь, сын, жена, внук…', maxlength: 60
            })));
            heroBox.appendChild(row);
            heroBox.appendChild(el('datalist', { id: 'mza-roles' }, ['дочь', 'сын', 'жена', 'муж', 'внучка', 'внук', 'сестра', 'брат', 'подруга', 'друг', 'коллеги'].map(function (r) {
                return el('option', { value: r });
            })));
            heroBox.appendChild(profileBox);
            drawProfile();
        }

        // примеры ответов под героя
        var profileBox = el('p', { class: 'mza-profile' });
        function drawProfile() {
            while (profileBox.firstChild) profileBox.removeChild(profileBox.firstChild);
            if (heroGender() === 'pair') return;
            var sel = el('select', {
                class: 'mza-input mza-input--inline', 'aria-label': 'Примеры ответов для',
                onchange: function () { state.profile = sel.value === autoProfile() ? '' : sel.value; saveSoon(); }
            });
            DATA.profiles.filter(function (p) { return p.gender === heroGender(); }).forEach(function (p) {
                var o = el('option', { value: p.id, text: p.title.toLowerCase() });
                if (p.id === profile()) o.selected = true;
                sel.appendChild(o);
            });
            profileBox.appendChild(document.createTextNode('Примеры ответов покажем как для героя «'));
            profileBox.appendChild(sel);
            profileBox.appendChild(document.createTextNode('».'));
        }

        // срок и город
        var hint = el('p', { class: 'mza-deadline', 'aria-live': 'polite' });
        function drawDeadline() {
            hint.textContent = deadlineText();
            var d = deadlines();
            hint.className = 'mza-deadline' + (d && (d.late || d.past) ? ' is-late' : '');
        }
        var today = new Date();
        var whenRow = el('div', { class: 'mza-row' }, [
            field('К какой дате нужен журнал', input('needBy', { type: 'date', min: isoDate(today) }, drawDeadline)),
            field('Город получения', input('city', { placeholder: 'Реж — самовывоз, другой — СДЭК', maxlength: 60 }, drawDeadline))
        ]);

        // режим
        var modeBox = el('div', { class: 'mza-modes', role: 'radiogroup', 'aria-label': 'Режим анкеты' });
        function drawModes() {
            while (modeBox.firstChild) modeBox.removeChild(modeBox.firstChild);
            DATA.modes.forEach(function (m) {
                var on = state.mode === m.id;
                modeBox.appendChild(el('button', {
                    type: 'button', class: 'mza-mode' + (on ? ' is-on' : ''), role: 'radio', 'aria-checked': on ? 'true' : 'false',
                    onclick: function () { state.mode = m.id; saveSoon(); drawModes(); }
                }, [
                    el('span', { class: 'mza-mode__title', text: m.title }),
                    el('span', { class: 'mza-mode__note', text: '~' + m.minutes + ' минут · журнал от ' + m.pages + ' страниц' })
                ]));
            });
        }

        drawThemes();
        drawHero();
        drawDeadline();
        drawModes();

        render([
            el('p', { class: 'mza-kick', text: 'Шаг 1 · о ком журнал' }),
            el('h1', { class: 'mza-h1', text: 'Анкета для именного журнала' }),
            el('p', { class: 'mza-lead', text: 'Отвечайте в своём темпе: всё сохраняется на этом устройстве, можно закрыть страницу и вернуться. Герою ничего не придёт — сюрприз останется сюрпризом.' }),
            el('h2', { class: 'mza-h2', text: 'Тема выпуска' }),
            themeBox,
            el('h2', { class: 'mza-h2', text: 'Герой номера' }),
            heroBox,
            el('h2', { class: 'mza-h2', text: 'Срок' }),
            whenRow,
            hint,
            el('h2', { class: 'mza-h2', text: 'Как будем заполнять' }),
            modeBox,
            el('p', { class: 'mza-note', text: 'Режим можно сменить позже — ответы сохранятся.' }),
            err,
            el('div', { class: 'mza-actions' }, [
                btn(state.started ? 'Вернуться к карте журнала' : 'Открыть карту журнала', 'mza-btn--primary', function () {
                    if (!state.theme) { err.textContent = 'Выберите тему выпуска.'; return; }
                    if (!state.heroName.trim()) { err.textContent = 'Напишите, как зовут героя.'; return; }
                    state.started = true;
                    saveNow();
                    screenMap();
                })
            ])
        ]);
    }

    function coverTitleFor(t) {
        var title = t.coverTitle || t.title;
        return title.replace(/\{g:([^|}]*)\|([^}]*)\}/, function (m, a, b) {
            if (t.id === state.theme && t.gender === 'any') return heroGender() === 'f' ? b : a;
            return a;
        }).replace(/\.\s*\{age\}/, '');
    }

    function field(label, control, hint) {
        var id = control.id || ('mza-f-' + Math.random().toString(36).slice(2, 8));
        if (control.tagName === 'INPUT' || control.tagName === 'TEXTAREA' || control.tagName === 'SELECT') control.id = id;
        return el('div', { class: 'mza-field' }, [
            el(control.tagName === 'DIV' ? 'span' : 'label', control.tagName === 'DIV' ? { class: 'mza-label', text: label } : { class: 'mza-label', for: id, text: label }),
            control,
            hint ? el('span', { class: 'mza-hint', text: hint }) : null
        ]);
    }

    function input(key, attrs, onchange) {
        var a = { class: 'mza-input', type: 'text' };
        for (var k in attrs) a[k] = attrs[k];
        var n = el('input', a);
        n.value = state[key] || '';
        n.addEventListener('input', function () {
            state[key] = n.value;
            saveSoon();
            if (onchange) onchange();
        });
        return n;
    }

    // ---------- экран 2: карта журнала ----------
    function screenMap() {
        var list = rubrics();
        var tt = totals();
        var t = theme();

        var tiles = el('ol', { class: 'mza-map' });
        list.forEach(function (r, i) {
            var done = rubricDone(r);
            var status = done === 0 ? 'is-empty' : done >= r.qids.length ? 'is-done' : 'is-part';
            var thumb = r.img
                ? el('img', { src: r.img, alt: '', loading: 'lazy', width: '190', height: '268' })
                : el('span', { class: 'mza-tile__ph', text: rubricTitle(r) });
            tiles.appendChild(el('li', { class: 'mza-tile ' + status }, [
                el('button', { type: 'button', class: 'mza-tile__btn', onclick: function () { screenRubric(i); } }, [
                    el('span', { class: 'mza-tile__thumb' }, [thumb]),
                    el('span', { class: 'mza-tile__title', text: rubricTitle(r) }),
                    el('span', { class: 'mza-tile__status', text: done >= r.qids.length ? 'Готово' : done + ' из ' + r.qids.length })
                ]),
                r.swappable ? el('button', { type: 'button', class: 'mza-linkbtn mza-tile__swap', text: 'Заменить', onclick: function () { screenSwap(r); } }) : null
            ]));
        });

        var missing = list.filter(function (r) { return rubricDone(r) === 0; }).map(function (r) {
            return el('li', { text: 'пустая рубрика «' + rubricTitle(r) + '»' });
        });
        photoRoles().forEach(function (role) {
            if (rolePhotos(role.id).length) return;
            missing.push(el('li', { text: state.photoLater[role.id] ? 'фото «' + role.title + '» — добавите позже' : 'нет фото «' + role.title + '»' }));
        });

        var resume = -1;
        for (var i = 0; i < list.length; i++) if (rubricDone(list[i]) < list[i].qids.length) { resume = i; break; }

        var mode = byId(DATA.modes, state.mode);
        var other = byId(DATA.modes, state.mode === 'quick' ? 'full' : 'quick');

        render([
            el('p', { class: 'mza-kick', text: 'Шаг 2 · карта журнала' }),
            el('div', { class: 'mza-maphead' }, [
                el('div', {}, [
                    el('p', { class: 'mza-maphead__theme', text: sub(coverTitleFor(t)) }),
                    el('h1', { class: 'mza-h1', text: state.heroName.trim() }),
                    el('p', { class: 'mza-note' }, [
                        (mode ? mode.title : '') + '. ',
                        el('button', { type: 'button', class: 'mza-linkbtn', text: 'Изменить героя, тему или срок', onclick: screenStart })
                    ])
                ]),
                el('div', { class: 'mza-meter' }, [
                    el('span', { class: 'mza-meter__num', text: tt.pct + '%' }),
                    el('span', { class: 'mza-meter__label', text: 'журнал готов' }),
                    progressBar(tt.done, tt.total)
                ])
            ]),
            deadlines() ? el('p', { class: 'mza-deadline' + (deadlines().late ? ' is-late' : ''), text: deadlineText() }) : null,
            missing.length ? el('div', { class: 'mza-missing' }, [
                el('p', { class: 'mza-missing__title', text: 'Чего не хватает редактору' }),
                el('ul', {}, missing),
                AI ? AI.gapsTools() : null
            ]) : el('p', { class: 'mza-ok', text: 'Во всех рубриках есть ответы и фото. Можно дописать подробности или скачать копию.' }),
            mapExtras(),
            el('h2', { class: 'mza-h2', text: 'Рубрики' }),
            tiles,
            el('p', { class: 'mza-note', text: 'Рубрика закрашивается, когда в ней есть ответы. Пустую рубрику редактор заменит фото или цитатой — пустых страниц в журнале не будет.' }),
            el('div', { class: 'mza-actions' }, [
                resume >= 0 ? btn(tt.done ? 'Продолжить' : 'Начать с обложки', 'mza-btn--primary', function () { screenRubric(resume); }) : null,
                other ? btn('Перейти в режим «' + other.title.split(':')[0] + '»', 'mza-btn--ghost', function () {
                    state.mode = other.id;
                    saveNow();
                    screenMap();
                }) : null
            ]),
            el('div', { class: 'mza-send' }, [
                el('p', { class: 'mza-send__title', text: 'Когда ответы готовы' }),
                el('p', { class: 'mza-note', text: state.sentAt
                    ? 'Анкета отправлена ' + new Date(state.sentAt).toLocaleDateString('ru-RU') + '. Если что-то дописали — позвоните или напишите нам, не отправляйте её второй раз.' + (state.moreLink ? ' Новые фото можно догрузить по ссылке.' : '')
                    : 'Выберите объём и способ получения и отправьте анкету с фото. Отправить можно и без части ответов и фото — редактор свяжется и уточнит.' }),
                el('div', { class: 'mza-actions' }, [
                    state.sentAt && state.moreLink ? el('a', { class: 'mza-btn mza-btn--primary', href: state.moreLink, target: '_blank', rel: 'noopener', text: 'Догрузить фото' }) : null,
                    btn(state.sentAt ? 'Отправить ещё раз' : 'Объём, получение и отправка →', state.sentAt ? 'mza-btn--ghost' : 'mza-btn--primary', function () { saveNow(); screenOrder(); }),
                    btn('Скачать копию ответов (Word)', 'mza-btn--ghost', downloadDoc)
                ]),
                el('button', { type: 'button', class: 'mza-linkbtn mza-linkbtn--danger', text: 'Начать анкету заново', onclick: resetAll })
            ])
        ]);
    }

    function progressBar(done, total) {
        var bar = el('div', { class: 'mza-progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(done), 'aria-label': 'Заполнено вопросов' }, [
            el('span', { class: 'mza-progress__fill' })
        ]);
        bar.firstChild.style.width = (total ? Math.round(done / total * 100) : 0) + '%';
        return bar;
    }

    // ---------- экран 3: рубрика ----------
    function screenRubric(idx) {
        var list = rubrics();
        if (!list.length) { screenMap(); return; }
        idx = Math.max(0, Math.min(idx, list.length - 1));
        var r = list[idx];

        var qBox = el('div', { class: 'mza-questions' });
        r.qids.forEach(function (qid, n) { qBox.appendChild(questionCard(qid, n)); });

        function go(delta) {
            saveNow();
            var next = idx + delta;
            if (next < 0) screenMap();
            else if (next >= list.length) screenPhotos();
            else screenRubric(next);
        }

        render([
            el('div', { class: 'mza-topbar' }, [
                el('button', { type: 'button', class: 'mza-linkbtn', text: '← Карта журнала', onclick: function () { saveNow(); screenMap(); } }),
                el('span', { class: 'mza-topbar__count', text: 'Рубрика ' + (idx + 1) + ' из ' + list.length })
            ]),
            progressBar(totals().done, totals().total),
            el('div', { class: 'mza-rubric' }, [
                el('div', { class: 'mza-rubric__head' }, [
                    el('p', { class: 'mza-kick', text: 'Рубрика' }),
                    el('h1', { class: 'mza-h1', text: rubricTitle(r) }),
                    el('p', { class: 'mza-need' }, [
                        el('strong', { text: 'Редактору нужно: ' }),
                        sub(r.needFacts).replace(/^./, function (c) { return c.toLowerCase(); })
                    ]),
                    r.swappable ? el('button', { type: 'button', class: 'mza-linkbtn', text: r.swapped ? 'Вернуть исходную рубрику или выбрать другую' : 'Заменить рубрику', onclick: function () { saveNow(); screenSwap(r); } }) : null
                ]),
                r.img ? el('figure', { class: 'mza-rubric__sample' + (/^(talk|then_now|hobby|family|wishes)$/.test(r.slot) ? ' is-spread' : '') }, [
                    el('img', { src: r.img, alt: 'Пример полосы «' + rubricTitle(r) + '» из тестового журнала', loading: 'lazy' }),
                    el('figcaption', { text: 'Так выглядит эта рубрика в журнале (пример)' })
                ]) : null
            ]),
            qBox,
            AI ? AI.rubricTools(r.slot) : null,
            r.photoRoles.length ? el('div', { class: 'mza-rubric__photos' }, [
                el('h2', { class: 'mza-h2', text: 'Фото для этой рубрики' })
            ].concat(r.photoRoles.map(function (id) { return rolePanel(byId(photoRoles(), id)); }))) : null,
            savedLabel(),
            el('div', { class: 'mza-actions mza-actions--nav' }, [
                btn(idx > 0 ? '← Назад' : '← К карте', 'mza-btn--ghost', function () { go(-1); }),
                btn(idx < list.length - 1 ? 'Дальше →' : 'Дальше: фото →', 'mza-btn--primary', function () { go(1); })
            ])
        ]);
    }

    var PLACEHOLDER = {
        list: 'Каждую цитату — с новой строки, с именем',
        timeline: 'Год — событие, каждое с новой строки',
        numbers: 'Что — сколько, каждое с новой строки',
        link: 'https://…'
    };

    function questionCard(qid, n) {
        var q = DATA.questions[qid];
        var id = 'mza-q-' + qid;
        var ex = example(q);
        var control;

        if (q.type === 'wishes') {
            control = wishesEditor();
        } else if (q.type === 'short' || q.type === 'link') {
            control = el('input', {
                id: id, class: 'mza-input', type: q.type === 'link' ? 'url' : 'text', maxlength: String(q.maxChars || 300),
                placeholder: PLACEHOLDER[q.type] || '', inputmode: q.type === 'link' ? 'url' : null
            });
        } else {
            control = el('textarea', {
                id: id, class: 'mza-input mza-textarea', rows: q.type === 'text' ? '4' : '5',
                maxlength: String(DATA.limits.answerMaxChars || 3000), placeholder: PLACEHOLDER[q.type] || ''
            });
        }

        if (control.tagName === 'INPUT' || control.tagName === 'TEXTAREA') {
            control.value = state.answers[qid] || '';
            var grow = function () {
                if (control.tagName !== 'TEXTAREA') return;
                control.style.height = 'auto';
                control.style.height = Math.min(control.scrollHeight + 2, 600) + 'px';
            };
            control.addEventListener('input', function () {
                state.answers[qid] = control.value;
                card.classList.toggle('is-answered', control.value.trim() !== '');
                saveSoon();
                grow();
            });
            setTimeout(grow, 0);
        }

        var card = el('div', { class: 'mza-q' + (isAnswered(qid) ? ' is-answered' : '') }, [
            el(q.type === 'wishes' ? 'p' : 'label', q.type === 'wishes' ? { class: 'mza-q__text' } : { class: 'mza-q__text', for: id }, [
                el('span', { class: 'mza-q__num', text: String(n + 1) }),
                sub(q.text)
            ]),
            q.hint ? el('p', { class: 'mza-hint', text: sub(q.hint) }) : null,
            control,
            ex ? el('p', { class: 'mza-example' }, [el('span', { class: 'mza-example__label', text: 'Например: ' }), ex]) : null,
            AI && control.tagName !== 'DIV' ? AI.tools(qid, control) : null
        ]);
        return card;
    }

    // Пожелания близких: имя — кем приходится — текст, до limits.wishesMax
    function wishesEditor() {
        var box = el('div', { class: 'mza-wishes' });
        var max = DATA.limits.wishesMax || 30;
        var maxText = DATA.limits.wishLetterMaxChars || 1200;
        var listBox = el('div', { class: 'mza-wishes__list' });
        var addBtn = btn('+ Добавить пожелание', 'mza-btn--ghost mza-btn--small', function () {
            if (state.wishes.length >= max) return;
            state.wishes.push({ name: '', who: '', text: '' });
            saveSoon();
            draw();
            var last = listBox.lastChild && listBox.lastChild.querySelector('input');
            if (last) last.focus();
        });

        function draw() {
            while (listBox.firstChild) listBox.removeChild(listBox.firstChild);
            state.wishes.forEach(function (w, i) {
                var name = el('input', { class: 'mza-input', type: 'text', maxlength: '60', placeholder: 'Имя', 'aria-label': 'Имя (пожелание ' + (i + 1) + ')' });
                var who = el('input', { class: 'mza-input', type: 'text', maxlength: '60', placeholder: 'Кем приходится', 'aria-label': 'Кем приходится (пожелание ' + (i + 1) + ')' });
                var text = el('textarea', { class: 'mza-input mza-textarea', rows: '3', maxlength: String(maxText), placeholder: 'Пожелание — дословно, как прислали', 'aria-label': 'Текст пожелания ' + (i + 1) });
                name.value = w.name || '';
                who.value = w.who || '';
                text.value = w.text || '';
                name.addEventListener('input', function () { w.name = name.value; saveSoon(); });
                who.addEventListener('input', function () { w.who = who.value; saveSoon(); });
                text.addEventListener('input', function () { w.text = text.value; saveSoon(); });
                listBox.appendChild(el('div', { class: 'mza-wish' }, [
                    el('div', { class: 'mza-row' }, [name, who]),
                    text,
                    el('button', {
                        type: 'button', class: 'mza-linkbtn mza-linkbtn--danger', text: 'Удалить', onclick: function () {
                            state.wishes.splice(i, 1);
                            saveNow();
                            draw();
                        }
                    })
                ]));
            });
            addBtn.disabled = state.wishes.length >= max;
            addBtn.textContent = state.wishes.length >= max ? 'Больше ' + max + ' не поместится' : '+ Добавить пожелание';
        }

        if (!state.wishes.length) state.wishes.push({ name: '', who: '', text: '' });
        draw();

        var chatOut = el('textarea', { class: 'mza-input mza-textarea mza-chatmsg', rows: '5', readonly: true, 'aria-label': 'Сообщение для семейного чата' });
        var copyBtn = btn('Скопировать', 'mza-btn--ghost mza-btn--small', function () {
            chatOut.select();
            var ok = false;
            try {
                if (navigator.clipboard) { navigator.clipboard.writeText(chatOut.value); ok = true; } else ok = document.execCommand('copy');
            } catch (e) { ok = false; }
            copyBtn.textContent = ok ? 'Скопировано' : 'Выделено — скопируйте';
        });
        var chatBox = el('div', { class: 'mza-chat', hidden: true }, [chatOut, copyBtn]);

        box.appendChild(listBox);
        box.appendChild(el('div', { class: 'mza-actions mza-actions--tight' }, [
            addBtn,
            btn('Сообщение для семейного чата', 'mza-btn--ghost mza-btn--small', function () {
                chatOut.value = chatMessage();
                chatBox.hidden = false;
                copyBtn.textContent = 'Скопировать';
            })
        ]));
        box.appendChild(chatBox);
        if (AI) {
            var dl = deadlines();
            box.appendChild(AI.chatTools(chatOut, chatBox, dl && !dl.late && !dl.past ? fmtDate(dl.fill) : ''));
        }
        return box;
    }

    function chatMessage() {
        var d = deadlines();
        var by = '';
        if (d && !d.late && !d.past) by = ' до ' + fmtDate(d.fill);
        var name = state.heroName.trim();
        if (heroGender() === 'pair') {
            return 'Привет! Готовлю сюрприз — именной журнал, главные герои — ' + name + '. ' +
                'Напишите, пожалуйста,' + by + ' пару тёплых слов им и пришлите мне в личку. Можно с фото. ' +
                'Только тсс — это секрет!';
        }
        return 'Привет! Готовлю сюрприз — именной журнал, ' + (heroGender() === 'f' ? 'главная героиня' : 'главный герой') + ' — ' + name + '. ' +
            'Напишите, пожалуйста,' + by + ' пару тёплых слов ' + sub('{g:ему|ей}') + ' и пришлите мне в личку. Можно с фото. ' +
            'Только тсс — это секрет!';
    }

    // ---------- замена рубрики ----------
    function screenSwap(r) {
        var base = byId(DATA.rubrics, r.slot);
        var options = [base].concat(DATA.swapRubrics.filter(canSwapTo));
        render([
            el('div', { class: 'mza-topbar' }, [
                el('button', { type: 'button', class: 'mza-linkbtn', text: '← Карта журнала', onclick: screenMap })
            ]),
            el('p', { class: 'mza-kick', text: 'Замена рубрики' }),
            el('h1', { class: 'mza-h1', text: 'Чем заменить «' + sub(base.title) + '»?' }),
            el('p', { class: 'mza-lead', text: 'Если рубрика не про вашего героя, поставьте на её место другую. Ответы в прежней рубрике не удалятся — к ней можно вернуться.' }),
            el('ul', { class: 'mza-swaps' }, options.map(function (o) {
                var on = (r.swapped ? r.id : base.id) === o.id;
                return el('li', {}, [
                    el('button', {
                        type: 'button', class: 'mza-swap' + (on ? ' is-on' : ''), 'aria-pressed': on ? 'true' : 'false',
                        onclick: function () {
                            if (o.id === base.id) delete state.swaps[base.id];
                            else state.swaps[base.id] = o.id;
                            saveNow();
                            var list = rubrics();
                            for (var i = 0; i < list.length; i++) if (list[i].slot === base.id) { screenRubric(i); return; }
                            screenMap();
                        }
                    }, [
                        el('span', { class: 'mza-swap__title', text: sub(o.title) + (o === base ? ' (исходная)' : '') }),
                        el('span', { class: 'mza-swap__note', text: sub(o.needFacts) })
                    ])
                ]);
            }))
        ]);
    }

    // ---------- фото: хранилище (IndexedDB, запасной вариант — память страницы) ----------
    var photoDb = null;
    var memPhotos = [];

    function photoRoles() {
        return DATA.photoRoles.filter(function (r) { return state.mode !== 'quick' || r.quick; });
    }

    function rolePhotos(roleId) {
        var list = PHOTOS.filter(function (p) { return p.role === roleId; });
        if (roleId === 'cover' && state.coverPhotoId) {
            list.sort(function (a, b) { return (b.id === state.coverPhotoId) - (a.id === state.coverPhotoId) || a.order - b.order; });
        }
        return list;
    }

    function objectUrl(blob) {
        var u = URL.createObjectURL(blob);
        objectUrls.push(u);
        return u;
    }

    function revokeUrls(keep) {
        objectUrls = objectUrls.filter(function (u) {
            if (keep && keep[u]) return true;
            URL.revokeObjectURL(u);
            return false;
        });
    }

    function idbReady() {
        if (photoDb) return Promise.resolve(photoDb);
        return new Promise(function (resolve) {
            if (!window.indexedDB) { resolve(null); return; }
            var req;
            try { req = indexedDB.open('lazurMagazine', 1); } catch (e) { resolve(null); return; }
            req.onupgradeneeded = function () { req.result.createObjectStore('photos', { keyPath: 'id' }); };
            req.onsuccess = function () { photoDb = req.result; resolve(photoDb); };
            req.onerror = function () { resolve(null); };
            req.onblocked = function () { resolve(null); };
        });
    }

    function idbDo(mode, fn) {
        return idbReady().then(function (db) {
            if (!db) return null;
            return new Promise(function (resolve, reject) {
                var tx = db.transaction('photos', mode);
                var result = fn(tx.objectStore('photos'));
                tx.oncomplete = function () { resolve(result && result.result !== undefined ? result.result : null); };
                tx.onerror = function () { reject(tx.error); };
            });
        }).catch(function () { return null; });
    }

    // Перечитать фото в кэш PHOTOS
    function refreshPhotos() {
        return idbReady().then(function (db) {
            if (!db) return memPhotos.slice();
            return idbDo('readonly', function (s) { return s.getAll(); }).then(function (r) { return r || []; });
        }).then(function (list) {
            PHOTOS = list.sort(function (a, b) { return a.order - b.order; });
            return PHOTOS;
        });
    }

    function photoPut(rec) {
        return idbReady().then(function (db) {
            if (!db) {
                var i = memPhotos.findIndex(function (p) { return p.id === rec.id; });
                if (i >= 0) memPhotos[i] = rec; else memPhotos.push(rec);
                return null;
            }
            return idbDo('readwrite', function (s) { return s.put(rec); });
        });
    }

    function photoDel(id) {
        return idbReady().then(function (db) {
            if (!db) { memPhotos = memPhotos.filter(function (p) { return p.id !== id; }); return null; }
            return idbDo('readwrite', function (s) { return s.delete(id); });
        });
    }

    function photosClear() {
        memPhotos = [];
        PHOTOS = [];
        return idbReady().then(function (db) {
            if (!db) return null;
            return idbDo('readwrite', function (s) { return s.clear(); });
        });
    }

    // createImageBitmap с imageOrientation и <img> в современных браузерах учитывают EXIF — фото не ложатся боком
    function loadBitmap(file) {
        function viaImg() {
            return new Promise(function (resolve, reject) {
                var u = URL.createObjectURL(file);
                var im = new Image();
                im.onload = function () { URL.revokeObjectURL(u); resolve(im); };
                im.onerror = function () { URL.revokeObjectURL(u); reject(new Error('bad')); };
                im.src = u;
            });
        }
        if (window.createImageBitmap) {
            return createImageBitmap(file, { imageOrientation: 'from-image' }).catch(viaImg);
        }
        return viaImg();
    }

    // Уменьшает фото до photoMaxSidePx по длинной стороне, перекодирует в JPEG; запоминает исходный размер
    function processPhoto(file, role) {
        var name = (file.name || '').toLowerCase();
        if (/heic|heif/.test(file.type) || /\.(heic|heif)$/.test(name)) {
            return Promise.reject(new Error('«' + file.name + '»: формат HEIC не поддерживается. Сохраните фото как JPEG и добавьте снова.'));
        }
        if (!/^image\/(jpeg|png|webp)$/.test(file.type) && !/\.(jpe?g|png|webp)$/.test(name)) {
            return Promise.reject(new Error('«' + file.name + '»: подходят только JPEG, PNG и WebP.'));
        }
        return loadBitmap(file).then(function (bmp) {
            var w = bmp.width || bmp.naturalWidth;
            var h = bmp.height || bmp.naturalHeight;
            var k = Math.min(1, (DATA.limits.photoMaxSidePx || 3500) / Math.max(w, h));
            var cw = Math.max(1, Math.round(w * k));
            var ch = Math.max(1, Math.round(h * k));
            var canvas = document.createElement('canvas');
            canvas.width = cw;
            canvas.height = ch;
            var ctx = canvas.getContext('2d');
            ctx.fillStyle = '#fff';
            ctx.fillRect(0, 0, cw, ch);
            ctx.drawImage(bmp, 0, 0, cw, ch);
            if (bmp.close) bmp.close();
            return new Promise(function (resolve, reject) {
                canvas.toBlob(function (blob) {
                    if (!blob) { reject(new Error('Не удалось обработать «' + file.name + '».')); return; }
                    resolve({ blob: blob, w: cw, h: ch, srcMax: Math.max(w, h), small: Math.max(w, h) < (role.minPx || 1500) });
                }, 'image/jpeg', 0.9);
            });
        }, function () {
            throw new Error('Не удалось открыть «' + file.name + '». Возможно, файл повреждён.');
        });
    }

    // ---------- панель одной роли фото (экран фото, экран рубрики, экран обложки) ----------
    function rolePanel(role, onChange) {
        var box = el('section', { class: 'mza-role', id: 'mza-role-' + role.id });
        var urls = [];
        var status = el('p', { class: 'mza-role__status', 'aria-live': 'polite' });
        var input = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: role.max > 1 ? 'multiple' : null, class: 'mza-file', 'aria-label': 'Выбрать фото: ' + role.title });

        function changed() {
            draw();
            if (onChange) onChange();
        }

        function draw() {
            urls.forEach(function (u) { URL.revokeObjectURL(u); });
            urls = [];
            while (box.firstChild) box.removeChild(box.firstChild);
            var list = rolePhotos(role.id);
            var later = !list.length && state.photoLater[role.id];
            var full = list.length >= role.max || PHOTOS.length >= DATA.limits.photosMax;
            box.className = 'mza-role' + (list.length ? ' is-done' : later ? ' is-later' : '');

            box.appendChild(el('div', { class: 'mza-role__head' }, [
                el('h3', { class: 'mza-role__title', text: role.title }),
                el('span', { class: 'mza-role__count', text: list.length ? list.length + ' из ' + role.max : later ? 'добавите позже' : 'до ' + role.max + ' фото' })
            ]));
            box.appendChild(el('p', { class: 'mza-hint', text: role.hint + '. Для печати — от ' + role.minPx + ' px по длинной стороне.' }));

            if (list.length) {
                var grid = el('div', { class: 'mza-photos' });
                list.forEach(function (p, i) {
                    var u = URL.createObjectURL(p.blob);
                    urls.push(u);
                    var cap = el('input', { type: 'text', class: 'mza-input mza-photo__cap', maxlength: '200', placeholder: 'Кто, где, когда', 'aria-label': 'Подпись к фото ' + (i + 1) });
                    cap.value = p.caption || '';
                    cap.addEventListener('input', function () { p.caption = cap.value; photoPut(p); });
                    var isMain = role.id === 'cover' && i === 0 && list.length > 1;
                    grid.appendChild(el('figure', { class: 'mza-photo' + (isMain ? ' is-main' : '') }, [
                        el('span', { class: 'mza-photo__frame' }, [el('img', { src: u, alt: p.caption || ('Фото ' + (i + 1) + ': ' + role.title) })]),
                        p.small ? el('p', { class: 'mza-photo__warn', text: 'Маленькое фото (' + p.srcMax + ' px) — в печати может быть нечётким' }) : null,
                        cap,
                        el('div', { class: 'mza-photo__actions' }, [
                            role.id === 'cover' && list.length > 1 ? (isMain
                                ? el('span', { class: 'mza-photo__main', text: '★ На обложке' })
                                : el('button', { type: 'button', class: 'mza-linkbtn', text: 'На обложку', onclick: function () { state.coverPhotoId = p.id; saveNow(); changed(); } }))
                                : null,
                            el('button', {
                                type: 'button', class: 'mza-linkbtn mza-linkbtn--danger', text: 'Удалить', onclick: function () {
                                    if (state.coverPhotoId === p.id) { state.coverPhotoId = ''; saveNow(); }
                                    photoDel(p.id).then(refreshPhotos).then(changed);
                                }
                            })
                        ])
                    ]));
                });
                box.appendChild(grid);
            }

            var addBtn = btn(list.length ? '+ Добавить ещё' : 'Добавить сейчас', list.length ? 'mza-btn--ghost mza-btn--small' : 'mza-btn--primary mza-btn--small', function () { input.click(); });
            addBtn.disabled = full;
            box.appendChild(el('div', { class: 'mza-actions mza-actions--tight' }, [
                addBtn,
                !list.length ? btn(later ? 'Всё-таки добавлю сейчас' : 'Добавлю позже', 'mza-btn--ghost mza-btn--small', function () {
                    if (later) delete state.photoLater[role.id]; else state.photoLater[role.id] = true;
                    saveNow();
                    changed();
                }) : null,
                input
            ]));
            if (full && list.length) status.textContent = list.length >= role.max ? 'Для этой рубрики достаточно фото.' : 'Достигнут общий предел — ' + DATA.limits.photosMax + ' фото.';
            box.appendChild(status);
        }

        input.addEventListener('change', function () {
            var files = Array.prototype.slice.call(input.files || []);
            input.value = '';
            if (!files.length) return;
            var room = Math.min(role.max - rolePhotos(role.id).length, DATA.limits.photosMax - PHOTOS.length);
            var queue = files.slice(0, Math.max(0, room));
            var errors = [];
            if (files.length > queue.length) errors.push('Добавлено ' + queue.length + ' из ' + files.length + ': больше не поместится.');
            var order = PHOTOS.reduce(function (m, p) { return Math.max(m, p.order); }, 0);
            var done = 0;
            status.textContent = 'Обрабатываем фото…';
            queue.reduce(function (chain, file) {
                return chain.then(function () {
                    status.textContent = 'Обрабатываем фото ' + (++done) + ' из ' + queue.length + '…';
                    return processPhoto(file, role).then(function (r) {
                        order += 1;
                        return photoPut({
                            id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
                            role: role.id, order: order, blob: r.blob, w: r.w, h: r.h, srcMax: r.srcMax, small: r.small, caption: ''
                        });
                    }, function (e) { errors.push(e.message); });
                });
            }, Promise.resolve()).then(function () {
                delete state.photoLater[role.id];
                saveNow();
                return refreshPhotos();
            }).then(function () {
                changed();
                status.textContent = errors.length ? errors.join(' ') : (queue.length ? 'Фото сохранены на этом устройстве.' : '');
                status.classList.toggle('is-error', errors.length > 0);
            });
        });

        draw();
        return box;
    }

    // ---------- экран 4: фото по ролям ----------
    function screenPhotos(focusRole) {
        var roles = photoRoles();
        var head = el('p', { class: 'mza-lead' });
        function updateHead() {
            var withPhotos = roles.filter(function (r) { return rolePhotos(r.id).length; }).length;
            head.textContent = 'Фото по рубрикам: так редактор сразу знает, что куда ставить. Готово ' + withPhotos + ' из ' + roles.length +
                '. Можно отправить анкету и без части фото — недостающие пришлёте позже.';
        }
        updateHead();
        render([
            el('div', { class: 'mza-topbar' }, [
                el('button', { type: 'button', class: 'mza-linkbtn', text: '← Карта журнала', onclick: screenMap }),
                el('span', { class: 'mza-topbar__count', text: 'Всего фото: до ' + DATA.limits.photosMax })
            ]),
            el('p', { class: 'mza-kick', text: 'Шаг 3 · фото' }),
            el('h1', { class: 'mza-h1', text: 'Фотографии ' + sub('{g:героя|героини}').replace('героя/героини', 'героев') }),
            head,
            el('p', { class: 'mza-note', text: 'Фото хранятся только на этом устройстве, в уменьшенном виде. Старые бумажные фото переснимите телефоном при дневном свете, ровно сверху, без вспышки.' }),
            el('div', { class: 'mza-roles' }, roles.map(function (r) { return rolePanel(r, updateHead); })),
            el('div', { class: 'mza-actions mza-actions--nav' }, [
                btn('← К карте', 'mza-btn--ghost', screenMap),
                btn('Дальше: обложка →', 'mza-btn--primary', screenCover)
            ])
        ]);
        if (focusRole) {
            var t = document.getElementById('mza-role-' + focusRole);
            if (t && t.scrollIntoView) t.scrollIntoView({ block: 'start' });
        }
    }

    // ---------- обложка: данные для MagazinePages.cover ----------
    function splitItems(text) {
        return String(text || '').split(/\n|;/).map(function (x) {
            return x.trim().replace(/^(?:[-–—•*]|\d{1,2}[.)])\s*/, '').replace(/^[«"„“]+|[»"”“]+$/g, '').trim();
        }).filter(Boolean);
    }

    function coverAnns() {
        var items = splitItems(state.answers.m38).slice(0, 4).map(function (x) {
            var m = x.split(/\s+[—–-]\s+/);
            return { t: m[0], s: m.slice(1).join(' — ') };
        });
        if (items.length) return items;
        // пока клиент не написал анонсы — рубрики номера (редактор потом напишет свои)
        return [
            { t: 'Главный материал', s: 'что о ' + sub('{g:нём|ней}') + ' говорят близкие' },
            { t: 'Тогда и сейчас', s: 'фотохроника' },
            { t: 'В цифрах', s: 'статистика года' },
            { t: 'Пожелания', s: 'от самых близких' }
        ];
    }

    function coverNums() {
        var qid = theme().replace && theme().replace.m17 ? theme().replace.m17[0] : 'm17';
        var items = splitItems(state.answers[qid]).map(function (x) {
            var m = x.split(/\s+[—–-]\s+|:\s+/);
            return m.length > 1 ? { n: m[m.length - 1].replace(/^[«"]|[»"]$/g, '').slice(0, 12), t: m.slice(0, -1).join(' ') } : null;
        }).filter(Boolean).slice(0, 4);
        return items.length ? items : [
            { n: '?', t: 'лет вместе' }, { n: '?', t: 'внуков' }, { n: '?', t: 'чашек чая в день' }, { n: '∞', t: 'любви близких' }
        ];
    }

    function coverSubtitle() {
        var s = splitItems(state.answers.m37)[0] || '';
        s = s.split(/»\s*,\s*«/)[0].replace(/^[«"]+|[»"]+$/g, '').trim();
        if (s) return s.slice(0, 48);
        var g = heroGender();
        return g === 'f' ? 'Наша героиня' : g === 'pair' ? 'Наши герои' : 'Наш герой';
    }

    function coverHtml(style) {
        var main = rolePhotos('cover')[0];
        var year = (parseDate(state.needBy) || new Date()).getFullYear();
        var d = {
            coverTitle: sub(coverTitleFor(theme())),
            subtitle: coverSubtitle(),
            heroName: state.heroName.trim() || 'Имя героя',
            issue: '№ 1 · ' + year,
            hero: state.hero,
            photos: { cover: main ? objectUrl(main.blob) : '' },
            cover: { price: 'Цена: бесценно', ann: coverAnns(), nums: coverNums(), badge: (state.answers.m46 || '').trim().slice(0, 20) }
        };
        return window.MagazinePages.cover(d, { style: style || state.coverStyle || 'gloss', draft: true });
    }

    // Рамка с обложкой: полоса 816×1145 с вылетами 11 px, показываем обрезной формат, масштаб по ширине рамки
    function coverBox(cls) {
        var box = el('div', { class: 'mza-cover ' + (cls || '') });
        function draw() {
            if (!window.MagazinePages) {
                box.textContent = '';
                box.appendChild(el('img', { src: IMG_DIR + 'cover.webp', alt: 'Пример обложки' }));
                return;
            }
            if (box.url) { URL.revokeObjectURL(box.url); objectUrls = objectUrls.filter(function (u) { return u !== box.url; }); }
            box.innerHTML = coverHtml();
            var im = box.querySelector('.mzj-sheet img');
            box.url = im && /^blob:/.test(im.getAttribute('src')) ? im.getAttribute('src') : '';
            if (!rolePhotos('cover').length) box.appendChild(el('span', { class: 'mza-cover__nophoto', text: 'Здесь будет ' + (heroGender() === 'pair' ? 'ваше' : sub('{g:его|её}')) + ' фото' }));
            fit();
        }
        function fit() {
            var sheet = box.querySelector('.mzj-sheet');
            if (!sheet || !box.clientWidth) return;
            var s = box.clientWidth / 794;
            sheet.style.transform = 'translate(' + (-11 * s) + 'px,' + (-11 * s) + 'px) scale(' + s + ')';
        }
        box.redraw = draw;
        box.fit = fit;
        draw();
        return box;
    }

    // ---------- экран 5: обложка ----------
    function screenCover() {
        var preview = coverBox('mza-cover--big');
        var styles = el('div', { class: 'mza-chips', role: 'radiogroup', 'aria-label': 'Стиль обложки' });
        function drawStyles() {
            while (styles.firstChild) styles.removeChild(styles.firstChild);
            DATA.coverStyles.forEach(function (cs) {
                var on = (state.coverStyle || 'gloss') === cs.id;
                styles.appendChild(el('button', {
                    type: 'button', class: 'mza-chip' + (on ? ' is-on' : ''), role: 'radio', 'aria-checked': on ? 'true' : 'false',
                    onclick: function () { state.coverStyle = cs.id; saveNow(); drawStyles(); preview.redraw(); }
                }, [el('b', { text: cs.title }), el('span', { text: cs.hint })]));
            });
        }
        drawStyles();

        var aiTools = [];
        function bound(qid, tag, attrs) {
            var a = { class: 'mza-input' + (tag === 'textarea' ? ' mza-textarea' : '') };
            for (var k in attrs) a[k] = attrs[k];
            var n = el(tag, a);
            n.value = state.answers[qid] || '';
            n.addEventListener('input', function () { state.answers[qid] = n.value; saveSoon(); preview.redraw(); });
            aiTools.push(AI ? AI.tools(qid, n) : null);
            return n;
        }
        function withAi(f) {
            var t = aiTools.shift();
            if (t) f.appendChild(t);
            return f;
        }
        var q37 = DATA.questions.m37;
        var q38 = DATA.questions.m38;

        render([
            el('div', { class: 'mza-topbar' }, [
                el('button', { type: 'button', class: 'mza-linkbtn', text: '← Карта журнала', onclick: function () { saveNow(); screenMap(); } })
            ]),
            el('p', { class: 'mza-kick', text: 'Шаг 4 · обложка' }),
            el('h1', { class: 'mza-h1', text: 'Обложка журнала' }),
            el('div', { class: 'mza-coverscreen' }, [
                el('div', { class: 'mza-coverscreen__form' }, [
                    el('h2', { class: 'mza-h2', text: 'Стиль' }),
                    styles,
                    el('h2', { class: 'mza-h2', text: 'Надписи' }),
                    withAi(field('Подзаголовок под названием', bound('m37', 'input', { type: 'text', maxlength: '60', placeholder: 'Например: ' + (example(q37).split(',')[0] || '«Наш папа»') }))),
                    withAi(field('Штамп: звание или главное достижение', bound('m46', 'input', { type: 'text', maxlength: '20', placeholder: 'Например: ' + (example(DATA.questions.m46).split(',')[0] || '«Шофёр 1-го класса»') }),
                        'До 20 знаков. Пусто — обложка без штампа.')),
                    withAi(field('Анонсы — каждый с новой строки', bound('m38', 'textarea', { rows: '4', maxlength: '600', placeholder: 'Как поймать щуку на 6 кг — и не упасть в воду\n32 года в одном цехе — секреты мастера' }),
                        'Можно «Заголовок — пояснение». Пусто — редактор напишет анонсы сам по вашим ответам.')),
                    state.coverStyle === 'business' ? el('p', { class: 'mza-note', text: 'Цифры на деловой обложке берутся из рубрики «В цифрах».' }) : null,
                    el('h2', { class: 'mza-h2', text: 'Фото' }),
                    rolePanel(byId(DATA.photoRoles, 'cover'), function () { preview.redraw(); })
                ]),
                el('div', { class: 'mza-coverscreen__preview' }, [
                    preview,
                    el('p', { class: 'mza-note', text: 'Черновик: окончательную обложку соберёт редактор — подберёт кадрирование и при необходимости уберёт фон за портретом.' })
                ])
            ]),
            savedLabel(),
            el('div', { class: 'mza-actions mza-actions--nav' }, [
                btn('← Фото', 'mza-btn--ghost', function () { saveNow(); screenPhotos(); }),
                btn('Дальше: объём и получение →', 'mza-btn--primary', function () { saveNow(); screenOrder(); })
            ])
        ]);
        preview.fit();
    }

    // ---------- блок на карте: мини-обложка и чек-лист фото ----------
    function mapExtras() {
        var mini = coverBox('mza-cover--mini');
        mini.addEventListener('click', screenCover);
        var style = byId(DATA.coverStyles, state.coverStyle) || DATA.coverStyles[0];
        var roles = photoRoles();
        setTimeout(mini.fit, 0);
        return el('div', { class: 'mza-extras' }, [
            el('div', { class: 'mza-extra mza-extra--cover' }, [
                mini,
                el('span', { class: 'mza-extra__body' }, [
                    el('span', { class: 'mza-extra__title', text: 'Обложка' }),
                    el('span', { class: 'mza-note', text: 'Стиль «' + style.title + '». ' + (rolePhotos('cover').length ? 'Фото есть.' : 'Нужно фото — лицо крупно.') }),
                    btn('Настроить обложку', 'mza-btn--ghost mza-btn--small', screenCover)
                ])
            ]),
            el('div', { class: 'mza-extra' }, [
                el('span', { class: 'mza-extra__title', text: 'Фото' }),
                el('ul', { class: 'mza-checklist' }, roles.map(function (r) {
                    var n = rolePhotos(r.id).length;
                    var st = n ? 'is-done' : state.photoLater[r.id] ? 'is-later' : 'is-empty';
                    return el('li', { class: st }, [
                        el('button', { type: 'button', class: 'mza-linkbtn', text: r.title, onclick: function () { screenPhotos(r.id); } }),
                        el('span', { text: n ? ' — ' + n : state.photoLater[r.id] ? ' — позже' : ' — нет' })
                    ]);
                })),
                btn('Добавить фото', 'mza-btn--ghost mza-btn--small', function () { screenPhotos(); })
            ])
        ]);
    }

    // ---------- экран 5: объём, тираж, получение ----------
    function fmtRub(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0₽'; }

    function volumeOf(pages) {
        return DATA.prices.volumes.filter(function (v) { return v.pages === pages; })[0] || null;
    }

    // Те же правила, что в magazine.php: срочность +50 % к журналу, доп. экземпляры по своей цене
    function orderPrice() {
        var o = state.order;
        var v = volumeOf(o.pages);
        if (!v) return 0;
        var base = o.urgent ? Math.round(v.price * (100 + DATA.prices.urgentPercent) / 100) : v.price;
        return base + (o.copies - 1) * v.extraCopy;
    }

    function orderDefaults() {
        var o = state.order;
        if (!volumeOf(o.pages)) o.pages = (byId(DATA.modes, state.mode) || {}).pages || 24;
        if (o.urgent === null) { var d = deadlines(); o.urgent = !!(d && d.late && !d.past); }
        if (!o.delivery) {
            o.delivery = isPickupCity() ? 'pickup' : 'cdek';
            if (o.delivery === 'cdek' && !o.cdekCity) o.cdekCity = state.city.trim();
        }
        o.copies = Math.max(1, Math.min(DATA.prices.copiesMax, parseInt(o.copies, 10) || 1));
    }

    function screenOrder() {
        orderDefaults();
        var o = state.order;
        var err = el('p', { class: 'mza-error', role: 'alert' });
        var total = el('p', { class: 'mza-total', 'aria-live': 'polite' });
        function drawTotal() {
            var v = volumeOf(o.pages);
            total.textContent = 'Итого по прайсу: ' + fmtRub(orderPrice()) +
                (o.copies > 1 ? ' (журнал и ещё ' + (o.copies - 1) + ' экз. по ' + fmtRub(v.extraCopy) + ')' : '') +
                (o.urgent ? ', срочно' : '') + (o.delivery === 'cdek' ? ' + доставка СДЭК' : '') + '.';
        }

        var volBox = el('div', { class: 'mza-modes mza-modes--3', role: 'radiogroup', 'aria-label': 'Объём журнала' });
        function drawVolumes() {
            while (volBox.firstChild) volBox.removeChild(volBox.firstChild);
            DATA.prices.volumes.forEach(function (v) {
                var on = o.pages === v.pages;
                volBox.appendChild(el('button', {
                    type: 'button', class: 'mza-mode' + (on ? ' is-on' : ''), role: 'radio', 'aria-checked': on ? 'true' : 'false',
                    onclick: function () { o.pages = v.pages; saveSoon(); drawVolumes(); drawTotal(); }
                }, [
                    el('span', { class: 'mza-mode__title', text: v.title + ' — ' + fmtRub(v.price) }),
                    el('span', { class: 'mza-mode__note', text: v.note + '; доп. экземпляр ' + fmtRub(v.extraCopy) })
                ]));
            });
        }
        drawVolumes();

        var copies = el('input', { class: 'mza-input mza-input--num', type: 'number', min: '1', max: String(DATA.prices.copiesMax), inputmode: 'numeric' });
        copies.value = String(o.copies);
        copies.addEventListener('input', function () {
            var n = parseInt(copies.value, 10);
            if (n >= 1) { o.copies = Math.min(DATA.prices.copiesMax, n); saveSoon(); drawTotal(); }
        });
        copies.addEventListener('change', function () { copies.value = String(o.copies); });

        var urgent = el('input', { type: 'checkbox', id: 'mza-urgent' });
        urgent.checked = !!o.urgent;
        urgent.addEventListener('change', function () { o.urgent = urgent.checked; saveSoon(); drawTotal(); });

        var cdekBox = el('div', { class: 'mza-fields' });
        var delBox = el('div', { class: 'mza-modes', role: 'radiogroup', 'aria-label': 'Получение' });
        function drawDelivery() {
            while (delBox.firstChild) delBox.removeChild(delBox.firstChild);
            DATA.delivery.forEach(function (d) {
                var on = o.delivery === d.id;
                delBox.appendChild(el('button', {
                    type: 'button', class: 'mza-mode' + (on ? ' is-on' : ''), role: 'radio', 'aria-checked': on ? 'true' : 'false',
                    onclick: function () { o.delivery = d.id; if (d.id === 'cdek' && !o.cdekCity) o.cdekCity = state.city.trim(); saveSoon(); drawDelivery(); drawTotal(); }
                }, [el('span', { class: 'mza-mode__title', text: d.title }), el('span', { class: 'mza-mode__note', text: d.note })]));
            });
            cdekBox.hidden = o.delivery !== 'cdek';
            while (cdekBox.firstChild) cdekBox.removeChild(cdekBox.firstChild);
            if (o.delivery === 'cdek') {
                var city = el('input', { class: 'mza-input', type: 'text', maxlength: '80', autocomplete: 'address-level2' });
                city.value = o.cdekCity;
                city.addEventListener('input', function () { o.cdekCity = city.value; saveSoon(); });
                var point = el('input', { class: 'mza-input', type: 'text', maxlength: '200', placeholder: 'Адрес пункта или «уточним по телефону»' });
                point.value = o.cdekPoint;
                point.addEventListener('input', function () { o.cdekPoint = point.value; saveSoon(); });
                cdekBox.appendChild(field('Город *', city));
                cdekBox.appendChild(field('Пункт выдачи СДЭК', point, 'Можно оставить пустым — уточним, когда свяжемся.'));
            }
        }
        drawDelivery();

        var ups = el('div', { class: 'mza-checks' }, DATA.upsells.map(function (u) {
            var cb = el('input', { type: 'checkbox' });
            cb.checked = o.upsells.indexOf(u.id) >= 0;
            cb.addEventListener('change', function () {
                o.upsells = o.upsells.filter(function (x) { return x !== u.id; });
                if (cb.checked) o.upsells.push(u.id);
                saveSoon();
            });
            return el('label', { class: 'mza-check' }, [cb, el('span', { text: u.title + (u.price ? ' — ' + fmtRub(u.price) : '') })]);
        }));

        var comment = el('textarea', { class: 'mza-input mza-textarea', rows: '3', maxlength: '1000', placeholder: 'Например: нужно 3 экземпляра — папе, бабушке и себе' });
        comment.value = o.comment;
        comment.addEventListener('input', function () { o.comment = comment.value; saveSoon(); });

        drawTotal();
        var d = deadlines();
        render([
            el('div', { class: 'mza-topbar' }, [
                el('button', { type: 'button', class: 'mza-linkbtn', text: '← Карта журнала', onclick: function () { saveNow(); screenMap(); } })
            ]),
            el('p', { class: 'mza-kick', text: 'Шаг 5 · объём и получение' }),
            el('h1', { class: 'mza-h1', text: 'Объём, тираж и получение' }),
            el('p', { class: 'mza-lead', text: 'В цену входят ' + DATA.prices.includes.charAt(0).toLowerCase() + DATA.prices.includes.slice(1) + ', ' + DATA.prices.revisionsIncluded + ' круга правок макета.' }),
            el('h2', { class: 'mza-h2', text: 'Объём' }),
            volBox,
            state.mode === 'quick' && o.pages > 16 ? el('p', { class: 'mza-note', text: 'В быстром режиме ответов хватает на 16 страниц. Для ' + o.pages + ' лучше перейти в подробный режим — или редактор добавит больше фото.' }) : null,
            el('h2', { class: 'mza-h2', text: 'Тираж' }),
            field('Сколько экземпляров', copies, 'Первый входит в цену, остальные — по цене доп. экземпляра.'),
            el('label', { class: 'mza-check' }, [urgent, el('span', { text: 'Срочно, за ' + DATA.prices.urgentWorkdays + ' рабочих дня (+' + DATA.prices.urgentPercent + ' % к цене журнала)' })]),
            d && !d.past ? el('p', { class: 'mza-deadline' + (d.late ? ' is-late' : ''), text: deadlineText() }) : null,
            el('h2', { class: 'mza-h2', text: 'Получение' }),
            delBox,
            cdekBox,
            el('h2', { class: 'mza-h2', text: 'К подарку' }),
            ups,
            el('p', { class: 'mza-note', text: 'Цену дополнений назовём, когда свяжемся.' }),
            field('Комментарий к заказу', comment),
            total,
            err,
            el('div', { class: 'mza-actions mza-actions--nav' }, [
                btn('← Обложка', 'mza-btn--ghost', function () { saveNow(); screenCover(); }),
                btn('Дальше: отправка →', 'mza-btn--primary', function () {
                    if (o.delivery === 'cdek' && !o.cdekCity.trim()) { err.textContent = 'Укажите город доставки СДЭК.'; return; }
                    saveNow();
                    refreshPhotos().then(screenSend, screenSend);
                })
            ])
        ]);
    }

    // ---------- экран 6: отправка ----------
    var pageLoadedAt = Date.now();
    var sendCtx = null; // { id, token, next } — чтобы «Повторить» продолжал с места сбоя
    var formToken = '';
    var formTokenAt = 0;

    // Пропуск формы (вместо капчи Google): GET mail.php?token, проверяет magazine.php. Живёт сутки, берём новый через 20 часов.
    function getFormToken() {
        if (formToken && Date.now() - formTokenAt < 20 * 3600 * 1000) return Promise.resolve(true);
        function attempt(n) {
            return fetch('mail.php?token=' + Date.now(), { cache: 'no-store' })
                .then(function (r) { return r.ok ? r.text() : ''; })
                .catch(function () { return ''; })
                .then(function (t) {
                    t = (t || '').trim();
                    if (/^\d+\.[0-9a-f]{32}$/.test(t)) { formToken = t; formTokenAt = Date.now(); return true; }
                    if (n < 3) return new Promise(function (res) { setTimeout(res, 1000 * n); }).then(function () { return attempt(n + 1); });
                    return false;
                });
        }
        return attempt(1);
    }

    function post(fd) {
        return fetch('magazine.php', { method: 'POST', body: fd })
            .then(function (r) { return r.json(); })
            .catch(function () { return { ok: false, net: true, error: 'Нет связи с сервером. Проверьте интернет и повторите.' }; });
    }

    function postRetry(fd, n) {
        n = n || 1;
        return post(fd).then(function (r) {
            if (r.net && n < 3) return new Promise(function (res) { setTimeout(res, 1500 * n); }).then(function () { return postRetry(fd, n + 1); });
            return r;
        });
    }

    // Вопросы с подстановками и ответы по рубрикам — сервер кладёт их в answers.doc и показывает в админке
    function sendSections() {
        return rubrics().map(function (r) {
            return {
                title: rubricTitle(r),
                items: r.qids.map(function (qid) {
                    var q = DATA.questions[qid];
                    var a = '';
                    if (q.type === 'wishes') {
                        a = state.wishes.filter(function (w) { return (w.text || '').trim(); }).map(function (w) {
                            var who = [w.name, w.who].filter(Boolean).join(', ');
                            return (who ? who + ': ' : '') + w.text.trim();
                        }).join('\n\n');
                    } else {
                        a = (state.answers[qid] || '').trim();
                    }
                    return { q: sub(q.text), a: a };
                })
            };
        });
    }

    function sendPhotos() {
        var coverId = state.coverPhotoId || (rolePhotos('cover')[0] || {}).id;
        return PHOTOS.slice(0, DATA.limits.photosMax).map(function (p) {
            return { blob: p.blob, role: p.role, caption: p.caption || '', cover: p.id === coverId };
        });
    }

    function screenSend() {
        var c = state.contacts;
        var o = state.order;
        var photos = sendPhotos();
        var tt = totals();

        var nameIn = el('input', { type: 'text', class: 'mza-input', maxlength: '50', autocomplete: 'name' });
        nameIn.value = c.name;
        var phoneIn = el('input', { type: 'tel', class: 'mza-input', maxlength: '30', autocomplete: 'tel', placeholder: '+7 ___ ___-__-__' });
        phoneIn.value = c.phone;
        var mailIn = el('input', { type: 'email', class: 'mza-input', maxlength: '100', autocomplete: 'email', placeholder: 'По желанию — пришлём макет' });
        mailIn.value = c.email;
        [[nameIn, 'name'], [phoneIn, 'phone'], [mailIn, 'email']].forEach(function (p) {
            p[0].addEventListener('input', function () { c[p[1]] = p[0].value; saveSoon(); });
        });

        var way = el('select', { class: 'mza-input' }, [
            ['any', 'Любой — звонок или сообщение'], ['whatsapp', 'Только WhatsApp или Telegram'],
            ['evening', 'Звонить после 18:00'], ['email', 'Писать на почту']
        ].map(function (x) { return el('option', { value: x[0], text: x[1] }); }));
        way.value = c.contactWay;
        way.addEventListener('change', function () { c.contactWay = way.value; saveNow(); });

        var example = el('input', { type: 'checkbox', id: 'mza-example' });
        example.checked = !!c.showAsExample;
        example.addEventListener('change', function () { c.showAsExample = example.checked; saveNow(); });
        var consent = el('input', { type: 'checkbox', id: 'mza-consent' });
        consent.checked = !!c.consent;
        consent.addEventListener('change', function () { c.consent = consent.checked; saveNow(); });
        var honey = el('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true', class: 'mza-honey' });

        var err = el('p', { class: 'mza-error', role: 'alert' });
        var progress = el('p', { class: 'mza-lead mza-sendprogress', 'aria-live': 'polite' });
        var sendBtn = btn('Отправить анкету', 'mza-btn--primary', send);
        var backBtn = btn('← Объём и получение', 'mza-btn--ghost', function () { saveNow(); screenOrder(); });

        function fail(msg, retry) {
            err.textContent = msg;
            sendBtn.disabled = false;
            backBtn.disabled = false;
            sendBtn.textContent = retry ? 'Повторить' : 'Отправить анкету';
            progress.textContent = '';
        }

        function validate() {
            if (!c.name.trim()) return 'Укажите ваше имя.';
            if (c.phone.replace(/\D/g, '').length < 10) return 'Укажите телефон, чтобы мы могли с вами связаться.';
            if (c.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) return 'Проверьте адрес почты.';
            if (c.contactWay === 'email' && !c.email.trim()) return 'Вы выбрали связь по почте — укажите адрес.';
            if (!c.consent) return 'Нужно согласие на обработку данных.';
            return '';
        }

        function uploadPhoto(i, attempt) {
            var p = photos[i];
            var fd = new FormData();
            fd.append('action', 'photo');
            fd.append('id', sendCtx.id);
            fd.append('token', sendCtx.token);
            fd.append('role', p.role);
            fd.append('caption', p.caption);
            fd.append('cover', p.cover ? '1' : '0');
            fd.append('photo', p.blob, 'photo.jpg');
            return post(fd).then(function (r) {
                if (r.ok) return r;
                if (attempt < 3) return new Promise(function (res) { setTimeout(res, attempt * 1000); }).then(function () { return uploadPhoto(i, attempt + 1); });
                return r;
            });
        }

        function runPhotos() {
            var chain = Promise.resolve({ ok: true });
            function step(i) {
                return function (prev) {
                    if (!prev.ok) return prev;
                    progress.textContent = 'Загружаем фото ' + (i + 1) + ' из ' + photos.length + '…';
                    return uploadPhoto(i, 1).then(function (r) {
                        if (r.ok) sendCtx.next = i + 1;
                        return r;
                    });
                };
            }
            for (var i = sendCtx.next; i < photos.length; i++) chain = chain.then(step(i));
            return chain;
        }

        function finish() {
            progress.textContent = 'Завершаем…';
            var fd = new FormData();
            fd.append('action', 'finish');
            fd.append('id', sendCtx.id);
            fd.append('token', sendCtx.token);
            return postRetry(fd);
        }

        function send() {
            err.textContent = '';
            var v = validate();
            if (v) { err.textContent = v; return; }
            sendBtn.disabled = true;
            backBtn.disabled = true;
            saveNow();

            var begin = Promise.resolve({ ok: true });
            if (!sendCtx) {
                progress.textContent = 'Отправляем ответы…';
                begin = getFormToken().then(function (ok) {
                    if (!ok) return { ok: false, error: 'Не удалось связаться с сайтом. Проверьте интернет и нажмите «Отправить анкету» ещё раз.' };
                    var wait = 2500 - (Date.now() - formTokenAt); // сервер не принимает пропуск моложе 2 секунд
                    return new Promise(function (res) { setTimeout(res, wait > 0 ? wait : 0); }).then(function () {
                        var a = {};
                        ['theme', 'heroName', 'gender', 'birthYear', 'giverRole', 'needBy', 'city', 'mode', 'profile', 'coverStyle', 'answers', 'wishes', 'swaps', 'photoLater']
                            .forEach(function (k) { a[k] = state[k]; });
                        a.gender = heroGender();
                        a.profile = profile();
                        var fd = new FormData();
                        fd.append('action', 'start');
                        fd.append('payload', JSON.stringify({
                            anketa: a,
                            sections: sendSections(),
                            order: o,
                            contacts: {
                                name: c.name.trim(), phone: c.phone.trim(), email: c.email.trim(),
                                contactWay: c.contactWay, showAsExample: !!c.showAsExample, consent: !!c.consent
                            },
                            photosCount: photos.length
                        }));
                        fd.append('website', honey.value);
                        fd.append('form_ts', String(Date.now() - pageLoadedAt));
                        fd.append('form_token', formToken);
                        return postRetry(fd);
                    });
                }).then(function (r) {
                    if (r.ok) sendCtx = { id: r.id, token: r.token, next: 0 };
                    return r;
                });
            }

            begin.then(function (r) { return r.ok ? runPhotos() : r; })
                .then(function (r) { return r.ok ? finish() : r; })
                .then(function (r) {
                    if (r.ok) { state.sentAt = Date.now(); state.moreLink = r.more || ''; sendCtx = null; saveNow(); screenDone(); }
                    else fail(r.error || 'Не удалось отправить. Повторите попытку.', !!sendCtx);
                });
        }

        var vol = volumeOf(o.pages);
        var noPhoto = photoRoles().filter(function (r) { return !rolePhotos(r.id).length; });
        var later = noPhoto.filter(function (r) { return state.photoLater[r.id]; }).map(function (r) { return r.title.toLowerCase(); });
        var none = noPhoto.filter(function (r) { return !state.photoLater[r.id]; }).map(function (r) { return r.title.toLowerCase(); });
        render([
            el('div', { class: 'mza-topbar' }, [
                el('button', { type: 'button', class: 'mza-linkbtn', text: '← Карта журнала', onclick: function () { saveNow(); screenMap(); } })
            ]),
            el('p', { class: 'mza-kick', text: 'Шаг 6 · отправка' }),
            el('h1', { class: 'mza-h1', text: 'Отправить анкету' }),
            el('ul', { class: 'mza-summary' }, [
                el('li', { text: 'Журнал: ' + state.heroName.trim() + ' — «' + sub(coverTitleFor(theme())) + '»' }),
                el('li', { text: 'Заполнено: ' + tt.pct + ' %' + (tt.pct < 50 ? ' — можно отправить и так, редактор уточнит недостающее' : '') }),
                el('li', { text: 'Фото: ' + photos.length + (later.length ? '; пришлю позже: ' + later.join(', ') : '') + (none.length ? '; без фото: ' + none.join(', ') : '') }),
                el('li', { text: (vol ? vol.title : '') + ', ' + o.copies + ' экз.' + (o.urgent ? ', срочно' : '') + ' — ' + fmtRub(orderPrice()) }),
                el('li', { text: o.delivery === 'cdek' ? 'СДЭК: ' + o.cdekCity.trim() + (o.cdekPoint.trim() ? ', ' + o.cdekPoint.trim() : '') : 'Самовывоз в Реже' })
            ]),
            state.mode === 'quick' && o.pages > 16 && tt.pct < 60 ? el('p', { class: 'mza-note', text: 'Ответов пока на 16 страниц. Можно отправить так — редактор добавит больше фото, — или выбрать 16 страниц.' }) : null,
            state.sentAt ? el('p', { class: 'mza-warn', text: 'Эта анкета уже отправлена ' + new Date(state.sentAt).toLocaleDateString('ru-RU') + '. Повторная отправка создаст вторую заявку.' }) : null,
            el('h2', { class: 'mza-h2', text: 'Ваши контакты' }),
            el('div', { class: 'mza-fields' }, [
                field('Ваше имя *', nameIn),
                field('Телефон *', phoneIn),
                field('Почта', mailIn),
                field('Как с вами связаться, чтобы не раскрыть сюрприз', way, 'Звоним и пишем только вам, не герою журнала.'),
                honey
            ]),
            el('div', { class: 'mza-checks' }, [
                el('label', { class: 'mza-check' }, [
                    consent,
                    el('span', null, [
                        'Я даю ',
                        el('a', { href: 'soglasie-zhurnal.html', target: '_blank', rel: 'noopener', text: 'согласие на обработку персональных данных' }),
                        ' — моих контактов, ответов и фотографий, включая сведения о герое журнала и других людях, — для подготовки и печати журнала, в том числе с помощью ИИ-сервиса (п. 3.1 согласия). Подтверждаю, что вправе передать эти сведения и фото. Через 90 дней после выдачи заказа материалы удаляются. *'
                    ])
                ]),
                el('label', { class: 'mza-check' }, [
                    example,
                    el('span', { text: 'Разрешаю показать журнал как пример работ — без фамилий и контактов (по желанию)' })
                ])
            ]),
            err,
            progress,
            el('div', { class: 'mza-actions mza-actions--nav' }, [backBtn, sendBtn])
        ]);
        getFormToken(); // заранее, пока посетитель заполняет контакты
    }

    function screenDone() {
        render([
            el('p', { class: 'mza-kick', text: 'Готово' }),
            el('h1', { class: 'mza-h1', text: 'Спасибо! Анкета у редактора' }),
            el('p', { class: 'mza-lead', text: 'Мы получили ответы и фото. Свяжемся с вами так, как вы попросили, — подтвердим объём, срок и цену. Макет пришлём на согласование примерно через 3 рабочих дня.' }),
            state.moreLink ? el('div', { class: 'mza-note' }, [
                el('p', null, [el('b', { text: 'Нашли ещё фото?' }), ' Догрузите их по этой ссылке — анкету заполнять заново не нужно.' +
                    (state.contacts.email.trim() ? ' Ссылку мы отправили и на почту.' : ' Сохраните её, например перешлите себе в мессенджер.')]),
                el('p', null, [el('a', { href: state.moreLink, target: '_blank', rel: 'noopener', text: state.moreLink, style: 'word-break:break-all' })]),
                btn('Скопировать ссылку', 'mza-btn--ghost mza-btn--small', function (e) {
                    var b = e.currentTarget;
                    var ok = function () { b.textContent = 'Скопировано'; };
                    if (navigator.clipboard) navigator.clipboard.writeText(state.moreLink).then(ok, function () { window.prompt('Скопируйте ссылку:', state.moreLink); });
                    else window.prompt('Скопируйте ссылку:', state.moreLink);
                })
            ]) : null,
            el('p', { class: 'mza-note', text: 'Ответы и фото пока остались на этом устройстве. Скачайте копию на память — после этого их можно удалить отсюда, особенно если компьютером пользуется герой журнала.' }),
            el('div', { class: 'mza-actions' }, [
                btn('Скачать копию ответов (Word)', 'mza-btn--primary', downloadDoc),
                btn('Удалить ответы и фото с этого устройства', 'mza-btn--ghost', resetAll),
                btn('К карте журнала', 'mza-btn--ghost', screenMap)
            ])
        ]);
    }

    // ---------- копия ответов (Word) ----------
    function escHtml(s) {
        return String(s).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }

    function buildDocHtml() {
        var t = theme();
        var h = [];
        h.push('<html><head><meta charset="utf-8"><title>Именной журнал</title>' +
            '<style>body{font-family:"PT Serif",Georgia,serif;font-size:12pt;line-height:1.45}h1{font-size:20pt}h2{font-size:15pt;margin-top:18pt;border-bottom:1px solid #999}' +
            '.q{font-weight:bold;margin:10pt 0 2pt}.a{margin:0 0 6pt}.e{color:#999}</style></head><body>');
        h.push('<h1>Именной журнал «' + escHtml(sub(coverTitleFor(t))) + '»</h1>');
        var info = [
            ['Герой', state.heroName],
            [heroGender() === 'pair' ? 'Год свадьбы' : 'Год рождения', state.birthYear],
            ['Кто заполняет', state.giverRole],
            ['Нужен к дате', parseDate(state.needBy) ? fmtDate(parseDate(state.needBy)) + '.' + parseDate(state.needBy).getFullYear() : ''],
            ['Город получения', state.city],
            ['Режим', (byId(DATA.modes, state.mode) || {}).title]
        ];
        h.push('<p>' + info.filter(function (x) { return x[1]; }).map(function (x) {
            return '<b>' + escHtml(x[0]) + ':</b> ' + escHtml(x[1]);
        }).join('<br>') + '</p>');
        var roles = photoRoles();
        h.push('<h2>Фото</h2><p>' + roles.map(function (r) {
            var ps = rolePhotos(r.id);
            var caps = ps.map(function (p) { return p.caption; }).filter(Boolean);
            return '<b>' + escHtml(r.title) + ':</b> ' + (ps.length ? ps.length + ' шт.' : state.photoLater[r.id] ? 'пришлю позже' : 'нет') +
                (caps.length ? ' (' + escHtml(caps.join('; ')) + ')' : '');
        }).join('<br>') + '</p><p class="e">Сами фото в эту копию не входят — они хранятся в браузере.</p>');
        h.push('<p><b>Обложка:</b> стиль «' + escHtml((byId(DATA.coverStyles, state.coverStyle) || DATA.coverStyles[0]).title) + '», подзаголовок «' + escHtml(coverSubtitle()) + '»</p>');
        rubrics().forEach(function (r) {
            h.push('<h2>' + escHtml(rubricTitle(r)) + '</h2>');
            r.qids.forEach(function (qid) {
                var q = DATA.questions[qid];
                h.push('<p class="q">' + escHtml(sub(q.text)) + '</p>');
                if (q.type === 'wishes') {
                    var ws = state.wishes.filter(function (w) { return (w.text || '').trim(); });
                    if (!ws.length) h.push('<p class="a e">— нет ответа —</p>');
                    ws.forEach(function (w) {
                        h.push('<p class="a"><b>' + escHtml([w.name, w.who].filter(Boolean).join(', ')) + ':</b> ' + escHtml(w.text).replace(/\n/g, '<br>') + '</p>');
                    });
                } else if (isAnswered(qid)) {
                    h.push('<p class="a">' + escHtml(state.answers[qid]).replace(/\n/g, '<br>') + '</p>');
                } else {
                    h.push('<p class="a e">— нет ответа —</p>');
                }
            });
        });
        h.push('<p class="e">Сохранено ' + new Date().toLocaleString('ru-RU') + '. Типография «Лазурь», lazurprint.ru</p></body></html>');
        return h.join('\n');
    }

    function downloadDoc() {
        saveNow();
        var blob = new Blob(['﻿', buildDocHtml()], { type: 'application/msword' });
        var name = 'imennoy-zhurnal-' + (state.heroName || 'otvety').replace(/[^\wа-яё-]+/gi, '-').slice(0, 40) + '.doc';
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 500);
    }

    function resetAll() {
        if (!window.confirm('Удалить все ответы с этого устройства и начать заново? Сначала можно скачать копию.')) return;
        state = defaultState();
        try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ничего */ }
        photosClear().then(screenStart);
    }

    // ---------- «Редактор журнала» (ИИ): что ему видно ----------
    // Карточка героя, текущая рубрика и вопрос, все заполненные ответы (сначала — текущей рубрики), роли и подписи фото.
    // Контакты, заказ и сами фото не уходят. Сервер обрезает ответы до 600 знаков, всего до 6 000.
    function aiContext(focusQid) {
        var list = rubrics();
        var cur = null;
        list.forEach(function (r) { if (!cur && focusQid && r.qids.indexOf(focusQid) >= 0) cur = r; });
        var ordered = cur ? [cur].concat(list.filter(function (r) { return r !== cur; })) : list;
        var answers = [];
        var seen = {};
        ordered.forEach(function (r) {
            r.qids.forEach(function (qid) {
                var q = DATA.questions[qid];
                if (seen[qid] || !q || q.type === 'wishes' || q.type === 'link' || !isAnswered(qid)) return;
                seen[qid] = 1;
                answers.push({ r: rubricTitle(r), q: sub(q.text), a: state.answers[qid] });
            });
        });
        // поля обложки (m37, m38, m46) не входят в рубрики анкеты, но тоже материал
        ['m37', 'm38', 'm46'].forEach(function (qid) {
            if (!seen[qid] && isAnswered(qid)) answers.push({ r: 'Обложка', q: sub(DATA.questions[qid].text), a: state.answers[qid] });
        });
        var photos = photoRoles().map(function (role) {
            var ps = rolePhotos(role.id);
            if (!ps.length) return '';
            var caps = ps.map(function (p) { return p.caption; }).filter(Boolean).slice(0, 5);
            return role.title + ': ' + ps.length + (caps.length ? ' («' + caps.join('», «') + '»)' : '');
        }).filter(Boolean).join('; ');
        return {
            hero: { theme: sub(coverTitleFor(theme())), name: state.heroName.trim(), gender: heroGender(), age: heroAge() || 0, giver: state.giverRole, city: state.city },
            rubric: cur ? rubricTitle(cur) : '',
            answers: answers,
            photos: photos,
            wishes: state.wishes.filter(function (w) { return (w.text || '').trim(); }).length
        };
    }

    function initAI() {
        if (typeof window.MagazineAI !== 'function' || !window.fetch) return;
        try {
            AI = window.MagazineAI({
                el: el,
                btn: btn,
                state: function () { return state; },
                save: saveNow,
                context: aiContext,
                question: function (qid) { return DATA.questions[qid]; },
                qText: function (qid) { return DATA.questions[qid] ? sub(DATA.questions[qid].text) : ''; }
            });
            AI.panel();
        } catch (e) { AI = null; }
    }

    // ---------- запуск ----------
    window.addEventListener('pagehide', function () { if (state) saveNow(); });

    fetch('magazine-data.json')
        .then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.json();
        })
        .then(function (data) {
            DATA = data;
            storageOk = checkStorage();
            state = loadState();
            applyHeroParam();
            initAI();
            return refreshPhotos().catch(function () { return []; });
        })
        .then(function () {
            if (state.started && state.theme && state.heroName.trim()) screenMap();
            else screenStart();
        })
        .catch(function () {
            while (app.firstChild) app.removeChild(app.firstChild);
            app.appendChild(el('p', { class: 'mza-error', text: 'Не удалось загрузить вопросы анкеты. Обновите страницу или позвоните нам.' }));
        });
})();
