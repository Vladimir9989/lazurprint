// «Редактор журнала» — ИИ-помощник анкеты «Именной журнал» (этап 5, ТЗ docs/magazine-spec.md, раздел 8).
// Сервер — magazine-ai.php. Подключается ДО magazine-anketa.js; анкета после загрузки данных вызывает
// window.MagazineAI(api) и встраивает то, что он возвращает:
//   tools(qid, control)  — под вопросом: «Не знаю, что написать», «Придумать варианты», авто-уточнение после ответа;
//   rubricTools(slot)    — «Как это может выглядеть» для рубрик «Реклама», «Гороскоп», «Тест»;
//   gapsTools()          — на карте журнала: «Что проще дописать»;
//   chatTools(out, box)  — у пожеланий: другой вариант сообщения в семейный чат;
//   panel()              — плавающая кнопка «Редактор» со свободным вопросом.
// Всё, что предлагает помощник, клиент вставляет сам кнопкой «Вставить». Пока клиент не нажал «Понятно»
// в предупреждении про ИИ, в сервис ничего не уходит (и авто-уточнения нет).
(function () {
    window.MagazineAI = function (api) {
        var el = api.el;
        var btn = api.btn;
        var state = api.state;
        var URL_AI = 'magazine-ai.php';

        var ERR = {
            limit: 'Редактор на сегодня отдыхает — продолжайте сами, завтра он снова поможет.',
            unavailable: 'Редактор сейчас недоступен. Продолжайте сами — примеры под вопросами никуда не делись.',
            bad_answer: 'Редактор задумался и не нашёл ответа. Попробуйте ещё раз.',
            bad_request: 'Не получилось спросить редактора. Обновите страницу и попробуйте снова.',
            net: 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.'
        };

        // Какие кнопки «Придумать» у каких вопросов
        var CREATE = {
            m37: { field: 'cover_subtitle', label: 'Придумать подзаголовок', insert: 'set' },
            m38: { field: 'cover_teasers', label: 'Придумать анонсы', insert: 'line' },
            m46: { field: 'badge', label: 'Придумать штамп', insert: 'set' },
            m36: { field: 'nomination', label: 'Придумать номинацию', insert: 'set' },
            m17: { field: 'numbers_categories', label: 'Подсказать, что посчитать', insert: 'line' },
            p06: { field: 'numbers_categories', label: 'Подсказать, что посчитать', insert: 'line' }
        };
        var PREVIEW = {
            ad: { field: 'ad', label: 'Показать, какой может быть реклама' },
            horoscope: { field: 'horoscope', label: 'Показать пример гороскопа' },
            quiz: { field: 'quiz', label: 'Показать пример теста' }
        };
        var NO_STUCK = { wishes: 1, link: 1 };
        var askedFollowup = {}; // qid → текст ответа, по которому уже спрашивали (за время открытия страницы)

        function sid() {
            if (!/^[a-f0-9]{32}$/.test(state().aiSid || '')) {
                var a = new Uint8Array(16);
                (window.crypto || window.msCrypto).getRandomValues(a);
                state().aiSid = Array.prototype.map.call(a, function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
                api.save();
            }
            return state().aiSid;
        }

        // ---------- предупреждение про ИИ (один раз) ----------
        function ensureOk() {
            if (state().aiOk) return Promise.resolve(true);
            return new Promise(function (resolve) {
                var prev = document.activeElement;
                function close(ok) {
                    document.removeEventListener('keydown', onKey);
                    if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
                    if (ok) { state().aiOk = true; api.save(); }
                    if (prev && prev.focus) prev.focus();
                    resolve(ok);
                }
                function onKey(e) { if (e.key === 'Escape') close(false); }
                var okBtn = btn('Понятно, спросить', 'mza-btn--primary', function () { close(true); });
                var wrap = el('div', { class: 'mzai-dlg', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'mzai-dlg-t' }, [
                    el('div', { class: 'mzai-dlg__box' }, [
                        el('p', { class: 'mzai-dlg__title', id: 'mzai-dlg-t', text: 'Редактор — это программа на основе ИИ' }),
                        el('p', { text: 'Чтобы подсказать, редактор прочитает ваши ответы — без ваших контактов и без фото. Ответы уйдут в сервис искусственного интеллекта, его серверы могут быть за границей. Тексты журнала потом всё равно проверяет человек.' }),
                        el('p', { class: 'mza-note', text: 'Редактор только предлагает — в анкету ничего не попадёт, пока вы сами не нажмёте «Вставить».' }),
                        el('div', { class: 'mza-actions mza-actions--tight' }, [
                            okBtn,
                            btn('Не нужно', 'mza-btn--ghost', function () { close(false); })
                        ])
                    ])
                ]);
                wrap.addEventListener('click', function (e) { if (e.target === wrap) close(false); });
                document.addEventListener('keydown', onKey);
                document.body.appendChild(wrap);
                okBtn.focus();
            });
        }

        // ---------- запрос ----------
        function ask(mode, extra) {
            var body = api.context(extra && extra.qid);
            body.mode = mode;
            body.sid = sid();
            for (var k in extra) if (k !== 'qid') body[k] = extra[k];
            return fetch(URL_AI, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            })
                .then(function (r) { return r.json(); })
                .catch(function () { return { ok: false, error: 'net' }; })
                .then(function (r) {
                    if (r && r.ok && r.data) return r.data;
                    throw new Error(ERR[(r && r.error) || 'unavailable'] || ERR.unavailable);
                });
        }

        // Кнопка, которая на время запроса пишет «Редактор думает…»
        function runner(b, out, fn) {
            var label = b.textContent;
            return function () {
                ensureOk().then(function (ok) {
                    if (!ok) return;
                    b.disabled = true;
                    b.textContent = 'Редактор думает…';
                    clear(out);
                    out.hidden = true;
                    fn().catch(function (e) {
                        show(out, [el('p', { class: 'mzai-err', text: e.message })]);
                    }).then(function () {
                        b.disabled = false;
                        b.textContent = label;
                    });
                });
            };
        }

        function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }

        function show(out, nodes) {
            clear(out);
            out.appendChild(el('button', { type: 'button', class: 'mzai-box__x', 'aria-label': 'Закрыть подсказку', text: '×', onclick: function () { out.hidden = true; clear(out); } }));
            nodes.forEach(function (n) { if (n) out.appendChild(n); });
            out.hidden = false;
        }

        function head(text) { return el('p', { class: 'mzai-box__head', text: text }); }

        function setValue(control, value) {
            control.value = value;
            control.dispatchEvent(new Event('input', { bubbles: true }));
        }

        function addLine(control, line) {
            var v = control.value.replace(/\s+$/, '');
            setValue(control, (v ? v + '\n' : '') + line);
        }

        function box() { return el('div', { class: 'mzai-box', hidden: true, 'aria-live': 'polite' }); }

        // ---------- у вопроса ----------
        function tools(qid, control) {
            var q = api.question(qid);
            if (!q || !control) return null;
            var out = box();
            var row = el('div', { class: 'mzai-row' });
            var wrap = el('div', { class: 'mzai' }, [row, out]);
            var isText = control.tagName === 'TEXTAREA' || control.tagName === 'INPUT';

            if (qid === 'm35' && isText) {
                var bl = el('button', { type: 'button', class: 'mzai-btn', text: 'Собрать письмо из моих фраз' });
                bl.addEventListener('click', runner(bl, out, function () {
                    var mine = control.value.trim();
                    if (mine.length < 20) {
                        show(out, [el('p', { text: 'Напишите сначала хотя бы пару фраз своими словами — редактор соберёт из них письмо вашим голосом.' })]);
                        return Promise.resolve();
                    }
                    return ask('editor_letter', { qid: qid, current: mine, question: api.qText(qid) }).then(function (d) {
                        show(out, [
                            head('Черновик письма'),
                            el('p', { class: 'mzai-text', text: d.text }),
                            el('div', { class: 'mzai-row' }, [
                                el('button', {
                                    type: 'button', class: 'mzai-btn mzai-btn--ins', text: 'Вставить вместо моих фраз', onclick: function () {
                                        setValue(control, d.text);
                                        show(out, [
                                            el('p', { text: 'Вставлено — поправьте, как хотите.' }),
                                            el('button', { type: 'button', class: 'mzai-btn', text: 'Вернуть мой текст', onclick: function () { setValue(control, mine); out.hidden = true; } })
                                        ]);
                                    }
                                })
                            ])
                        ]);
                    });
                }));
                row.appendChild(bl);
            }

            var cr = CREATE[qid];
            if (cr && isText) {
                var bc = el('button', { type: 'button', class: 'mzai-btn', text: cr.label });
                bc.addEventListener('click', runner(bc, out, function () {
                    return ask('create', { qid: qid, field: cr.field, question: api.qText(qid) }).then(function (d) {
                        var all = [];
                        show(out, [head(cr.insert === 'line' ? 'Варианты — добавляйте понравившиеся' : 'Варианты — выберите один')].concat(d.variants.map(function (v) {
                            var line = v.text ? v.title + ' — ' + v.text : v.title;
                            if (cr.field === 'numbers_categories') line = v.title + ' — ';
                            var b = el('button', { type: 'button', class: 'mzai-btn mzai-btn--ins', text: 'Вставить' });
                            all.push(b);
                            b.addEventListener('click', function () {
                                var maxLen = parseInt(control.getAttribute('maxlength'), 10) || 3000;
                                if (cr.insert === 'set') {
                                    setValue(control, line.slice(0, maxLen));
                                    all.forEach(function (o) { o.disabled = false; o.textContent = 'Вставить'; });
                                } else addLine(control, line);
                                b.textContent = 'Вставлено';
                                b.disabled = true;
                                if (cr.field === 'numbers_categories') control.focus();
                            });
                            return el('div', { class: 'mzai-variant' }, [el('span', { text: line.replace(/ — $/, ' — …') }), b]);
                        })));
                    });
                }));
                row.appendChild(bc);
            }

            if (!NO_STUCK[q.type] && isText) {
                var bs = el('button', { type: 'button', class: 'mzai-btn mzai-btn--quiet', text: 'Не знаю, что написать' });
                bs.addEventListener('click', runner(bs, out, function () {
                    return ask('stuck', { qid: qid, question: api.qText(qid) }).then(function (d) {
                        show(out, [head('Попробуйте вспомнить')].concat([el('ul', { class: 'mzai-list' }, d.tips.map(function (t) { return el('li', { text: t }); }))]));
                    });
                }));
                row.appendChild(bs);
            }

            // Авто-уточнение: после ответа (поле потеряло фокус), только для развёрнутых вопросов и если ИИ уже разрешён
            if (q.type === 'text' && qid !== 'm35' && isText) {
                control.addEventListener('change', function () {
                    var v = control.value.trim();
                    if (!state().aiOk || v.length < 20 || v.length > 500 || askedFollowup[qid] === v) return;
                    askedFollowup[qid] = v;
                    ask('followup', { qid: qid, current: v, question: api.qText(qid) }).then(function (d) {
                        if (d.skip || !d.question || control.value.trim() !== v) return;
                        show(out, [
                            head('Редактор спрашивает'),
                            el('p', { class: 'mzai-text', text: d.question }),
                            el('button', {
                                type: 'button', class: 'mzai-btn', text: 'Дописать в ответ', onclick: function () {
                                    out.hidden = true;
                                    control.focus();
                                    var n = control.value.length;
                                    if (control.setSelectionRange) control.setSelectionRange(n, n);
                                }
                            })
                        ]);
                    }).catch(function () { /* уточнение необязательно — молча */ });
                });
            }

            return row.childNodes.length || q.type === 'text' ? wrap : null;
        }

        // ---------- рубрика: пример «Рекламы», «Гороскопа», «Теста» ----------
        function rubricTools(slot) {
            var p = PREVIEW[slot];
            if (!p) return null;
            var out = box();
            var b = el('button', { type: 'button', class: 'mzai-btn', text: p.label });
            b.addEventListener('click', runner(b, out, function () {
                return ask('create', { field: p.field, rubric: slot }).then(function (d) {
                    var nodes = [head('Пример по вашим ответам')];
                    d.variants.forEach(function (v) {
                        if (p.field === 'quiz') {
                            nodes.push(el('ol', { class: 'mzai-quiz' }, (v.questions || []).map(function (q) {
                                return el('li', {}, [
                                    el('b', { text: q.q }),
                                    el('span', { text: q.options.map(function (o, i) { return (i === q.answer ? '✓ ' : '') + o; }).join(' · ') })
                                ]);
                            })));
                        } else {
                            nodes.push(el('div', { class: 'mzai-sample' }, [el('b', { text: v.title }), v.text ? el('p', { text: v.text }) : null]));
                        }
                    });
                    nodes.push(el('p', { class: 'mza-note', text: 'Это только пример. Окончательный текст редакция напишет по вашим ответам — чем больше в них фактов и случаев, тем смешнее и точнее получится.' }));
                    show(out, nodes);
                });
            }));
            return el('div', { class: 'mzai mzai--rubric' }, [el('div', { class: 'mzai-row' }, [b]), out]);
        }

        // ---------- карта: чего не хватает ----------
        function gapsTools() {
            var out = box();
            var b = el('button', { type: 'button', class: 'mzai-btn', text: 'Спросить редактора, что проще дописать' });
            b.addEventListener('click', runner(b, out, function () {
                return ask('gaps', {}).then(function (d) {
                    if (!d.gaps.length) { show(out, [el('p', { text: 'Редактор считает, что материала хватает. Можно добавить фото или подробности по желанию.' })]); return; }
                    show(out, [head('Что проще всего дописать')].concat([el('ul', { class: 'mzai-list mzai-list--gaps' }, d.gaps.map(function (g) {
                        return el('li', {}, [el('b', { text: g.rubric }), g.why ? el('span', { text: g.why }) : null, g.ask ? el('span', { class: 'mzai-ask', text: g.ask }) : null]);
                    }))]));
                });
            }));
            return el('div', { class: 'mzai mzai--map' }, [el('div', { class: 'mzai-row' }, [b]), out]);
        }

        // ---------- пожелания: сообщение в семейный чат ----------
        function chatTools(outArea, chatBox, by) {
            var err = el('p', { class: 'mzai-err', hidden: true });
            var b = el('button', { type: 'button', class: 'mzai-btn', text: 'Другой вариант от редактора' });
            var label = b.textContent;
            b.addEventListener('click', function () {
                ensureOk().then(function (ok) {
                    if (!ok) return;
                    b.disabled = true;
                    b.textContent = 'Редактор думает…';
                    err.hidden = true;
                    ask('family_chat', { text: by ? 'пожелания нужны до ' + by : 'срок не указан' }).then(function (d) {
                        outArea.value = d.text;
                        chatBox.hidden = false;
                    }).catch(function (e) {
                        err.textContent = e.message;
                        err.hidden = false;
                    }).then(function () { b.disabled = false; b.textContent = label; });
                });
            });
            return el('div', { class: 'mzai-row' }, [b, err]);
        }

        // ---------- панель «Редактор»: свободный вопрос ----------
        var panelEl = null;
        function panel() {
            if (panelEl) return panelEl;
            var log = el('div', { class: 'mzai-panel__log', 'aria-live': 'polite' }, [
                el('p', { class: 'mzai-msg mzai-msg--ai', text: 'Здравствуйте! Я редактор журнала. Спросите, как лучше рассказать о герое, какое фото выбрать для обложки или с чего начать.' })
            ]);
            var ta = el('textarea', { class: 'mza-input mzai-panel__ta', rows: '2', maxlength: '500', placeholder: 'Ваш вопрос редактору', 'aria-label': 'Вопрос редактору' });
            var send = btn('Спросить', 'mza-btn--primary mza-btn--small', submit);
            ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } });

            function submit() {
                var text = ta.value.trim();
                if (!text || send.disabled) return;
                ensureOk().then(function (ok) {
                    if (!ok) return;
                    log.appendChild(el('p', { class: 'mzai-msg mzai-msg--me', text: text }));
                    ta.value = '';
                    send.disabled = true;
                    var wait = el('p', { class: 'mzai-msg mzai-msg--ai is-wait', text: 'Редактор думает…' });
                    log.appendChild(wait);
                    log.scrollTop = log.scrollHeight;
                    ask('free', { text: text }).then(function (d) {
                        wait.textContent = d.text;
                    }).catch(function (e) {
                        wait.textContent = e.message;
                        wait.classList.add('is-err');
                    }).then(function () {
                        wait.classList.remove('is-wait');
                        send.disabled = false;
                        log.scrollTop = log.scrollHeight;
                    });
                });
            }

            var toggle = el('button', { type: 'button', class: 'mzai-fab', 'aria-expanded': 'false', 'aria-controls': 'mzai-panel' }, [
                el('span', { class: 'mzai-fab__dot', 'aria-hidden': 'true' }), 'Редактор'
            ]);
            var sheet = el('section', { class: 'mzai-panel', id: 'mzai-panel', hidden: true, 'aria-label': 'Редактор журнала' }, [
                el('div', { class: 'mzai-panel__head' }, [
                    el('p', { class: 'mzai-panel__title', text: 'Редактор журнала' }),
                    el('button', { type: 'button', class: 'mzai-box__x', 'aria-label': 'Свернуть', text: '×', onclick: function () { open(false); } })
                ]),
                log,
                el('div', { class: 'mzai-panel__form' }, [ta, send]),
                el('p', { class: 'mzai-panel__note', text: 'Программа на основе ИИ, тексты проверяет человек. Цены и сроки — на шаге «Объём и получение».' })
            ]);
            function open(on) {
                sheet.hidden = !on;
                toggle.setAttribute('aria-expanded', on ? 'true' : 'false');
                toggle.hidden = on;
                if (on) ta.focus(); else toggle.focus();
            }
            toggle.addEventListener('click', function () { open(true); });
            panelEl = el('div', { class: 'mzai-dock' }, [toggle, sheet]);
            document.body.appendChild(panelEl);
            return panelEl;
        }

        return { tools: tools, rubricTools: rubricTools, gapsTools: gapsTools, chatTools: chatTools, panel: panel };
    };
})();
