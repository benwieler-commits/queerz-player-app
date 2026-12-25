// ================================
// FIREBASE BROADCAST - PLAYER APP
// ================================

import { set } from './firebase-config.js';
import { activeTable } from './table-session.js';

import { push } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

let lastBroadcastData = null;
let broadcastCount = 0;

function playerTags(tags) {
  return (tags || []).filter(tag => tag && !tag.mcCreated);
}

export async function broadcastPlayerToMc(characterData) {
  const table = activeTable;
  if (!table || !characterData?.name?.trim()) return false;
  
  try {
    const playerRef = table.ref(`playerCharacters/${table.uid}`);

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
      sessionId: table.uid,
      characterLocked: !!characterData.characterLocked
    };

    await set(playerRef, broadcastData);
    if (activeTable !== table) return false;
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
  const table = activeTable;
  if (!table || !roll?.characterName?.trim()) return false;
  const uid = table.uid;
  try {
    const path = 'playerRolls/' + uid;
    const child = roll.id ? table.ref(path + '/' + roll.id) : push(table.ref(path));
    if (!roll.id) roll.id = child.key;
    await set(child, { ...roll, sessionId: uid });
    return table === activeTable;
  } catch (error) {
    console.error('Dice roll sync failed', error);
    return false;
  }
}

export function resetBroadcast() {
  lastBroadcastData = null;
  broadcastCount = 0;
}

export function getLastBroadcast() { return lastBroadcastData; }
export function getBroadcastCount() { return broadcastCount; }

window.broadcastPlayerToMc = broadcastPlayerToMc;
window.broadcastDiceRoll = broadcastDiceRoll;
