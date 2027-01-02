// A sheet can visit multiple tables. Only explicit sends in this admission
// are eligible to leave this browser. Never serialize the whole journal.
const sessions = new WeakMap();
function session(table) {
    if (!sessions.has(table)) sessions.set(table,{pending:new Map(),seen:new Set()});
    return sessions.get(table);
}
export function outbound(table,sheet) {
    const s = session(table);
    const questions = [];
    for (const [entry,request] of s.pending) {
        if (request.hero === sheet.characterId && sheet.clueJournal.includes(entry)) questions.push(request);
        else s.pending.delete(entry);
    }
    return {questions, formEvent:s.event?.hero === sheet.characterId ? s.event : null};
}
export function changeForm(table,sheet,active) {
    if (table) session(table).event = {
        id:crypto.randomUUID(),hero:sheet.characterId,active,
        item:sheet.qItem || '',phrase:sheet.qPhrase || 'Q-Factor, activate!'
    };
}
export function queueQuestion(table,sheet,entry) {
    const s = session(table);
    if (s.pending.size >= 12) return false;
    entry.id = crypto.randomUUID();
    s.pending.set(entry,{id:entry.id,question:entry.question,hero:sheet.characterId,time:Date.now()});
    return true;
}
export function deliveryState(table,entry) {
    if (!entry.id) return '';
    if (entry.mcAnswer) return entry.shared ? 'Answer shared with table' : 'Private MC answer';
    if (table && session(table).seen.has(entry.id)) return 'Waiting for the MC';
    if (table && session(table).pending.has(entry)) return 'Awaiting delivery';
    return 'Previously submitted';
}
export function receiveNotebook(table, sheet, packet, notify) {
    const details = document.getElementById('tableNews');
    const feed = document.getElementById('newsList');
    const news = packet?.news || [];
    details.hidden = !news.length;
    if (!table || !news.length) feed.replaceChildren();
    if (!table) return false;
    const s = session(table);
    if (news.length && (feed.dataset.first !== news[0].id || !feed.childElementCount)) {
        feed.dataset.first = news[0].id;
        feed.replaceChildren(...news.map(n=>{
            const line = document.createElement('p');
            line.textContent = (n.kind === 'form' ? 'Q-Factor · ' : 'Discovery · ') + n.line;
            return line;
        }));
        if (s.ready && s.latest !== news[0].id) {
            const line = news[0].line;
            notify(line.length > 120 ? line.slice(0,120) + '… See Table announcements.' : line);
        }
        s.latest = news[0].id;
    }
    s.ready = true;
    const box = packet?.inquiries;
    if (!box || box.hero !== sheet.characterId) return false;
    let changed = false;
    for (const [id,row] of Object.entries(box.rows || {})) {
        let entry = sheet.clueJournal.find(e=>e.id===id);
        if (!entry) {
            entry = {id,question:row.question,answer:''};
            sheet.clueJournal.unshift(entry);
            changed = true;
        }
        if (!s.seen.has(id)) changed = true;
        s.seen.add(id);
        s.pending.delete(entry);
        if (row.answer && entry.mcAnswer !== row.answer) {
            entry.mcAnswer = row.answer;
            entry.shared = !!row.public;
            notify('MC answered a question. Open your notebook.');
            changed = true;
        }
        if (row.tag && entry.discovery !== row.tag) {
            entry.discovery = row.tag;
            notify('Story tag awarded · '+row.tag);
            changed = true;
        }
    }
    return changed;
}
