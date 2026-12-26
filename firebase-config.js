import { tableConnection, mountTables, activeTable } from './table-session.js';
// ================================
// FIREBASE CONFIG - PLAYER APP  
// COMPLETE FIX - Music, Tags, & Rolls
// ================================

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getDatabase, ref, set, onValue } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

// Firebase configuration - SAME PROJECT AS MC APP
const firebaseConfig = {
  apiKey: "AIzaSyDOeJQjTm0xuFDAhhLaWP6d_kK_hNwRY58",
  authDomain: "queerz-mc-live.firebaseapp.com",
  databaseURL: "https://queerz-mc-live-default-rtdb.firebaseio.com",
  projectId: "queerz-mc-live",
  storageBucket: "queerz-mc-live.firebasestorage.app",
  messagingSenderId: "155846709409",
  appId: "1:155846709409:web:8c12204dc7d502586a20e0"
};

// Initialize Firebase
let app;
let database;
let auth;

try {
  app = initializeApp(firebaseConfig);
  database = getDatabase(app);
  auth = getAuth(app);
  
  console.log('✅ Firebase initialized - Player App connected to queerz-mc-live');
  
  // Make database available globally
  window.firebaseDatabase = database;
  window.firebaseRef = ref;
  window.firebaseSet = set;
  
} catch (error) {
  console.error('❌ Firebase initialization failed:', error);
}

// ================================
// AUTHENTICATION
// ================================

window.currentUserId = null;
let connected = false;
let liveSnapshot = null;
let previousMusic = null;
let signInError = false;
let readError = false;

function updateSyncBadge() {
  const badge = document.getElementById('syncBadge');
  if (!badge) return;
  const live = !!activeTable && connected && !readError;
  badge.textContent = signInError ? 'Sign-in failed' : readError ? 'MC sync failed'
    : !connected ? 'Offline' : live ? 'Live sync' : window.currentUserId ? 'Local sheet' : 'Signing in…';
  badge.classList.toggle('online', live);
  badge.classList.toggle('offline', !live);
}

function authFailed(error) {
  signInError = true;
  console.error('Player sign-in failed', error);
  updateSyncBadge();
}

if (auth) {
  onValue(ref(database, '.info/connected'), snapshot => {
    connected = snapshot.val() === true;
    tableConnection(window.currentUserId, connected);
    updateSyncBadge();
  });
  onAuthStateChanged(auth, user => {
    window.currentUserId = user?.uid || null;
    tableConnection(window.currentUserId, connected);
    signInError = false;
    updateSyncBadge();
    if (!user) {
      liveSnapshot = null;
      signInAnonymously(auth).catch(authFailed);
      return;
    }
    window.dispatchEvent(new CustomEvent('firebaseAuthReady', { detail: { userId: user.uid } }));
  }, authFailed);
}

// Only a joined table can install a scene listener. Clear the prior MC's
// transient state before any new summary or delayed autosave can run.
export function startPlayerTables(resetSheet) {
  mountTables(database, 'player', table => {
    liveSnapshot = null;
    readError = false;
    updateSyncBadge();
    document.getElementById('mcStatus').textContent = table ? 'Waiting for MC…' : 'No table joined';
    document.getElementById('sceneInfo').textContent = 'Waiting for scene…';
    document.getElementById('spotlightInfo').textContent = '—';
    document.getElementById('playerSpotlight').textContent = '';
    document.getElementById('downtimeIndicator').style.display = 'none';
    showImage('sceneImage', '');
    showImage('spotlightPortrait', '');
    renderMusic(null);
    resetSheet();
    if (!table) return;
    table.listen(table.ref('mcBroadcast'), snapshot => {
      readError = false;
      updateSyncBadge();
      liveSnapshot = snapshot.val();
      if (liveSnapshot) renderBroadcast(liveSnapshot);
    }, error => {
      readError = true;
      updateSyncBadge();
      console.error('Cannot read MC broadcast', error.code || error.name);
    });
    if (window.characterData?.name?.trim()) {
      window.broadcastPlayerToMc(window.characterData).then(sent => {
        if (!sent && activeTable === table) {
          document.getElementById('mcStatus').textContent = 'Could not share sheet. Try Send to MC.';
        }
      });
    }
  });
}

function showImage(id, url) {
  const image = document.getElementById(id);
  if (!image) return;
  if (url && image.getAttribute('src') !== url) image.src = url;
  if (!url) image.removeAttribute('src');
  image.style.display = url ? 'block' : 'none';
}

function renderMusic(track) {
  const audio = document.getElementById('musicPlayer');
  if (!audio) return;
  const url = track?.url || '';
  const playing = !!url && track.isPlaying !== false;
  document.getElementById('musicInfo').textContent = url ? track.name || 'Track' : '—';
  audio.loop = !!(track?.loop || track?.isLooping);
  audio.style.display = url ? 'block' : 'none';
  // Realtime Database sends the whole scene on every patch. Respect a
  // listener's local pause and position unless the playback command changes.
  if (url === previousMusic?.url && playing === previousMusic.playing) return;
  if (!playing) audio.pause();
  if (!url) audio.removeAttribute('src');
  else if (url !== previousMusic?.url) audio.src = url;
  previousMusic = { url, playing };
  if (playing) audio.play().catch(() => {
    if (previousMusic?.url === url && previousMusic.playing) {
      document.getElementById('musicInfo').textContent += ' · Tap play to start';
    }
  });
}

function renderBroadcast(data) {
  const location = data.location || data.environment;
  const status = document.getElementById('mcStatus');
  if (status) status.textContent = 'MC update received';
  if (location) {
    document.getElementById('sceneInfo').textContent =
      [location.name || 'Unknown location', location.description].filter(Boolean).join(' — ');
    showImage('sceneImage', location.imageUrl);
  }
  if (data.npc) {
    const npc = data.npc;
    document.getElementById('spotlightInfo').textContent =
      'NPC: ' + [npc.name, npc.description].filter(Boolean).join(' — ');
    showImage('spotlightPortrait', npc.portraitUrl || npc.imageUrl);
  }
  if (data.music || (location && !data.tagsOnly)) renderMusic(data.music);
  applyMcState();
}

// A character may be loaded after the initial Firebase snapshot. Never
// assume an unnamed sheet belongs to the only player in a broadcast.
export function applyMcState() {
  const data = liveSnapshot;
  const character = window.characterData;
  if (!data || !character) return;
  const name = character.name?.trim();
  const uid = window.currentUserId;
  const spotlight = data.spotlightedPlayer || data.spotlight?.characterName;
  const self = data.spotlightedSessionId ? data.spotlightedSessionId === uid : name === spotlight;
  const label = document.getElementById('playerSpotlight');
  if (label) label.textContent = spotlight ? 'Spotlight: ' + spotlight + (self ? ' (you)' : '') : '';

  if (typeof data.downtimeUnlocked === 'boolean') {
    const changed = character.downtimeUnlocked !== data.downtimeUnlocked;
    character.downtimeUnlocked = data.downtimeUnlocked;
    const indicator = document.getElementById('downtimeIndicator');
    if (indicator) indicator.style.display = data.downtimeUnlocked ? 'block' : 'none';
    if (changed) window.showNotification?.(data.downtimeUnlocked ? '🌙 Downtime started' : '🔒 Downtime ended');
  }
  const roster = Array.isArray(data.players) ? data.players.filter(Boolean) : [];
  const target = roster.find(p => p.sessionId && p.sessionId === uid && (!p.characterId || p.characterId === character.characterId)) ||
    roster.find(p => !p.sessionId && name && p.name === name) ||
    roster.find(p => p.name === 'ALL_PLAYERS');
  document.dispatchEvent(new CustomEvent('mc-cues', { detail: {
    prompts: data.prompts, sceneOutcome: data.sceneOutcome
  } }));
  if (!target && !data.tags) return;
  document.dispatchEvent(new CustomEvent('mc-tag-update', { detail: {
    statusTags: target?.currentStatuses || target?.tags?.status || data.tags?.status || [],
    storyTags: target?.storyTags || target?.tags?.story || data.tags?.story || []
  } }));
}

// ================================
// CLOUD STORAGE FUNCTIONS
// ================================

function characterKey(name) {
  return name.replace(/[%.#$\[\]\/\x00-\x1f\x7f]/g, value =>
    '%' + value.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'));
}

/**
 * Save a character to cloud storage
 */
export async function saveCharacterToCloud(characterData) {
  if (!database || !window.currentUserId) {
    console.error('❌ Cannot save to cloud - not authenticated');
    return false;
  }
  
  if (!characterData || !characterData.name) {
    console.error('❌ Cannot save to cloud - invalid character data');
    return false;
  }
  
  try {
    const charRef = ref(database, `users/${window.currentUserId}/characters/${characterKey(characterData.name)}`);
    
    // Add timestamp
    const dataToSave = {
      ...characterData,
      lastModified: Date.now()
    };
    
    await set(charRef, dataToSave);
    console.log('☁️ Character saved to cloud:', characterData.name);
    
    // Update cloud badge
    const cloudBadge = document.getElementById('cloudBadge');
    if (cloudBadge) {
      cloudBadge.textContent = '☁️ Saved';
      cloudBadge.classList.remove('cloud-offline');
      cloudBadge.classList.add('cloud-online');
      
      // Reset after 2 seconds
      setTimeout(() => {
        cloudBadge.textContent = '☁️';
      }, 2000);
    }
    
    return true;
  } catch (error) {
    const badge = document.getElementById('cloudBadge');
    if (badge) badge.textContent = 'Save failed';
    console.error('❌ Failed to save character to cloud:', error);
    return false;
  }
}

/**
 * Load a specific character from cloud storage by name
 */
export async function loadCharacterFromCloud(characterName) {
  if (!database || !window.currentUserId) {
    console.error('❌ Cannot load from cloud - not authenticated');
    return null;
  }
  
  if (!characterName) {
    console.error('❌ Cannot load from cloud - no character name provided');
    return null;
  }
  
  try {
    const { get } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js');
    const charRef = ref(database, `users/${window.currentUserId}/characters/${characterKey(characterName)}`);
    
    console.log('☁️ Loading character from cloud:', characterName);
    
    const snapshot = await get(charRef);
    
    if (snapshot.exists()) {
      const character = snapshot.val();
      console.log('✅ Character loaded from cloud:', characterName);
      return character;
    } else {
      console.log('ℹ️ Character not found in cloud:', characterName);
      return null;
    }
  } catch (error) {
    console.error('❌ Failed to load character from cloud:', error);
    return null;
  }
}

/**
 * Load all characters from cloud storage
 */
export async function loadCharactersFromCloud() {
  if (!database || !window.currentUserId) {
    console.error('❌ Cannot load from cloud - not authenticated');
    return null;
  }
  
  try {
    const { get } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js');
    const charsRef = ref(database, `users/${window.currentUserId}/characters`);
    
    console.log('☁️ Loading characters from cloud...');
    
    const snapshot = await get(charsRef);
    
    if (snapshot.exists()) {
      const characters = snapshot.val();
      console.log('✅ Characters loaded from cloud:', Object.keys(characters));
      return characters;
    } else {
      console.log('ℹ️ No characters found in cloud');
      return {};
    }
  } catch (error) {
    console.error('❌ Failed to load characters from cloud:', error);
    return null;
  }
}

/**
 * Delete a character from cloud storage
 */
export async function deleteCharacterFromCloud(characterName) {
  if (!database || !window.currentUserId) {
    console.error('❌ Cannot delete from cloud - not authenticated');
    return false;
  }
  
  try {
    const { remove } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js');
    const charRef = ref(database, `users/${window.currentUserId}/characters/${characterKey(characterName)}`);
    
    console.log('☁️ Deleting character from cloud:', characterName);
    
    await remove(charRef);
    console.log('✅ Character deleted from cloud successfully!');
    return true;
  } catch (error) {
    console.error('❌ Failed to delete character from cloud:', error);
    return false;
  }
}

/**
 * Save the name of the last character used
 */
export async function saveLastCharacterToCloud(characterName) {
  if (!database || !window.currentUserId) {
    return false;
  }
  
  try {
    const lastCharRef = ref(database, `users/${window.currentUserId}/lastCharacter`);
    await set(lastCharRef, characterName);
    console.log('☁️ Last character saved to cloud:', characterName);
    return true;
  } catch (error) {
    console.error('❌ Failed to save last character to cloud:', error);
    return false;
  }
}

/**
 * Load the name of the last character used
 */
export async function loadLastCharacterFromCloud() {
  if (!database || !window.currentUserId) {
    return null;
  }
  
  try {
    const { get } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js');
    const lastCharRef = ref(database, `users/${window.currentUserId}/lastCharacter`);
    
    const snapshot = await get(lastCharRef);
    
    if (snapshot.exists()) {
      const lastCharName = snapshot.val();
      console.log('☁️ Last character loaded from cloud:', lastCharName);
      return lastCharName;
    }
    
    return null;
  } catch (error) {
    console.error('❌ Failed to load last character from cloud:', error);
    return null;
  }
}

// ================================
// EXPORTS
// ================================

export { database, ref, set };

// Make all cloud functions available globally for player-app.js
window.saveCharacterToCloud = saveCharacterToCloud;
window.loadCharacterFromCloud = loadCharacterFromCloud;
window.loadCharactersFromCloud = loadCharactersFromCloud;
window.deleteCharacterFromCloud = deleteCharacterFromCloud;
window.saveLastCharacterToCloud = saveLastCharacterToCloud;
window.loadLastCharacterFromCloud = loadLastCharacterFromCloud;
