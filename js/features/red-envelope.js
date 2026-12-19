(function () {
    'use strict';
    const DEFAULTS = { redEnvelopeMin: 0.01, redEnvelopeMax: 200, redEnvelopeChance: 20 };
    const money = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
    const getSetting = key => {
        if (typeof settings !== 'object' || !settings) return DEFAULTS[key];
        if (settings[key] === undefined || settings[key] === null || settings[key] === '') settings[key] = DEFAULTS[key];
        return Number(settings[key]);
    };
    window.escapeRedEnvelopeText = function (value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    };
    function persist() {
        if (typeof throttledSaveData === 'function') throttledSaveData();
    }
    function getGreetingPool() {
        const source = Array.isArray(window.customReplies) ? window.customReplies : (typeof customReplies !== 'undefined' ? customReplies : []);
        return source.map(item => typeof item === 'string' ? item : (item && (item.text || item.content || item.reply || item.value)) || '')
            .map(item => String(item).trim()).filter(Boolean);
    }
    function randomGreeting() {
        const pool = getGreetingPool();
        return pool.length ? pool[Math.floor(Math.random() * pool.length)] : '';
    }
    function randomAmount() {
        const min = Math.max(0.01, money(getSetting('redEnvelopeMin')));
        const max = Math.max(min, money(getSetting('redEnvelopeMax')));
        const low = Math.round(min * 100), high = Math.round(max * 100);
        return (low + Math.floor(Math.random() * (high - low + 1))) / 100;
    }
    function createEnvelope(sender, amount, greeting) {
        const msg = {
            id: 'redenv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
            sender: sender, type: 'red_envelope', amount: money(amount),
            greeting: String(greeting || ''), status: 'unclaimed',
            timestamp: new Date(), favorited: false, replyTo: null
        };
        if (typeof addMessage === 'function') addMessage(msg);
        if (typeof throttledSaveData === 'function') throttledSaveData();
        if (typeof playSound === 'function') playSound('message');
        return msg;
    }
    window.maybeSendRandomRedEnvelope = function () {
        const greeting = randomGreeting();
        if (!greeting) return;
        const chance = Math.max(0, Math.min(100, getSetting('redEnvelopeChance')));
        if (Math.random() * 100 >= chance) return;
        const amount = randomAmount();
        window.setTimeout(() => createEnvelope(null, amount, greeting), 450);
    };
    function ensureModal() {
        if (document.getElementById('red-envelope-modal')) return;
        const modal = document.createElement('div');
        modal.id = 'red-envelope-modal';
        modal.className = 'red-envelope-modal';
        modal.innerHTML = '<div class="red-envelope-dialog"><div class="red-envelope-dialog-head"><strong>红包</strong><button type="button" data-close>×</button></div>' +
            '<label>金额（元）<input id="red-envelope-amount" type="number" min="0.01" step="0.01" value="8.88"></label>' +
            '<label>祝福语<input id="red-envelope-greeting" type="text" maxlength="120" placeholder="写一句祝福语"></label>' +
            '<div class="red-envelope-dialog-actions"><button type="button" data-close>取消</button><button type="button" id="red-envelope-send">发送红包</button></div></div>';
        document.body.appendChild(modal);
        modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('[data-close]')) modal.classList.remove('open'); });
        modal.querySelector('#red-envelope-send').addEventListener('click', () => {
            const amount = money(document.getElementById('red-envelope-amount').value);
            const greeting = document.getElementById('red-envelope-greeting').value.trim();
            if (!Number.isFinite(amount) || amount < 0.01) { showNotification('请输入有效金额', 'warning'); return; }
            if (!greeting) { showNotification('请填写祝福语', 'warning'); return; }
            createEnvelope('user', amount, greeting);
            modal.classList.remove('open');
            showNotification('红包已发送', 'success');
        });
    }
    function openSendModal() {
        ensureModal();
        const modal = document.getElementById('red-envelope-modal');
        modal.classList.add('open');
    }
    function ensureSettingsModal() {
        if (document.getElementById('red-envelope-settings')) return;
        const modal = document.createElement('div');
        modal.id = 'red-envelope-settings';
        modal.className = 'red-envelope-modal';
        modal.innerHTML = '<div class="red-envelope-dialog"><div class="red-envelope-dialog-head"><strong>红包设置</strong><button type="button" data-close>×</button></div>' +
            '<p class="red-envelope-help">对方每次在你发送消息后进行一次独立概率判定。祝福语仅从你的主字卡库随机抽取。</p>' +
            '<label>最低金额（元）<input id="re-min" type="number" min="0.01" step="0.01"></label>' +
            '<label>最高金额（元）<input id="re-max" type="number" min="0.01" step="0.01"></label>' +
            '<label>对方发送概率（%）<input id="re-chance" type="number" min="0" max="100" step="1"></label>' +
            '<div class="red-envelope-dialog-actions"><button type="button" data-close>取消</button><button type="button" id="re-save">保存设置</button></div></div>';
        document.body.appendChild(modal);
        modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('[data-close]')) modal.classList.remove('open'); });
        modal.querySelector('#re-save').addEventListener('click', () => {
            const min = money(document.getElementById('re-min').value);
            const max = money(document.getElementById('re-max').value);
            const chance = Number(document.getElementById('re-chance').value);
            if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0.01 || max < min || !Number.isFinite(chance) || chance < 0 || chance > 100) {
                showNotification('请检查金额范围和概率设置', 'warning'); return;
            }
            settings.redEnvelopeMin = min;
            settings.redEnvelopeMax = max;
            settings.redEnvelopeChance = chance;
            persist();
            modal.classList.remove('open');
            showNotification('红包设置已保存', 'success');
        });
    }
    function openSettings() {
        ensureSettingsModal();
        document.getElementById('re-min').value = getSetting('redEnvelopeMin');
        document.getElementById('re-max').value = getSetting('redEnvelopeMax');
        document.getElementById('re-chance').value = getSetting('redEnvelopeChance');
        document.getElementById('red-envelope-settings').classList.add('open');
    }
    function addToolbarButtons() {
        const send = document.getElementById('send-btn') || (typeof DOMElements !== 'undefined' && DOMElements.sendBtn);
        if (!send || send.dataset.redEnvelopeReady) return;
        send.dataset.redEnvelopeReady = '1';
        const sendButton = document.createElement('button');
        sendButton.type = 'button'; sendButton.className = 'red-envelope-toolbar-btn'; sendButton.textContent = '红包';
        sendButton.addEventListener('click', openSendModal);
        const settingsButton = document.createElement('button');
        settingsButton.type = 'button'; settingsButton.className = 'red-envelope-settings-btn'; settingsButton.textContent = '红包设置';
        settingsButton.addEventListener('click', openSettings);
        send.parentNode.insertBefore(sendButton, send);
        send.parentNode.insertBefore(settingsButton, sendButton);
    }
    function claimEnvelope(card) {
        const id = card.dataset.envelopeId;
        const msg = (typeof messages !== 'undefined' ? messages : []).find(item => String(item.id) === String(id));
        if (!msg) return;
        if (msg.status !== 'claimed') {
            msg.status = 'claimed';
            msg.claimedAt = new Date();
            persist();
            const hint = card.querySelector('.red-envelope-hint');
            if (hint) hint.textContent = '已领取';
            const greeting = card.querySelector('.red-envelope-greeting');
            if (greeting) greeting.textContent = window.escapeRedEnvelopeText(msg.greeting || '');
            if (typeof showNotification === 'function') showNotification(msg.greeting || '红包已领取', 'success', 2600);
        } else if (typeof showNotification === 'function') {
            showNotification(msg.greeting || '这个红包已经领取过了', 'info', 2200);
        }
    }
    document.addEventListener('click', e => {
        const card = e.target.closest('.red-envelope-card');
        if (!card) return;
        e.preventDefault();
        e.stopPropagation();
        claimEnvelope(card);
    });
    document.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const card = e.target.closest && e.target.closest('.red-envelope-card');
        if (!card) return;
        e.preventDefault();
        e.stopPropagation();
        claimEnvelope(card);
    });
    document.addEventListener('DOMContentLoaded', addToolbarButtons);
    if (document.readyState !== 'loading') addToolbarButtons();
})();