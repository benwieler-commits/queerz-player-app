// One player per browser tab. Changing a roster, roll or spotlight must not
// rewind the track. Browser permission and volume are local to the listener.
export function sound({ audio, volume, mute, hear, report, finished }) {
    let current = null, start = 0, state = 'off', generation = 0;
    let download = null, objectURL = null;
    const prefs = 'queerz.sound.v1.' + audio.id;
    let settings = {};
    try { settings = JSON.parse(localStorage.getItem(prefs) || '{}') || {}; } catch {}
    audio.volume = Number.isFinite(settings.volume) ? Math.min(1, Math.max(0, settings.volume)) : 0.5;
    audio.muted = !!settings.muted;

    function refresh() {
        for (const b of hear) b.hidden = state !== 'blocked' && state !== 'error';
        for (const b of mute) {
            b.textContent = audio.muted ? 'Unmute this device' : 'Mute this device';
            b.setAttribute('aria-pressed', String(audio.muted));
        }
        for (const v of volume) v.value = Math.round(audio.volume * 100);
        const messages = {
            blocked: 'Press Play to hear it here.',
            error: 'Audio unavailable. Try Play again or ask for another track.',
            loading: 'Loading…',
            paused: 'Paused by MC',
            playing: audio.muted || !audio.volume ? 'Muted here' : 'Playing',
            ended: 'Finished'
        };
        report(current, messages[state] || '', state);
    }

    function save() {
        try { localStorage.setItem(prefs, JSON.stringify({ muted: audio.muted, volume: audio.volume })); } catch {}
        refresh();
    }

    for (const button of mute) button.onclick = () => {
        audio.muted = !audio.muted;
        if (!audio.muted && !audio.volume) audio.volume = 0.5;
        save();
    };

    for (const slider of volume) slider.oninput = () => {
        audio.volume = Number(slider.value) / 100;
        audio.muted = !audio.volume;
        save();
    };

    function seek() {
        if (download || !current || !Number.isFinite(audio.duration) || audio.duration <= 0) return true;
        let at = current.position + (current.isPlaying ? (performance.now() - start) / 1000 : 0);
        if (current.loop) at %= audio.duration;
        if (at >= audio.duration) {
            audio.pause();
            state = 'ended';
            refresh();
            return false;
        }
        if (Math.abs(audio.currentTime - at) > 0.20) audio.currentTime = at;
        return true;
    }

    // Some static hosts return a whole MP3 for a Range request. In that case
    // seeking a streaming src resets to zero. Give the browser a seekable blob
    // for this cue, then discard it when the table leaves or changes tracks.
    function release() {
        download?.abort();
        download = null;
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        if (objectURL) URL.revokeObjectURL?.(objectURL);
        objectURL = null;
    }

    async function loadTrack(url) {
        const request = new AbortController();
        download = request;
        state = current.isPlaying ? 'loading' : 'paused';
        refresh();
        try {
            const response = await fetch(url, {
                signal: typeof AbortSignal.any === 'function'
                    ? AbortSignal.any([request.signal, AbortSignal.timeout(45000)])
                    : request.signal,
                credentials: 'same-origin',
                referrerPolicy: 'no-referrer'
            });
            if (!response.ok) throw Error('Unavailable audio');
            const bytes = await response.blob();
            if (download !== request) return;
            if (!bytes.size) throw Error('Empty audio');
            objectURL = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
            audio.src = objectURL;
        } catch {
            if (download !== request) return;
            // A browser may allow direct playback but decline an external CORS fetch.
            audio.src = url;
        }
        download = null;
        if (current?.isPlaying) play();
        else { state = 'paused'; refresh(); }
    }

    function play() {
        const stamp = ++generation;
        if (!current?.isPlaying) return;
        state = 'loading';
        refresh();
        if (!seek()) return;
        audio.play().then(() => {
            if (stamp !== generation) return;
            if (seek()) { state = 'playing'; refresh(); }
        }).catch(err => {
            if (stamp !== generation) return;
            state = err.name === 'NotAllowedError' ? 'blocked' : 'error';
            refresh();
        });
    }

    for (const button of hear) button.onclick = () => {
        if (!current?.isPlaying) return;
        const retry = state === 'error';
        audio.muted = false;
        if (!audio.volume) audio.volume = 0.5;
        save();
        if (retry) { release(); loadTrack(current.url); }
        else play();
    };

    audio.addEventListener('loadedmetadata', seek);
    audio.addEventListener('error', () => {
        if (current?.isPlaying) { state = 'error'; refresh(); }
    });
    audio.addEventListener('ended', () => {
        if (!current?.isPlaying || current.loop) return;
        state = 'ended';
        refresh();
        finished?.(current);
    });

    return function render(track) {
        if (current && track?.id === current.id) return;
        if (!current && !track) { refresh(); return; }
        ++generation;
        const changed = track?.url !== current?.url;
        current = track;
        start = performance.now();
        if (!track) {
            release();
            audio.loop = false;
            state = 'off';
            refresh();
            return;
        }
        audio.loop = !!track.loop;
        if (changed) {
            release();
            loadTrack(track.url);
            return;
        }
        if (download) {
            state = track.isPlaying ? 'loading' : 'paused';
            refresh();
            return;
        }
        if (!track.isPlaying) {
            audio.pause();
            state = 'paused';
            seek();
            refresh();
        } else {
            play();
        }
    };
}
