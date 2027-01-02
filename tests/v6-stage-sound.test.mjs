import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { sound } from '../sound.js';
import { artPath, resolveCue } from '../stage.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

class TestPlayer extends EventTarget {
    id = 'musicPlayer';
    duration = 157;
    currentTime = 0;
    paused = true;
    src = '';
    calls = 0;
    pause() { this.paused = true; }
    play() { this.paused = false; this.calls++; return Promise.resolve(); }
    load() { this.currentTime = 0; }
    removeAttribute() { this.src = ''; }
}

const frame = () => new Promise(done => setImmediate(done));

test('resolveCue computes late-join playhead, preserves paused position, and handles legacy payloads', () => {
    const raw = {
        id: 'cue-1',
        name: 'Café Greenwich 1',
        url: 'https://raw.githubusercontent.com/benwieler-commits/queerz-mc-app/main/music/locations/cafe-greenwich-1.mp3',
        isPlaying: true,
        loop: false,
        position: 10,
        since: 5000
    };
    const live = resolveCue(raw, 20000);
    assert.equal(live.id, 'cue-1');
    assert.equal(live.position, 25);
    assert.equal(live.isPlaying, true);

    const paused = resolveCue({ ...raw, isPlaying: false }, 95000);
    assert.equal(paused.position, 10);
    assert.equal(paused.isPlaying, false);

    const legacy = resolveCue({ name: 'Old Track', url: raw.url, isLooping: true }, 20000);
    assert.equal(legacy.position, 0);
    assert.equal(legacy.isPlaying, true);
    assert.equal(legacy.loop, true);
    assert.equal(resolveCue({ url: '' }), null);
    assert.equal(resolveCue(null), null);
});

test('artPath allows HTTPS and safe relative image paths while rejecting unsafe schemes', () => {
    assert.equal(
        artPath('https://raw.githubusercontent.com/benwieler-commits/queerz-mc-app/main/images/locations/cafe-greenwich.jpg'),
        'https://raw.githubusercontent.com/benwieler-commits/queerz-mc-app/main/images/locations/cafe-greenwich.jpg'
    );
    assert.equal(artPath('images/characters/mama-jay-portrait.png'), 'images/characters/mama-jay-portrait.png');
    assert.equal(artPath('javascript:alert(1)'), '');
    assert.equal(artPath('http://example.com/pic.png'), '');
    assert.equal(artPath('../secret.png'), '');
    assert.equal(artPath(''), '');
});

test('Player sound seeks on late join, recovers from autoplay denial, and discards aborted switches', async t => {
    const files = [];
    t.mock.method(globalThis, 'fetch', () => new Promise(done => files.push(() => done(new Response('fixture')))));
    const audio = new TestPlayer();
    const hearButton = {};
    const states = [];
    t.mock.method(audio, 'play', async () => { throw new DOMException('Blocked', 'NotAllowedError'); }, { times: 1 });
    const render = sound({ audio, volume: [], mute: [], hear: [hearButton], report: (_, __, s) => states.push(s) });

    render({ id: 'c1', url: 'https://example.invalid/a.mp3', position: 24, isPlaying: true });
    files.shift()();
    await frame();
    assert.equal(states.at(-1), 'blocked');
    assert.equal(hearButton.hidden, false);

    hearButton.onclick();
    await frame();
    assert.equal(states.at(-1), 'playing');
    assert.equal(hearButton.hidden, true);
    assert.ok(Math.abs(audio.currentTime - 24) < 1);

    render({ id: 'c2', url: 'https://example.invalid/b.mp3', position: 0, isPlaying: true });
    render(null);
    files.shift()();
    await frame();
    assert.equal(audio.src, '');
    assert.equal(audio.paused, true);
    assert.equal(states.at(-1), 'off');
});

test('Player service worker refreshes cache and precaches all static modules for Capacitor/PWA', async () => {
    const handlers = {};
    const current = new Set(['queerz-player-v2.2.0-r15.1', 'queerz-mc-v2.2.0-r5']);
    const scope = 'https://example.org/queerz-player-app/';
    const caches = {
        keys: async () => [...current],
        delete: async key => current.delete(key),
        open: async key => {
            current.add(key);
            return {
                addAll: async paths => {
                    const config = paths.find(item => item.url === scope + 'firebase-config.js');
                    assert.equal(config?.url, scope + 'firebase-config.js');
                    assert.ok(paths.every(item => item.cache === 'reload' && item.url.startsWith(scope)));
                    for (const path of paths.map(item => './' + item.url.slice(scope.length))) {
                        readFileSync(resolve(root, path === './' ? 'index.html' : path));
                    }
                }
            };
        }
    };
    let claimed = false;
    const self = {
        registration: { scope },
        clients: { claim() { claimed = true; } },
        skipWaiting() {},
        addEventListener(type, fn) { handlers[type] = fn; }
    };
    runInNewContext(readFileSync(resolve(root, 'service-worker.js'), 'utf8'), { caches, self, URL, Request });
    for (const event of ['install', 'activate']) {
        let wait;
        handlers[event]({ waitUntil(v) { wait = v; } });
        await wait;
    }
    assert.ok(claimed);
    assert.deepEqual(current, new Set(['queerz-mc-v2.2.0-r5', 'queerz-player-v2.2.0-r16.2']));

    const html = readFileSync(resolve(root, 'index.html'), 'utf8');
    const scripts = [...html.matchAll(/<script type="module" src="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(scripts, ['app.js']);
    for (const buildFile of ['build-for-capacitor.sh', 'build-for-capacitor.bat']) {
        const script = readFileSync(resolve(root, buildFile), 'utf8');
        for (const mod of ['sound.js', 'stage.js', 'firebase-config.js', 'table-session.js', 'juice.js']) {
            assert.ok(script.includes(mod), `${buildFile} missing ${mod}`);
        }
    }
});
