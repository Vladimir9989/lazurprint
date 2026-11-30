/* global ozonStorage */
(() => {
    const form = document.querySelector('#ozon-capture');
    const pageOwner = document.currentScript.dataset.owner;
    const status = document.querySelector('#ozon-sync-status');
    const selected = document.querySelector('#ozon-selected-photos');
    const captureStatus = document.querySelector('#ozon-capture-status');
    const gallery = document.querySelector('#ozon-gallery');
    const camera = document.querySelector('#ozon-camera');
    const submit = form && form.querySelector('button[type="submit"]');
    let photos = [];
    let owner;
    let syncing = false;
    let saveInProgress = false;
    let addingPhotos = false;
    let captureOwner;
    let captureTimer;
    let previewUrls = [];
    let offlineReady = false;
    let authRequired = false;
    let syncAgain = false;

    function report(message) {
        status.textContent = message;
        status.hidden = !message;
    }

    function randomId(size) {
        return Array.from(crypto.getRandomValues(new Uint8Array(size)), byte => byte.toString(16).padStart(2, '0')).join('');
    }

    async function request(url, options, timeout) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeout);
        try {
            const response = await fetch(url, { ...options, cache: 'no-store', signal: controller.signal });
            const json = (response.headers.get('Content-Type') || '').includes('application/json');
            return { response, data: json ? await response.json() : null };
        } finally {
            clearTimeout(timer);
        }
    }

    async function refreshLocalList() {
        const rows = owner ? await ozonStorage.list(owner) : [];
        const list = document.querySelector('#ozon-local-drafts');
        if (list) {
            list.replaceChildren();
            for (const row of rows) {
                const item = document.createElement('li');
                item.textContent = `${row.fields.title} · фото: ${row.photos.length}`;
                list.append(item);
            }
            document.querySelector('#ozon-local-section').hidden = rows.length === 0;
        }
        return rows;
    }

    async function restoreCapture() {
        if (!form || captureOwner === owner) return;
        form.hidden = true;
        clearTimeout(captureTimer);
        const target = owner;
        const capture = await ozonStorage.capture(target);
        form.reset();
        photos = capture ? capture.photos : [];
        for (const [name, value] of Object.entries(capture ? capture.fields : {})) {
            if (form.elements.namedItem(name)) form.elements.namedItem(name).value = value;
        }
        captureOwner = target;
        renderFiles();
        captureStatus.textContent = photos.length ? 'Снимки восстановлены с телефона.' : '';
    }

    async function persistCapture() {
        if (!form || !owner || captureOwner !== owner || saveInProgress) return;
        clearTimeout(captureTimer);
        await ozonStorage.saveCapture(owner, { fields: Object.fromEntries(new FormData(form)), photos: photos.slice() });
    }

    function captureError() {
        captureStatus.textContent = 'Не удалось сохранить изменения на телефоне. Проверь свободное место.';
    }

    function showSynced(row) {
        const list = document.querySelector('#ozon-synced-drafts');
        if (!list) return;
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = 'ozon.php?id=' + row.id;
        link.textContent = row.fields.title;
        item.append(link);
        list.append(item);
        document.querySelector('#ozon-synced-section').hidden = false;
    }

    async function sync() {
        if (syncing) {
            syncAgain = true;
            return;
        }
        syncing = true;
        let failure = '';
        let synced = 0;
        try {
            if (!navigator.onLine) return;
            if (!form && !owner) return;
            const { response, data: auth } = await request('ozon-sync.php', {}, 10000);
            if (!response.ok || !auth || !auth.owner || !auth.token) {
                if (response.redirected || response.status === 401 || response.status === 403) {
                    authRequired = true;
                    await ozonStorage.setOwner(null);
                    if (form) form.hidden = true;
                    report('Войди в админку для синхронизации. Сохранённые на телефоне черновики останутся в браузере.');
                    return;
                }
                throw new Error('Нет связи с админкой.');
            }
            if ((pageOwner && pageOwner !== auth.owner) || (owner && owner !== auth.owner && saveInProgress)) {
                report('Аккаунт в админке сменился. Открой раздел заново.');
                return;
            }
            authRequired = false;
            owner = auth.owner;
            await ozonStorage.setOwner(owner);
            await restoreCapture();
            if (form) form.hidden = false;
            const rows = await refreshLocalList();
            if (rows.length) report('Переносим черновики в админку…');
            for (const row of rows) {
                for (const photo of row.photos.length ? row.photos : [null]) {
                    const body = new FormData();
                    for (const [key, value] of Object.entries(row.fields)) body.set(key, value);
                    body.set('csrf_token', auth.token);
                    body.set('owner', row.owner);
                    body.set('draft_id', row.id);
                    if (photo) {
                        body.set('photo_id', photo.id);
                        body.set('photo', photo.file, photo.name);
                    }
                    const result = await request('ozon-sync.php', { method: 'POST', body }, 90000);
                    if (!result.response.ok || !result.data || result.data.draft_id !== row.id) {
                        throw new Error(result.data && result.data.error || 'Не удалось перенести черновик. Синхронизация повторится.');
                    }
                }
                await ozonStorage.remove(row.id);
                showSynced(row);
                synced++;
            }
        } catch (error) {
            failure = error.name === 'AbortError' || error instanceof TypeError
                ? 'Пока нет связи с админкой.' : error.message;
        } finally {
            syncing = false;
            if (!authRequired) {
                try {
                    const remaining = await refreshLocalList();
                    if (form && owner) form.hidden = false;
                    if (failure || !navigator.onLine || remaining.length) {
                        report([failure || (!navigator.onLine ? 'Нет интернета.' : ''),
                            owner ? `На телефоне: ${remaining.length}. Они перенесутся, когда будет связь и помощник открыт.`
                                : 'Сначала открой помощник и войди в админку с интернетом.'].filter(Boolean).join(' '));
                    } else if (synced) {
                        report(`Перенесено в админку: ${synced}. Для ИИ-обработки открой черновик и нажми «Обработать фото».`);
                    } else if (form && offlineReady && !status.textContent.includes('Перенесено')) {
                        report('Можно снимать и сохранять без интернета.');
                    } else if (form && !offlineReady) {
                        report('Сохранение в открытой форме доступно. Открытие страницы без интернета пока не подтверждено.');
                    }
                } catch {
                    report('Хранилище телефона недоступно.');
                }
            }
            if (syncAgain) {
                syncAgain = false;
                sync();
            }
        }
    }

    function renderFiles() {
        for (const url of previewUrls) URL.revokeObjectURL(url);
        previewUrls = [];
        selected.replaceChildren();
        for (const [index, photo] of photos.entries()) {
            const row = document.createElement('li');
            const preview = document.createElement('img');
            preview.src = URL.createObjectURL(photo.file);
            preview.alt = '';
            previewUrls.push(preview.src);
            const name = document.createElement('span');
            name.textContent = photo.name;
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'btn btn--secondary btn--sm';
            remove.textContent = 'Убрать';
            remove.addEventListener('click', () => {
                if (saveInProgress || addingPhotos) return;
                photos.splice(index, 1);
                renderFiles();
                persistCapture().catch(captureError);
            });
            row.append(preview, name, remove);
            selected.append(row);
        }
    }

    async function selectFiles(event) {
        if (!owner || captureOwner !== owner || addingPhotos || saveInProgress) return;
        const files = Array.from(event.target.files);
        event.target.value = '';
        if (!files.length) return;
        addingPhotos = true;
        submit.disabled = true;
        camera.disabled = true;
        gallery.disabled = true;
        const warnings = [];
        const additions = [];
        const target = captureOwner;
        captureStatus.textContent = 'Сохраняем снимки на телефоне…';
        try {
            for (const file of files) {
                if (photos.length + additions.length >= 8) {
                    warnings.push('Для одного товара можно выбрать до восьми фото.');
                    break;
                }
                if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size || file.size > 12 * 1024 * 1024) {
                    warnings.push(`Не добавлено: ${file.name}. Подходит JPG, PNG или WebP до 12 МБ.`);
                    continue;
                }
                try {
                    await checkPhoto(file);
                    additions.push({ id: randomId(12), file, name: file.name });
                } catch (error) {
                    warnings.push(error.message);
                }
            }
            if (target !== captureOwner || target !== owner) return;
            photos = photos.concat(additions);
            renderFiles();
            if (additions.length) {
                await persistCapture();
                warnings.unshift(`Сохранено на телефоне: ${additions.length}.`);
            }
            captureStatus.textContent = warnings.join(' ');
        } catch {
            captureError();
        } finally {
            addingPhotos = false;
            submit.disabled = false;
            camera.disabled = false;
            gallery.disabled = false;
        }
    }

    function checkPhoto(file) {
        const url = URL.createObjectURL(file);
        return new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => image.naturalWidth * image.naturalHeight <= 40000000
                ? resolve() : reject(new Error('Разрешение снимка превышает 40 мегапикселей.'));
            image.onerror = () => reject(new Error('Один из выбранных снимков не открывается. Попробуй другой файл.'));
            image.src = url;
        }).finally(() => URL.revokeObjectURL(url));
    }

    async function save(event) {
        event.preventDefault();
        if (!owner || captureOwner !== owner || saveInProgress || addingPhotos) return;
        submit.disabled = true;
        saveInProgress = true;
        clearTimeout(captureTimer);
        captureStatus.textContent = 'Сохраняем на телефоне…';
        const currentPhotos = photos.slice();
        const draftOwner = owner;
        try {
            const fields = Object.fromEntries(new FormData(form));
            fields.title = fields.title.trim();
            if (!fields.title) throw new Error('Введи название товара.');
            for (const input of form.querySelectorAll('[inputmode="decimal"]')) {
                const value = fields[input.name].trim().replace(',', '.');
                if (value && (!/^[0-9]{1,8}(?:\.[0-9]{1,2})?$/.test(value) || Number(value) <= 0)) {
                    input.focus();
                    throw new Error(`Укажи положительное число в поле «${input.labels[0].textContent}».`);
                }
            }
            await Promise.all(currentPhotos.map(photo => checkPhoto(photo.file)));
            await ozonStorage.save({ id: randomId(16), owner: draftOwner, fields, photos: currentPhotos });
            form.reset();
            photos = [];
            renderFiles();
            captureStatus.textContent = 'Сохранено на телефоне.';
            if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
            await refreshLocalList();
            sync();
        } catch (error) {
            captureStatus.textContent = error.name === 'QuotaExceededError'
                ? 'На телефоне не хватает места для черновика. Снимки пока в форме.' : error.message || 'Не удалось сохранить на телефоне.';
        } finally {
            submit.disabled = false;
            saveInProgress = false;
        }
    }

    if (!window.indexedDB || !window.crypto || !('serviceWorker' in navigator)) {
        if (form) report('Этот браузер не поддерживает офлайн-режим помощника.');
        return;
    }
    if (form) {
        gallery.addEventListener('change', selectFiles);
        camera.addEventListener('change', selectFiles);
        form.addEventListener('submit', save);
        form.addEventListener('input', event => {
            if (!event.target.name) return;
            clearTimeout(captureTimer);
            captureTimer = setTimeout(() => persistCapture().catch(captureError), 250);
        });
    }
    navigator.serviceWorker.register('ozon-sw.js').then(() => navigator.serviceWorker.ready).then(() => {
        offlineReady = true;
        if (form && owner && navigator.onLine && !syncing && !authRequired) report('Можно снимать и сохранять без интернета.');
    }).catch(() => {});
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) persistCapture().catch(captureError);
        else sync();
    });
    setInterval(async () => {
        if (!document.hidden && owner && navigator.onLine && (await ozonStorage.list(owner).catch(() => [])).length) sync();
    }, 30000);

    (async () => {
        owner = pageOwner || await ozonStorage.owner();
        if (pageOwner) await ozonStorage.setOwner(pageOwner);
        if (form && owner) {
            await restoreCapture();
            if (!navigator.onLine) form.hidden = false;
            await refreshLocalList();
        }
        sync();
    })().catch(() => report('Хранилище телефона недоступно.'));
})();
