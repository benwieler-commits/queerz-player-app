// Shared by the MC and Player builds. A table object represents one admission.
// Capture it before asynchronous work so a later join cannot redirect a write.
import { ref, get, set, update, onValue, onDisconnect } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const valid = code => /^[A-HJ-NP-Z2-9]{16}$/.test(code);
const display = code => code.match(/.{4}/g).join('-');
const el = id => document.getElementById(id);
let db, isHost, onChange, identity, online = false, pending = false;
let revision = 0;
let attempted = false;
let pausing = null;
export let activeTable = null;

function newCode() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), n => alphabet[n % 32]).join('');
}

function storageKey(uid) {
    return 'queerz.table.' + (isHost ? 'host.' : 'player.') + uid;
}

function controls(message) {
    if (!onChange) return;
    el('tableEntry').hidden = !!activeTable;
    el('tableConnected').hidden = !activeTable;
    el('tableCode').textContent = activeTable ? display(activeTable.code) : '';
    el('tableEntry').disabled = pending || !identity || !online;
    if (isHost) el('pauseTable').disabled = pending || !online;
    if (message !== undefined) el('tableMessage').textContent = message;
    const failed = activeTable?.syncState === 'failed';
    const disconnected = activeTable && !online;
    el('retrySync').hidden = !failed || !online || pending;
    el('tableMessage').hidden = !!disconnected || failed;
    el('syncHint').hidden = !disconnected && !failed;
    el('syncHint').textContent = disconnected
        ? 'Offline. Keep this tab open while it reconnects.'
        : failed ? 'Some table updates stopped. Retry sync or check Firebase permissions.' : '';
}

function rememberHostCode(code) {
    // The history is local to this MC. There is no shared table directory.
    const list = el('recentTables');
    list.textContent = '';
    if (!identity) return;
    const key = storageKey(identity) + '.recent';
    const previous = (localStorage.getItem(key) || '').split(',').filter(valid);
    if (code) {
        previous.unshift(code);
        localStorage.setItem(key, [...new Set(previous)].join(','));
    }
    for (const item of new Set(previous)) list.appendChild(new Option(display(item), display(item)));
}

// Never delete a sheet on disconnect. Each connection owns only its marker.
// A late cleanup cannot remove the marker for a newer tab or character.
function trackConnection(table) {
    let sharedId = null;
    let current = null;
    const warning = el('presenceWarning');
    function clear() {
        const old = current;
        current = null;
        warning.hidden = true;
        if (old && online) {
            set(old.path, null).then(() => old.cleanup.cancel()).catch(() => {
                // Leave server cleanup armed if removal was unsuccessful.
            });
        }
    }
    async function sync(characterId = sharedId) {
        sharedId = characterId;
        if (!online || !sharedId || activeTable !== table) return clear();
        if (current?.id === sharedId) return;
        clear();
        const path = table.ref('presence/' + table.uid + '/' + crypto.randomUUID());
        const entry = {id: sharedId, path, cleanup: onDisconnect(path)};
        current = entry;
        try {
            await entry.cleanup.remove();
            if (entry !== current || activeTable !== table || !online) return;
            await set(path, entry.id);
            // A queued write may have crossed a reconnect.
            if (entry !== current) await set(path, null);
        } catch {
            if (entry !== current) return;
            current = null;
            warning.hidden = false;
        }
    }
    return {sync, clear};
}

function makeTable(code, uid) {
    // Each subscription must deliver its own first snapshot. A healthy scene
    // feed cannot clear an error on the private prompt or downtime feed.
    const feeds = new Set();
    let state = 'waiting';
    function refresh() {
        if (activeTable !== table) return;
        const current = [...feeds];
        const next = current.some(feed => feed.state === 'failed') ? 'failed'
            : current.some(feed => feed.state === 'waiting') ? 'waiting' : 'ready';
        if (state === next) return;
        state = next;
        controls();
        window.dispatchEvent(new Event('tableSyncChanged'));
    }
    const table = {
        code, uid,
        get syncState() { return state; },
        ref(path) { return ref(db, 'tables/' + code + '/' + path); },
        listen(source, next, failed) {
            const feed = { state: 'waiting', start, stop };
            let generation = 0;
            let off;
            function stop() {
                if (!feeds.delete(feed)) return;
                generation++;
                off?.();
                refresh();
            }
            function start() {
                if (activeTable !== table || !feeds.has(feed)) return;
                const attempt = ++generation;
                const current = () => activeTable === table && generation === attempt;
                off?.();
                feed.state = 'waiting';
                refresh();
                const unsubscribe = onValue(source, value => {
                    if (!current()) return;
                    next(value);
                    if (current() && feed.state !== 'ready') {
                        feed.state = 'ready';
                        refresh();
                    }
                }, error => {
                    // A pause may revoke access just before info/open changes.
                    setTimeout(() => {
                        if (!current() || pausing === table) return;
                        feed.state = 'failed';
                        refresh();
                        failed?.(error);
                    }, 200);
                });
                if (current()) off = unsubscribe;
                else unsubscribe();
            }
            feeds.add(feed);
            start();
            return stop;
        },
        retry() {
            if (!online || pending || activeTable !== table) return;
            for (const feed of [...feeds]) if (feed.state === 'failed') feed.start();
        },
        sharePresence(id) { presence.sync(id); },
        reconnect() { presence.sync(); },
        detach() {
            presence.clear();
            for (const feed of feeds) feed.stop();
        }
    };
    const presence = trackConnection(table);
    return Object.freeze(table);
}

function exitTable(message, withdraw = false) {
    const previous = activeTable;
    if (!previous) return;
    revision++;
    pending = false;
    pausing = null;
    activeTable = null;
    previous.detach();
    sessionStorage.removeItem(storageKey(previous.uid));
    el('tableInput').value = display(previous.code);
    onChange(null);
    controls(message);
    if (withdraw && !isHost) {
        // Clear only our seat. Keep the table's past roll events and personal sheet.
        const mark = revision;
        update(ref(db, 'tables/' + previous.code), {
            ['playerCharacters/' + previous.uid]: null,
            ['requests/' + previous.uid]: null,
            ['members/' + previous.uid]: null
        }).catch(() => {
            if (mark === revision) controls('Disconnected locally. The MC may still see your last summary.');
        });
    }
}

async function enter(create, automatic = false) {
    if (!identity || !online || pending || activeTable) return;
    const uid = identity;
    const ticket = ++revision;
    pending = true;
    controls(create ? 'Creating table…' : 'Checking code…');
    try {
        const code = create ? newCode() : el('tableInput').value.toUpperCase().replace(/[\s-]/g, '');
        if (!valid(code)) return controls('Enter all 16 letters and numbers from the MC.');
        const table = makeTable(code, uid);
        const open = table.ref('info/open');
        if (create) {
            const exists = (await get(open)).exists();
            if (ticket !== revision) return;
            if (exists) return controls('Code already in use. Try creating again.');
            // Rules enforce create-only ownership even if two clients race.
            await set(table.ref('info'), { owner: uid, open: true });
        } else if (isHost) {
            const info = (await get(table.ref('info'))).val();
            if (ticket !== revision) return;
            if (info?.owner !== uid) return controls('Only the original MC can resume this table.');
            if (!info.open) {
                if (automatic) return controls('Table paused. Choose Resume table to reopen it.');
                await set(open, true);
            }
        } else {
            if ((await get(open)).val() !== true) {
                if (ticket === revision) controls('Table unavailable. Check the code or ask the MC to resume.');
                return;
            }
            if (ticket !== revision) return;
            await set(table.ref('members/' + uid), true);
        }
        if (ticket !== revision) return;
        activeTable = table;
        sessionStorage.setItem(storageKey(uid), code);
        if (isHost) rememberHostCode(code);
        onChange(table);
        controls(isHost ? 'Share this code with your players.' : 'Your character summary and rolls go to this MC.');
        table.listen(open, snapshot => {
            if (snapshot.val() !== true && pausing !== table) {
                exitTable('Table paused. Rejoin after the MC resumes.');
            }
        }, () => exitTable('Table access lost. Check the code and try again.'));
    } catch (error) {
        if (ticket !== revision) return;
        const message = isHost && !create ? 'Cannot resume. Use the original MC login and code.'
            : 'Cannot connect to that table. Check the code, connection and database permissions.';
        if (activeTable) exitTable(message, true);
        else controls(message);
        console.warn('Table unavailable', error.code || error.name);
    } finally {
        if (ticket === revision) {
            pending = false;
            controls();
        }
    }
}

async function pause() {
    const table = activeTable;
    if (!table || pending || !online || !confirm('Pause for everyone? Players will need to rejoin after you resume.')) return;
    pending = true;
    // A local write fires the open listener before Firebase acknowledges it.
    pausing = table;
    controls('Pausing…');
    try {
        await set(table.ref('info/open'), false);
        if (table === activeTable) exitTable('Paused for everyone. Use this code to resume.');
    } catch {
        if (table === activeTable) {
            pending = false;
            pausing = null;
            controls('Pause failed. The table is still open.');
        }
    }
}

function resumeTab() {
    if (!onChange || !identity || !online || attempted || activeTable) return;
    attempted = true;
    const code = sessionStorage.getItem(storageKey(identity));
    if (code && valid(code)) {
        el('tableInput').value = display(code);
        enter(false, true);
    }
}

export function tableConnection(uid, connected) {
    const changed = online !== connected;
    online = connected;
    if (!connected && pending && !activeTable) {
        revision++;
        pending = false;
        controls('Connection interrupted. Try again when online.');
    }
    if (uid !== identity) {
        revision++;
        pending = false;
        if (identity) {
            attempted = true;
            exitTable('Login changed. Connect again to continue.');
            if (onChange) {
                el('tableInput').value = '';
                controls('Login changed. Connect again to continue.');
            }
        }
        identity = uid;
        if (onChange && isHost) rememberHostCode();
    }
    if (changed) activeTable?.reconnect();
    controls();
    resumeTab();
}

export function mountTables(database, role, changed) {
    db = database;
    isHost = role === 'mc';
    onChange = changed;
    el('tableForm').addEventListener('submit', event => {
        event.preventDefault();
        enter(false);
    });
    if (isHost) {
        rememberHostCode();
        el('createTable').addEventListener('click', () => enter(true));
        el('pauseTable').addEventListener('click', pause);
    }
    el('retrySync').addEventListener('click', () => activeTable?.retry());
    el('leaveTable').addEventListener('click', () => exitTable(
        isHost ? 'Left table. The code stays open for players.' : 'Left table. Your sheet stays on screen.', true));
    el('copyTable').addEventListener('click', async () => {
        const table = activeTable;
        if (!table) return;
        try {
            await navigator.clipboard.writeText(display(table.code));
            if (table === activeTable) controls('Code copied.');
        } catch {
            if (table === activeTable) controls('Select the code and copy it manually.');
        }
    });
    controls();
    resumeTab();
}
