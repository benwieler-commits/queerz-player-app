import { sound } from './sound.js';

const el = id => document.getElementById(id);
const all = selector => [...document.querySelectorAll(selector)];

let previousScene, previousSong, track, sceneTitle = '', artNotes = [];

export function artPath(url) {
    if (typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    if (/^(?:\/media\/)?images\/(characters|locations)\/[a-z0-9._-]+\.(?:jpg|jpeg|webp|png)$/i.test(trimmed) && !trimmed.includes('..')) {
        return trimmed;
    }
    try {
        const parsed = new URL(trimmed);
        return parsed.protocol === 'https:' ? trimmed : '';
    } catch {
        return '';
    }
}

export function resolveCue(raw, now = Date.now()) {
    if (!raw || typeof raw !== 'object' || typeof raw.url !== 'string' || !raw.url.trim()) return null;
    const url = raw.url.trim();
    const isPlaying = raw.isPlaying !== false;
    const loop = !!(raw.loop || raw.isLooping);
    const base = Number.isFinite(raw.position) ? Math.max(0, raw.position) : 0;
    const elapsed = isPlaying && Number.isFinite(raw.since) ? Math.max(0, (now - raw.since) / 1000) : 0;
    return {
        id: raw.id || `${url}|${isPlaying}|${loop}`,
        name: raw.name || 'Track',
        url,
        isPlaying,
        loop,
        position: base + elapsed
    };
}

const valid = item => item?.name && !/^Select (Environment|NPC)\.\.\.$/.test(item.name) ? item : null;

function renderArt() {
    for (const [stage, background, portrait] of [['inlineStage', 'sceneImage', 'spotlightPortrait'], ['stageArt', 'largeLocation', 'largeCharacter']]) {
        const panel = el(stage);
        if (!panel) continue;
        const bg = el(background), pt = el(portrait);
        panel.hidden = !bg?.hasAttribute('src') && !pt?.hasAttribute('src');
        panel.classList.toggle('solo', !bg?.hasAttribute('src'));
    }
    const fallback = el('artFallback');
    if (fallback) fallback.textContent = [...new Set(artNotes)].join(' · ');
}

function picture(id, entry) {
    const image = el(id);
    if (!image) return;
    const url = artPath(entry?.imageUrl || entry?.portraitUrl);
    image.alt = entry?.name || '';
    image.onerror = null;
    const noArt = () => {
        image.removeAttribute('src');
        image.style.display = 'none';
        if (entry) artNotes.push(entry.name + ' · text only');
    };
    if (!url) { noArt(); return; }
    image.onerror = () => { noArt(); renderArt(); };
    if (image.getAttribute('src') !== url) image.src = url;
    image.style.display = 'block';
}

function notice() {
    const label = [sceneTitle, track?.name].filter(Boolean).join(' · ');
    const titleNode = el('noticeTitle');
    if (titleNode) titleNode.textContent = label || 'The scene has cleared.';
    const alertBox = el('sceneAlert');
    const dialog = el('stageView');
    if (alertBox) alertBox.hidden = !!dialog?.open;
}

let renderSound = null;
function ensureAudio() {
    if (renderSound) return renderSound;
    const audio = el('musicPlayer');
    if (!audio) return () => {};
    renderSound = sound({
        audio,
        volume: all('[data-volume]'),
        mute: all('[data-quiet]'),
        hear: all('[data-hear]'),
        report(item, status, state) {
            track = item;
            const soundPanel = el('soundPanel');
            const stageAudio = el('stageAudio');
            if (soundPanel) soundPanel.hidden = !item;
            if (stageAudio) stageAudio.hidden = !item;
            const text = item ? item.name + ' · ' + status : '';
            const stageSong = el('stageSong');
            const musicInfo = el('musicInfo');
            if (stageSong) stageSong.textContent = text;
            if (musicInfo) musicInfo.textContent = text;
            if (item && (state === 'blocked' || state === 'error')) notice();
        }
    });
    return renderSound;
}

function openStage() {
    const alertBox = el('sceneAlert');
    if (alertBox) alertBox.hidden = true;
    const dialog = el('stageView');
    if (dialog && !dialog.open) dialog.showModal();
}

if (typeof document !== 'undefined') {
    for (const id of ['openScene', 'headerScene', 'showScene']) {
        const btn = el(id);
        if (btn) btn.onclick = openStage;
    }
    const closeBtn = el('closeStage');
    if (closeBtn) closeBtn.onclick = () => el('stageView')?.close();
    const dismissBtn = el('dismissScene');
    if (dismissBtn) dismissBtn.onclick = () => { if (el('sceneAlert')) el('sceneAlert').hidden = true; };
}

export function showStage(data, now = Date.now()) {
    const location = valid(data?.location || data?.environment), npc = valid(data?.npc);
    const stamp = JSON.stringify([data?.sceneId || '', location, npc]);
    const cue = resolveCue(data?.music, now);
    const signature = cue?.id;
    const newScene = previousScene !== stamp;
    const newSong = previousSong !== signature;

    if (newScene || !data) {
        artNotes = [];
        sceneTitle = [location?.name, npc?.name].filter(Boolean).join(' · ');
        const stageTitle = el('stageTitle');
        if (stageTitle) stageTitle.textContent = sceneTitle || 'MC Broadcast';
        const sceneInfo = el('sceneInfo');
        if (sceneInfo) sceneInfo.textContent = location?.name || (npc ? 'No backdrop' : 'Waiting for scene…');
        const spotlightInfo = el('spotlightInfo');
        if (spotlightInfo) spotlightInfo.textContent = npc?.name || '—';
        for (const id of ['sceneImage', 'largeLocation']) picture(id, location);
        for (const id of ['spotlightPortrait', 'largeCharacter']) picture(id, npc);
        renderArt();
    }

    if (newSong || !data) ensureAudio()(cue);

    const showBtn = el('showScene');
    if (showBtn) showBtn.hidden = !sceneTitle && !track;
    const status = el('mcStatus');
    if (status) status.textContent = sceneTitle || track?.name || (data ? 'Waiting for MC…' : 'No table joined');

    if (!data) {
        const dialog = el('stageView');
        if (dialog?.open) dialog.close();
        const alertBox = el('sceneAlert');
        if (alertBox) alertBox.hidden = true;
        previousScene = previousSong = undefined;
        return;
    }

    if ((newScene && (sceneTitle || previousScene)) || (newSong && track)) notice();
    if (!sceneTitle && !track) {
        const alertBox = el('sceneAlert');
        if (alertBox) alertBox.hidden = true;
    } else if (newSong && !track) {
        const titleNode = el('noticeTitle');
        if (titleNode) titleNode.textContent = sceneTitle;
    }
    previousScene = stamp;
    previousSong = signature;
}
