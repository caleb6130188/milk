(function () {
    'use strict';
    const DEFAULTS = {
        nicknameSelfPool: [],
        nicknameForMePool: [],
        nicknameSelfCurrent: '',
        nicknameForMeCurrent: '',
        nicknameSelfIntervalMinHours: 24,
        nicknameSelfIntervalMaxHours: 72,
        nicknameSelfChance: 50,
        nicknameForMeIntervalMinHours: 24,
        nicknameForMeIntervalMaxHours: 72,
        nicknameForMeChance: 50,
        nicknameSelfNextCheck: null,
        nicknameForMeNextCheck: null
    };
    let timer = null;
    const $ = id => document.getElementById(id);
    const cleanPool = value => Array.isArray(value) ? value.map(v => String(v || '').trim()).filter(Boolean) : [];
    const escapeHTML = value => String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    function ensureDefaults() {
        Object.keys(DEFAULTS).forEach(key => {
            if (settings[key] === undefined || settings[key] === null) settings[key] = Array.isArray(DEFAULTS[key]) ? [] : DEFAULTS[key];
        });
        settings.nicknameSelfPool = cleanPool(settings.nicknameSelfPool);
        settings.nicknameForMePool = cleanPool(settings.nicknameForMePool);
    }
    function randomBetween(min, max) {
        min = Math.max(1, Number(min) || 1);
        max = Math.max(min, Number(max) || min);
        return min + Math.random() * (max - min);
    }
    function schedule(key, minKey, maxKey) {
        const hours = randomBetween(settings[minKey], settings[maxKey]);
        settings[key] = Date.now() + hours * 3600000;
    }
    function updateHeader() {
        const partner = $('partner-chosen-nickname');
        const mine = $('my-chosen-nickname');
        if (partner) {
            partner.textContent = settings.nicknameSelfCurrent || '';
            partner.hidden = !settings.nicknameSelfCurrent;
        }
        if (mine) {
            mine.textContent = settings.nicknameForMeCurrent || '';
            mine.hidden = !settings.nicknameForMeCurrent;
        }
    }
    window.updateNicknameHeader = updateHeader;
    function emitChange(kind, oldName, newName) {
        const label = kind === 'self' ? '梦角更换了自己的昵称' : '梦角更换了给你的称呼';
        if (typeof addMessage === 'function') {
            addMessage({
                id: Date.now() + Math.floor(Math.random() * 1000),
                sender: null,
                type: 'system',
                timestamp: new Date(),
                text: escapeHTML(label) + '：' + '「' + escapeHTML(oldName || '未设置') + '」 → 「' + escapeHTML(newName) + '」'
            });
        }
    }
    function runOne(kind) {
        const isSelf = kind === 'self';
        const poolKey = isSelf ? 'nicknameSelfPool' : 'nicknameForMePool';
        const currentKey = isSelf ? 'nicknameSelfCurrent' : 'nicknameForMeCurrent';
        const nextKey = isSelf ? 'nicknameSelfNextCheck' : 'nicknameForMeNextCheck';
        const minKey = isSelf ? 'nicknameSelfIntervalMinHours' : 'nicknameForMeIntervalMinHours';
        const maxKey = isSelf ? 'nicknameSelfIntervalMaxHours' : 'nicknameForMeIntervalMaxHours';
        const chanceKey = isSelf ? 'nicknameSelfChance' : 'nicknameForMeChance';
        const pool = cleanPool(settings[poolKey]);
        if (!pool.length) {
            settings[nextKey] = null;
            return false;
        }
        if (!settings[currentKey]) settings[currentKey] = pool[Math.floor(Math.random() * pool.length)];
        else if (Math.random() * 100 < Math.max(0, Math.min(100, Number(settings[chanceKey]) || 0))) {
            const candidates = pool.filter(name => name !== settings[currentKey]);
            if (candidates.length) {
                const previous = settings[currentKey];
                const next = candidates[Math.floor(Math.random() * candidates.length)];
                settings[currentKey] = next;
                emitChange(kind, previous, next);
            }
        }
        schedule(nextKey, minKey, maxKey);
        return true;
    }
    function checkSchedules() {
        const now = Date.now();
        let changed = false;
        if (settings.nicknameSelfPool.length && (!settings.nicknameSelfNextCheck || now >= Number(settings.nicknameSelfNextCheck))) changed = runOne('self') || changed;
        if (settings.nicknameForMePool.length && (!settings.nicknameForMeNextCheck || now >= Number(settings.nicknameForMeNextCheck))) changed = runOne('forMe') || changed;
        if (changed) {
            updateHeader();
            if (typeof throttledSaveData === 'function') throttledSaveData();
        }
    }
    function startScheduler(resetMissing) {
        ensureDefaults();
        if (resetMissing) {
            if (settings.nicknameSelfPool.length && !settings.nicknameSelfNextCheck) schedule('nicknameSelfNextCheck', 'nicknameSelfIntervalMinHours', 'nicknameSelfIntervalMaxHours');
            if (settings.nicknameForMePool.length && !settings.nicknameForMeNextCheck) schedule('nicknameForMeNextCheck', 'nicknameForMeIntervalMinHours', 'nicknameForMeIntervalMaxHours');
        }
        checkSchedules();
        if (timer) clearInterval(timer);
        timer = setInterval(checkSchedules, 60000);
    }
    function setInput(id, value) { const el = $(id); if (el) el.value = value == null ? '' : String(value); }
    function renderCurrent() {
        const a = $('nickname-self-current'), b = $('nickname-for-me-current');
        if (a) a.textContent = '当前昵称：' + (settings.nicknameSelfCurrent || '尚未选择');
        if (b) b.textContent = '当前称呼：' + (settings.nicknameForMeCurrent || '尚未选择');
    }
    function openSettings() {
        ensureDefaults();
        setInput('nickname-self-pool', settings.nicknameSelfPool.join('\n'));
        setInput('nickname-for-me-pool', settings.nicknameForMePool.join('\n'));
        setInput('nickname-self-min', settings.nicknameSelfIntervalMinHours);
        setInput('nickname-self-max', settings.nicknameSelfIntervalMaxHours);
        setInput('nickname-self-chance', settings.nicknameSelfChance);
        setInput('nickname-for-me-min', settings.nicknameForMeIntervalMinHours);
        setInput('nickname-for-me-max', settings.nicknameForMeIntervalMaxHours);
        setInput('nickname-for-me-chance', settings.nicknameForMeChance);
        renderCurrent();
        if (typeof showModal === 'function') showModal($('nickname-settings-modal'));
        else if ($('nickname-settings-modal')) $('nickname-settings-modal').style.display = 'flex';
    }
    function numberValue(id, fallback, min, max) {
        const n = Number($(id).value);
        return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
    }
    function saveSettings() {
        const selfPool = cleanPool(($('nickname-self-pool').value || '').split(/\r?\n/));
        const forMePool = cleanPool(($('nickname-for-me-pool').value || '').split(/\r?\n/));
        settings.nicknameSelfPool = selfPool;
        settings.nicknameForMePool = forMePool;
        settings.nicknameSelfIntervalMinHours = numberValue('nickname-self-min', 24, 1, 8760);
        settings.nicknameSelfIntervalMaxHours = Math.max(settings.nicknameSelfIntervalMinHours, numberValue('nickname-self-max', 72, 1, 8760));
        settings.nicknameSelfChance = numberValue('nickname-self-chance', 50, 0, 100);
        settings.nicknameForMeIntervalMinHours = numberValue('nickname-for-me-min', 24, 1, 8760);
        settings.nicknameForMeIntervalMaxHours = Math.max(settings.nicknameForMeIntervalMinHours, numberValue('nickname-for-me-max', 72, 1, 8760));
        settings.nicknameForMeChance = numberValue('nickname-for-me-chance', 50, 0, 100);
        if (!selfPool.includes(settings.nicknameSelfCurrent)) settings.nicknameSelfCurrent = selfPool.length ? selfPool[Math.floor(Math.random() * selfPool.length)] : '';
        if (!forMePool.includes(settings.nicknameForMeCurrent)) settings.nicknameForMeCurrent = forMePool.length ? forMePool[Math.floor(Math.random() * forMePool.length)] : '';
        settings.nicknameSelfNextCheck = selfPool.length ? null : null;
        settings.nicknameForMeNextCheck = forMePool.length ? null : null;
        if (selfPool.length) schedule('nicknameSelfNextCheck', 'nicknameSelfIntervalMinHours', 'nicknameSelfIntervalMaxHours');
        if (forMePool.length) schedule('nicknameForMeNextCheck', 'nicknameForMeIntervalMinHours', 'nicknameForMeIntervalMaxHours');
        updateHeader();
        renderCurrent();
        if (typeof throttledSaveData === 'function') throttledSaveData();
        if (typeof showNotification === 'function') showNotification('昵称设置已保存', 'success');
        if (typeof hideModal === 'function') hideModal($('nickname-settings-modal'));
    }
    window.initNicknameSettings = function () {
        ensureDefaults();
        const entry = $('nickname-settings-entry');
        const save = $('nickname-settings-save');
        const cancel = $('nickname-settings-cancel');
        if (entry) entry.addEventListener('click', openSettings);
        if (save) save.addEventListener('click', saveSettings);
        if (cancel) cancel.addEventListener('click', () => hideModal($('nickname-settings-modal')));
        updateHeader();
    };
    window.initializeNicknameScheduler = function () { startScheduler(true); };
})();