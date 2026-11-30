/* global indexedDB */
const ozonStorage = (() => {
    let connection;

    function database() {
        if (!connection) {
            connection = new Promise((resolve, reject) => {
                const request = indexedDB.open('lazur-ozon-offline', 1);
                request.onupgradeneeded = () => {
                    request.result.createObjectStore('settings');
                    const drafts = request.result.createObjectStore('drafts', { keyPath: 'id' });
                    drafts.createIndex('owner', 'owner');
                };
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });
        }
        return connection;
    }

    async function run(store, mode, operation) {
        const db = await database();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(store, mode);
            const request = operation(transaction.objectStore(store));
            transaction.oncomplete = () => resolve(request.result);
            transaction.onabort = () => reject(transaction.error || request.error);
        });
    }

    return {
        owner: () => run('settings', 'readonly', store => store.get('owner')),
        setOwner: owner => run('settings', 'readwrite', store => owner ? store.put(owner, 'owner') : store.delete('owner')),
        list: owner => run('drafts', 'readonly', store => store.index('owner').getAll(owner)),
        capture: owner => run('settings', 'readonly', store => store.get('capture:' + owner)),
        saveCapture: (owner, capture) => run('settings', 'readwrite', store => store.put(capture, 'capture:' + owner)),
        async save(draft) {
            const db = await database();
            return new Promise((resolve, reject) => {
                const transaction = db.transaction(['settings', 'drafts'], 'readwrite');
                transaction.objectStore('drafts').add(draft);
                transaction.objectStore('settings').delete('capture:' + draft.owner);
                transaction.oncomplete = resolve;
                transaction.onabort = () => reject(transaction.error);
            });
        },
        remove: id => run('drafts', 'readwrite', store => store.delete(id)),
    };
})();
