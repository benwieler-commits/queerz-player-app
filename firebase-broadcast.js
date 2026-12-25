// ================================
// FIREBASE BROADCAST - PLAYER APP
// ================================

import { database, ref, set } from './firebase-config.js';

import { push } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

let lastBroadcastData = null;
let broadcastCount = 0;

function playerTags(tags) {
  return (tags || []).filter(tag => tag && !tag.mcCreated);
}

export async function broadcastPlayerToMc(characterData) {
  if (!database || !window.currentUserId || !characterData?.name?.trim()) {
    console.warn('⚠️ Cannot broadcast – missing db/auth/data');
    return false;
  }
  
  try {
    const playerRef = ref(database, `playerCharacters/${window.currentUserId}`);

    const broadcastData = {
      name: characterData.name,
      characterId: characterData.characterId || null,
      pronouns: characterData.pronouns || '',
      houseAffiliation: characterData.houseAffiliation || 'Unknown House',
      houseBasicAttack: characterData.houseBasicAttack || 'Basic Attack',
      signatureThemeIndex: characterData.signatureThemeIndex ?? 0,

      portraitUrl: characterData.currentPortraitMode === 'civilian'
        ? (characterData.civilianPortrait || '')
        : (characterData.qfactorPortrait || ''),
      currentPortraitMode: characterData.currentPortraitMode || 'civilian',

      themeColor: characterData.themeColor || '#4A7C7E',

      juice: characterData.juice || 0,
      clues: characterData.clues || 0,
      lastRoll: characterData.lastRoll || null,
      lastRollResult: characterData.lastRollResult || null,
      selectedMove: characterData.selectedMove || null,

      themes: (characterData.themes || []).map(t => ({
        name: t.name || 'Unnamed Theme',
        type: t.type || 'rainbow',
        themeCategory: t.themeCategory || '',
        locked: !!t.locked,
        growth: t.growth || 0,
        shade: t.shade || 0,
        release: t.release || 0
      })),

      // Filter out MC-created tags to prevent echo
      currentStatuses: playerTags(characterData.currentStatuses),
      storyTags: playerTags(characterData.storyTags),
      
      // Also send ALL tags (including MC-created) for display purposes
      allStatusTags: characterData.currentStatuses || [],
      allStoryTags: characterData.storyTags || [],

      lastBroadcast: Date.now(),
      sessionId: window.currentUserId,
      characterLocked: !!characterData.characterLocked
    };

    await set(playerRef, broadcastData);
    broadcastCount++;
    lastBroadcastData = broadcastData;

    console.log(`📡 Broadcast #${broadcastCount} – ${broadcastData.name}`);
    return true;
  } catch (err) {
    console.error('❌ Broadcast failed:', err);
    return false;
  }
}

// ================================
// DICE ROLL BROADCAST
// ================================

// Give every action its own child. The delayed character snapshot carries
// the same ID so the MC can merge a fallback without double-counting.
export async function broadcastDiceRoll(roll) {
  const uid = window.currentUserId;
  if (!database || !uid || !roll?.characterName?.trim()) return false;
  try {
    const path = 'playerRolls/' + uid;
    const child = roll.id ? ref(database, path + '/' + roll.id) : push(ref(database, path));
    if (!roll.id) roll.id = child.key;
    await set(child, { ...roll, sessionId: uid });
    return true;
  } catch (error) {
    console.error('Dice roll sync failed', error);
    return false;
  }
}

export function getLastBroadcast() { return lastBroadcastData; }
export function getBroadcastCount() { return broadcastCount; }

window.broadcastPlayerToMc = broadcastPlayerToMc;
window.broadcastDiceRoll = broadcastDiceRoll;
