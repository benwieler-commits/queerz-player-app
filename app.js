import {queueQuestion, deliveryState, receiveNotebook, changeForm} from './shared/notebook.js';
import {historyForSeat} from './corrections.js';
import {persistPurchases} from './shared/downtime.js';
import {playerDowntime} from './downtime.js';
import {normalize,permanent,storeJourney} from './shared/evolution.js';
import {renderJourney,renderTrack,markDialog} from './journey.js';
import {renderLockAction,renderThemeLock,saveLockState,setCharacterLock} from './character-lock.js';
import {openSlay,showReward} from './reward-picker.js';
import {triggered,rewards} from './shared/move-rewards.js';
import {set as sendResult} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';
import {moves,weaknesses,selected,weaknessKey,gain,driveSource,activePerks,sameTags,perks} from './shared/progression.js';
import {renderProgress,openUpgrade,element,button} from './upgrades.js';
import { pickBurnout, applyBurnout, rolledSlots } from './shared/burnout.js';
import { resolveJuice, effectCost, reviewJuice, commitJuice } from './juice.js';
import { activeTable } from './table-session.js';
// ================================
// QUEERZ! PLAYER COMPANION V2
// Complete Game Mechanics System
// ================================

import {

    saveCharacterToCloud, applyMcState, startPlayerTables
} from './firebase-config.js';

import {
    broadcastPlayerToMc, broadcastDiceRoll, resetBroadcast
} from './firebase-broadcast.js';

// ================================
// CHARACTER DATA STATE
// ================================

let characterData = {
    name: '',
    pronouns: '',
    houseAffiliation: '',
    houseBasicAttack: '',
    notes: '',
    signatureThemeIndex: 0,
    civilianPortrait: '',
    qfactorPortrait: '',
    qItem: '', qPhrase: '',
    currentPortraitMode: 'civilian', // 'civilian' or 'qfactor'
    themeColor: '#4A7C7E',
    juice: 0,
    pendingJuice: 0,
    juiceHouseRule: false,
    clues: 0,
    clueJournal: [],
    characterLocked: false, // NEW: Lock character after creation
    downtimeUnlocked: false, // The MC controls the live round.
    themes: [
        createEmptyTheme('rainbow'),
        createEmptyTheme('rainbow'),
        createEmptyTheme('rainbow'),
        createEmptyTheme('anchor')
    ],
    currentStatuses: [],
    storyTags: [],
    burntTags: [],
    tagCombos: [],
    selectedMove: null,
    clickedTags: [], // Track clicked tags for current roll
    usedWeakness: false,
    lastRollResult: null, // NEW: Track last roll for Juice spending
    lastRoll: null, // NEW: Last dice roll for MC broadcast
    activeCombo: null // NEW: Track active combo (stores combo power and move until reset)
};

// IMPORTANT: Expose characterData globally IMMEDIATELY so firebase-config.js can access it
// This must happen before any MC broadcasts are received
window.characterData = characterData;
const emptySheet = JSON.stringify(characterData);

function newCharacterId() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
}
characterData.characterId = newCharacterId();

function createEmptyTheme(type = 'rainbow') {
    return {
        type: type, // 'rainbow' or 'anchor'
        name: '',
        quote: '',
        growth: 0,
        shade: 0, // For rainbow themes
        release: 0, // For anchor themes
        powerTags: ['', '', '', '', '', ''], // 6 tags total
        unlockedTags: 3, // Start with 3 unlocked
        weaknessTag: '',
        burntPowerTags: [false, false, false, false, false, false],
        burntWeakness: false,
        locked: false // NEW: Theme locked after character creation
    };
}

// ================================
// THEME MANAGEMENT
// ================================

function initializeThemes() {
    const themeCards = document.querySelectorAll('.theme-card');

    themeCards.forEach((card, index) => {
        const theme = characterData.themes[index];

        // Theme type selector
        const typeSelector = card.querySelector('.theme-type-selector');
        typeSelector.value = theme.type;
        typeSelector.addEventListener('change', () => {
            theme.type = typeSelector.value;
            theme.markNotes=[];
            renderSignature();
            updateThemeVisuals(card, index);
            saveToCloud();
        });

        const category = card.querySelector('.theme-category');
        category.addEventListener('input', () => {
            theme.themeCategory = category.value;
            saveToCloud();
        });

        // Theme name input
        const nameInput = card.querySelector('.theme-name-input');
        nameInput.value = theme.name;
        nameInput.addEventListener('input', () => {
            theme.name = nameInput.value;
            renderSignature();
            saveToCloud();
        });

        // Quote input
        const quoteInput = card.querySelector('.runway-quote-input');
        quoteInput.value = theme.quote;
        quoteInput.addEventListener('input', () => {
            theme.quote = quoteInput.value;
            if ('runway' in theme) theme.runway = theme.quote;
            if ('identity' in theme) theme.identity = theme.quote;
            if ('anchor' in theme) theme.anchor = theme.quote;
            saveToCloud();
        });

        // Track boxes
        setupTrackBoxes(card, index);

        // Power tags
        setupPowerTags(card, index);
        card.querySelector('.add-power-tag').addEventListener('click', () => {
            if (!theme.locked) addPowerSlot(index);
        });

        // Weakness tag
        setupWeaknessTag(card, index);

        // Initial visual update
        updateThemeVisuals(card, index);
    });
}

function updateThemeVisuals(card, themeIndex) {
    const theme = characterData.themes[themeIndex];
    card.setAttribute('data-theme-type', theme.type);

    // Show/hide appropriate trackers
    const rainbowTrackers = card.querySelector('.rainbow-trackers');
    const anchorTrackers = card.querySelector('.anchor-trackers');

    if (theme.type === 'rainbow') {
        rainbowTrackers.style.display = 'block';
        anchorTrackers.style.display = 'none';
    } else {
        rainbowTrackers.style.display = 'none';
        anchorTrackers.style.display = 'block';
    }

    updateTrackDisplay(card, themeIndex);
    updateTagUnlockStatus(themeIndex);
}

function setupTrackBoxes(card, themeIndex) {
    const theme = characterData.themes[themeIndex];

    // Growth track (both rainbow and anchor have this)
    const growthBoxes = card.querySelectorAll('.growth-track .track-box');
    growthBoxes.forEach((box) => {
        const boxIndex=Number(box.dataset.index);
        box.setAttribute('role','button');box.tabIndex=0;
        box.setAttribute('aria-label','Theme '+(themeIndex+1)+' Growth '+(boxIndex+1));
        box.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();box.click();}};
        box.addEventListener('click', () => {
            // During play, grant Growth through the chosen activity or an earned reward.
            if (characterData.characterLocked) {
                if(characterData.downtimeUnlocked||!activeTable)cue('restOpen').click();
                else showNotification('Earn Growth through play or choose an activity when the MC opens downtime.');
                return;
            }
            
            const previousGrowth = theme.growth;
            
            if (boxIndex < theme.growth) {
                theme.growth = boxIndex;
            } else {
                theme.growth = boxIndex + 1;
            }
            
            // Visual feedback - flash animation
            box.classList.add('track-flash');
            setTimeout(() => box.classList.remove('track-flash'), 300);

            const ready=gain(theme,0);
            updateTrackDisplay(card,themeIndex);
            if((theme.growth!==previousGrowth||ready)&&!saveGrowth([themeIndex]))showNotification('Save or export to keep this progress.');
            saveToCloud();
            if(ready)openUpgrade(characterData,themeIndex,finishUpgrade);
        });
    });

    for(const box of card.querySelectorAll('.shade-track .track-box,.release-track .track-box')){
        const kind=box.dataset.track;
        box.setAttribute('role','button');box.tabIndex=0;
        box.setAttribute('aria-label','Theme '+(themeIndex+1)+' '+kind+' '+(Number(box.dataset.index)+1));
        box.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();box.click();}};
        box.onclick=()=>markDialog(characterData,themeIndex,Number(box.dataset.index)<theme[kind],commitJourney);
    }
}

function updateTrackDisplay(card, themeIndex) {
    const theme = characterData.themes[themeIndex];

    // Update growth
    const growthBoxes = card.querySelectorAll('.growth-track .track-box');
    growthBoxes.forEach((box, i) => {
        const filled=Number(box.dataset.index)<theme.growth;
        box.classList.toggle('filled', filled);
        box.setAttribute('aria-pressed',String(filled));
    });

    redrawProgress(themeIndex);
    for(const box of card.querySelectorAll('.shade-track .track-box,.release-track .track-box')){
        const filled=Number(box.dataset.index)<theme[box.dataset.track];
        box.textContent=filled?'✓':'';
        box.setAttribute('aria-pressed',String(filled));
    }
    // Update shade (rainbow)
    const shadeBoxes = card.querySelectorAll('.shade-track .track-box');
    shadeBoxes.forEach((box, i) => {
        box.classList.toggle('filled', i < theme.shade);
    });

    // Update release (anchor)
    const releaseBoxes = card.querySelectorAll('.release-track .track-box');
    releaseBoxes.forEach((box, i) => {
        box.classList.toggle('filled', i < theme.release);
    });
}

// Use the next reserved slot first, then extend the list. Never replace a
// player's text or re-index an existing combo when adding a new ability.
function addPowerSlot(index) {
    const theme = characterData.themes[index];
    const card = document.querySelectorAll('.theme-card')[index];
    const slot = theme.unlockedTags++;
    if (slot === theme.powerTags.length) {
        theme.powerTags.push('');
        theme.burntPowerTags.push(false);
    }
    setupPowerTags(card, index);
    updateTagUnlockStatus(index);
    const input = card.querySelectorAll('.tag-input')[slot];
    input.placeholder = 'Power Tag ' + (slot + 1);
    input.focus();
    saveToCloud();
    return slot;
}

function updateTagUnlockStatus(themeIndex) {
    const theme = characterData.themes[themeIndex];
    const card = document.querySelectorAll('.theme-card')[themeIndex];
    const tagItems = card.querySelectorAll('.tag-item');

    tagItems.forEach((item, i) => {
        const input = item.querySelector('.tag-input');
        const burnBtn = item.querySelector('.btn-burn');

        if (i < theme.unlockedTags) {
            item.classList.remove('greyed-tag');
            item.classList.add('unlocked');
            if (input) {
                input.disabled = false;
                input.placeholder = 'Power Tag ' + (i + 1);
            }
            if (burnBtn) burnBtn.disabled = false;
        } else {
            item.classList.add('greyed-tag');
            item.classList.remove('unlocked');
            if (input) {
                input.disabled = true;
                input.placeholder = 'Locked Tag ' + (i + 1);
            }
            if (burnBtn) burnBtn.disabled = true;
        }
    });
}

function renderCharacterLock() {
    renderLockAction(document.getElementById('lockCharacterBtn'), characterData);
}

function toggleCharacterLock() {
    setCharacterLock(characterData, !characterData.characterLocked);
    characterData.themes.forEach((theme, index) => renderThemeLock(themeCard(index), theme));
    renderSignature();
    renderCharacterLock();
    let saved = false;
    try { saved = saveLockState(characterData, localStorage); }
    catch { /* Storage can be blocked. Keep the current sheet usable. */ }
    const message = characterData.characterLocked ? 'Character locked.' : 'Character unlocked. You can edit your themes.';
    showNotification(message + (saved ? '' : ' Save or export to keep this change.'));
    saveToCloud();
}

// ================================
// TAG MANAGEMENT
// ================================

function setupPowerTags(card, themeIndex) {
    const theme = characterData.themes[themeIndex];
    const list = card.querySelector('.tag-list');
    // The standard folio has six slots. Keep extra slots supplied by an
    // advanced or homebrew character usable instead of hiding their tags.
    while (list.children.length < theme.powerTags.length) {
        const item = document.createElement('li');
        item.className = 'tag-item extra-slot';
        const input = document.createElement('input');
        input.className = 'tag-input';
        input.type = 'text';
        input.placeholder = 'Power Tag ' + (list.children.length + 1);
        item.appendChild(input);
        list.appendChild(item);
    }
    const tagItems = card.querySelectorAll('.tag-item');
    tagItems.forEach((item, tagIndex) => {
        item.hidden = tagIndex >= theme.powerTags.length;
        const input = item.querySelector('.tag-input');
        if (input.dataset.bound) return;
        input.dataset.bound = 'true';

        // Set initial value
        input.value = theme.powerTags[tagIndex] || '';

        // Update on input (only if unlocked)
        input.addEventListener('input', () => {
            if (tagIndex < theme.unlockedTags) {
                theme.powerTags[tagIndex] = input.value;

                // Refresh combo available tags when power tags change
                if (refreshComboAvailableTags) {
                    refreshComboAvailableTags();
                }

                saveToCloud();
            }
        });

        // Click to apply tag to roll (not permanent burning)
        input.addEventListener('click', () => {
            // Can't use if burnt or locked
            if (theme.burntPowerTags[tagIndex] || !input.value || tagIndex >= theme.unlockedTags) {
                return;
            }

            const tagKey = `theme${themeIndex}-power${tagIndex}`;
            if (!characterData.clickedTags.includes(tagKey)) {
                // Apply tag (add to current roll)
                characterData.clickedTags.push(tagKey);
                item.classList.add('applied');
                updatePowerDisplay();
            } else {
                // Un-apply tag
                characterData.clickedTags = characterData.clickedTags.filter(t => t !== tagKey);
                item.classList.remove('applied');
                updatePowerDisplay();
            }
        });

        // Set burnt state (from guaranteed hit burns)
        if (theme.burntPowerTags[tagIndex]) {
            item.classList.add('burnt');
            item.classList.remove('applied');
        }
    });
}

function updateAllThemes() {
    const themeCards = document.querySelectorAll('.theme-card');
    themeCards.forEach((card, themeIndex) => {
        const theme = characterData.themes[themeIndex];
        const tagItems = card.querySelectorAll('.tag-item');

        tagItems.forEach((item, tagIndex) => {
            if (theme.burntPowerTags[tagIndex]) {
                item.classList.remove('applied');
                item.classList.add('burnt');
            } else {
                item.classList.remove('burnt');
            }
        });
    });
}

function setupWeaknessTag(card, themeIndex) {
    const theme = characterData.themes[themeIndex];
    const input = card.querySelector('.weakness-input');

    input.value = theme.weaknessTag || '';

    input.addEventListener('input', () => {
        if(characterData.clickedTags.includes(weaknessKey(themeIndex,0)))toggleWeak(weaknessKey(themeIndex,0));
        theme.weaknessTag = input.value;
        saveToCloud();
    });

    input.addEventListener('click', () => {
        // Can't use if burnt
        if (theme.burntWeakness || !input.value) {
            return;
        }

        toggleWeak(weaknessKey(themeIndex,0));
    });

    // Set burnt state (from guaranteed hit burns)
    if (theme.burntWeakness) {
        input.classList.add('burnt');
        input.classList.remove('applied');
    }
}

function updateBurntTagsDisplay() {
    const burntList = document.getElementById('burntTagList');
    burntList.innerHTML = '';

    if (characterData.burntTags.length === 0) {
        burntList.innerHTML = '<p style="color: var(--text-secondary); text-align: center;">No burnt tags</p>';
        return;
    }

    characterData.burntTags.forEach(tag => {
        const tagDiv = document.createElement('div');
        tagDiv.className = 'burnt-tag-item';
        tagDiv.textContent = `${tag.type === 'power' ? '⚡' : '❌'} ${tag.name}`;
        if (tag.reason) tagDiv.textContent += ' · ' + tag.reason;
        burntList.appendChild(tagDiv);
    });
}

// Patch only the cost on the saved copy. Never save unrelated edits implicitly.
function persistCost(tag, reason) {
    try {
        const key = 'queerz-player-sheets-v1';
        const sheets = JSON.parse(localStorage.getItem(key) || '[]');
        const saved = sheets.find(s => s.characterId === characterData.characterId);
        if (!saved || !Array.isArray(saved.themes)) return false;
        if (tag) {
            if (!applyBurnout(saved, tag, reason)) return false;
        } else {
            for (const theme of saved.themes) {
                theme.burntPowerTags?.fill(false);
                theme.burntWeakness = false;
            }
            saved.burntTags = [];
        }
        localStorage.setItem(key, JSON.stringify(sheets));
        return true;
    } catch { return false; }
}

function recordBurnout(tag, reason) {
    if (!applyBurnout(characterData, tag, reason)) return false;
    if(choiceFor(characterData.lastRoll)==='vulnerable')settleChoice(characterData.lastRoll);
    const saved = persistCost(tag, reason);
    updateAllThemes();
    updateBurntTagsDisplay();
    updateStoryTagsDisplay();
    refreshComboAvailableTags?.();
    updatePowerDisplay();
    const text = tag.name + (tag.type === 'story' ? ' left play' : ' burned') + ' · ' + reason +
        (saved ? '' : ' · Save or export to keep this change.');
    cue('burnStatus').textContent = text;
    const choices = cue('rollResult').querySelector('.complications-list');
    if (choices) choices.textContent = text;
    showNotification(text);
    saveToCloud();
    return true;
}

function chooseCost() {
    const id = characterData.characterId;
    pickBurnout(characterData, characterData.lastRoll, (tag, reason) => {
        if (id !== characterData.characterId || !recordBurnout(tag, reason))
            throw new Error('The sheet changed. Close and choose again.');
    });
}

function receiveCost(q) {
    const key = 'burnout-' + characterData.characterId;
    let receipt = readCue(key);
    if (receipt?.id !== q.id) {
        document.querySelector('dialog.burn-dialog[open]')?.close();
        const applied = recordBurnout(q.tag, q.reason || 'Soft move');
        receipt = {id:q.id, applied};
        rememberCue(key, receipt);
        if (!applied) showNotification('Tag unavailable. Ask the MC to check the sheet.');
    }
    if (!receipt.applied) saveToCloud();
    broadcastToMc();
}

// ================================
// MOVE SELECTION
// ================================

function setupMoveSelection() {
    const moveIcons = document.querySelectorAll('.move-icon');
    const selectedMoveDisplay = document.getElementById('selectedMoveDisplay');

    moveIcons.forEach(icon => {
        icon.addEventListener('click', () => {
            if(icon.dataset.move!==characterData.selectedMove&&(ruling||characterData.weaknessRequest)){
                cancelWeak();setWeak([]);
            }
            // Deselect all
            moveIcons.forEach(i => {
                i.classList.remove('selected');
                i.setAttribute('aria-pressed', i === icon ? 'true' : 'false');
            });

            // Select this one
            icon.classList.add('selected');
            characterData.selectedMove = icon.dataset.move;
            refreshWeakness();saveToCloud();
            updatePoseOptions();

            // Update display
            const moveName = icon.querySelector('span:last-child').textContent;
            selectedMoveDisplay.textContent = `Selected: ${moveName}`;
            selectedMoveDisplay.style.background = 'rgba(138, 43, 226, 0.5)';
        });
    });
}

// ================================
// DICE ROLLING & JUICE
// ================================

// Helper function to get display name for moves
function getMoveDisplayName(moveKey) {
    const moveNames = {
        'strike-a-pose': 'Strike a Pose',
        'slay': 'Slay',
        'get-a-clue': 'Get a Clue',
        'talk-it-out': 'Talk It Out',
        'care': 'Care',
        'be-vulnerable': 'Be Vulnerable',
        'resist': 'Resist'
    };
    return moveNames[moveKey] || moveKey;
}

// Helper function to get move ID from display name (for combos)
function getMoveIdFromName(displayName) {
    const moveIds = {
        'Strike a Pose': 'strike-a-pose',
        'Slay': 'slay',
        'Get a Clue': 'get-a-clue',
        'Talk It Out': 'talk-it-out',
        'Care': 'care',
        'Be Vulnerable': 'be-vulnerable',
        'Resist': 'resist'
    };
    return moveIds[displayName] || displayName.toLowerCase().replace(/\s+/g, '-');
}

// ================================
// MOVE-SPECIFIC RESULT HANDLERS
// ================================

function handleMoveSpecificResult(move, total, power) {
    // Determine result type
    const isSuccess = total >= 10;
    const isPartial = total >= 7 && total < 10;
    const isMiss = total < 7;

    // Route to move-specific handler
    switch(move) {
        case 'strike-a-pose':
            handleStrikeAPoseResult(isSuccess, isPartial, isMiss, power);
            break;
        case 'slay':
            handleSlayResult(isSuccess, isPartial, isMiss, power);
            break;
        case 'get-a-clue':
            handleGetAClueResult(isSuccess, isPartial, isMiss, power);
            break;
        case 'talk-it-out':
            handleTalkItOutResult(isSuccess, isPartial, isMiss, power);
            break;
        case 'care':
            handleCareResult(isSuccess, isPartial, isMiss, power);
            break;
        case 'resist':
            handleResistResult(isSuccess, isPartial, isMiss, power);
            break;
        case 'be-vulnerable':
            handleBeVulnerableResult(isSuccess, isPartial, isMiss, power);
            break;
        default:
            console.warn('Unknown move:', move);
    }
}

// A move dialog belongs to the sheet and table where the roll happened.
function afterRoll(show) {
    const table = activeTable;
    const roll = characterData.lastRoll;
    setTimeout(() => {
        if (activeTable === table && roll === characterData.lastRoll && characterData.lastRollResult) show();
    }, 500);
}

// STRIKE A POSE - Juice spending
function handleStrikeAPoseResult(isSuccess, isPartial, isMiss, power) {
    if (isMiss) return; // No special handling for miss

    const roll = characterData.lastRoll;
    if (!roll?.juiceGained || roll.move !== 'strike-a-pose') return;
    afterRoll(() => openJuiceSpendingModal(roll.overdrive ? 'Strike a Pose · Overdrive' : 'Strike a Pose',
        roll.juiceGained, roll));
}

// SLAY - Upgrade selection
function handleSlayResult(isSuccess, isPartial, isMiss) {
    if (!isMiss)afterRoll(()=>openSlay(characterData.lastRoll,text=>finishReward(characterData.lastRoll,text)));
}

// GET A CLUE - Questions and complications
function handleGetAClueResult(isSuccess, isPartial, isMiss, power) {
    if (isMiss) return; // No special handling for miss

    const cluesGained = Math.max(1, power);
    characterData.clues += cluesGained;
    updateCluesDisplay();

    afterRoll(() => openGetAClueModal(cluesGained, isPartial));
}

// TALK IT OUT - Outcomes and complications
function handleTalkItOutResult(isSuccess, isPartial, isMiss, power) {
    if (isMiss || triggered(characterData.lastRoll)) return;

    afterRoll(() => openTalkItOutModal(power, isPartial));
}

// CARE - Remove statuses/tags
function handleCareResult(isSuccess, isPartial, isMiss, power) {
    if (isMiss) return; // No special handling for miss

    if(!triggered(characterData.lastRoll))afterRoll(() => openCareModal(power, isPartial));
}

// RESIST - Simple result display (no modal needed)
function handleResistResult(isSuccess, isPartial, isMiss, power) {
    cue('rollResult').textContent += isSuccess ? ' · No status' :
        isPartial ? ' · Reduce the incoming tier by one' : ' · Original tier only';
}

// BE VULNERABLE - Complication display
// Complications are shown inline by displayBeVulnerableResult()
function handleBeVulnerableResult(isSuccess, isPartial, isMiss, power) {
    if (isPartial && !characterData.lastRoll?.guaranteedHit)
        displayBeVulnerableResult(characterData.lastRoll.total, power);
}

function appliedTagNames() {
    return characterData.clickedTags.map(key => {
        const match = /^theme(\d+)-(?:power(\d+)|weakness)$/.exec(key);
        if (!match) return weaknesses(characterData.themes).find(w=>w.key===key)?.name||key;
        const theme = characterData.themes[match[1]];
        return match[2] === undefined ? theme.weaknessTag : theme.powerTags[match[2]];
    }).filter(Boolean).concat(characterData.storyTags.filter(tag => tag.clicked).map(tag => tag.name));
}

// Keep reactions out of the ordinary dice roller. In particular, a response
// can come in while the player is allocating Juice from a different move.
const cue = id => document.getElementById(id);
let requestedAction = null;
let currentReflex = null;
let hiddenReceipt = null;
const seenCues = new Map();
function cueKey(kind) {
    return ['queerz', activeTable.code, activeTable.uid, kind].join('.');
}
function readCue(kind) {
    const key = cueKey(kind);
    try { return seenCues.get(key) || JSON.parse(localStorage.getItem(key)); }
    catch { return seenCues.get(key); }
}
function rememberCue(kind, data) {
    const key = cueKey(kind);
    seenCues.set(key, data);
    try { localStorage.setItem(key, JSON.stringify(data)); }
    catch { /* The table's append-only roll key also guards against replay. */ }
}

function automaticResist(q) {
    const prior = readCue('reflex');
    if (prior?.id === q.id) {
        seenCues.set(cueKey('reflex'), prior);
        return prior;
    }
    const dice = [1, 2].map(() => Math.floor(Math.random() * 6) + 1);
    const power = Number.isSafeInteger(q.power) ? q.power : 0;
    const total = dice[0] + dice[1] + power;
    const tier = total >= 10 ? 0 : total >= 7 ? q.tier - 1 : q.tier;
    const result = total >= 10 ? 'success' : total >= 7 ? 'partial' : 'miss';
    const effect = total >= 10 ? 'Avoided' : total >= 7 ? 'Reduced by one tier' : 'Full effect';
    const resultText = effect + ' · ' + (tier ? q.status + '-' + tier : 'no status');
    const roll = {
        id: q.id, requestId: q.id, characterId: q.characterId, characterName: characterData.name,
        move: 'resist', moveName: 'Automatic Resist', dice, total, power, result, resultText,
        breakdown: [q.status + '-' + q.tier, q.reason, resultText].filter(Boolean).join(' · '),
        automatic: true, inOverdrive:q.overdrive===true||!!permanent(characterData,'resist'), incomingTier:q.tier,
        driveSource:permanent(characterData,'resist')?'Permanent Overdrive':q.overdrive?'MC confirmed':'', timestamp: Date.now()
    };
    const entry = { id: q.id, roll };
    rememberCue('reflex', entry);
    return entry;
}

async function deliverReflex(entry) {
    const table = activeTable;
    if (entry.sent || entry.sending) return;
    if (entry.failed) {
        cue('retryReflex').hidden = false;
        cue('reflexState').textContent = 'Delivery unconfirmed. Check with the MC or resend the same dice.';
        return;
    }
    entry.sending = true;
    const sent = await broadcastDiceRoll(entry.roll);
    entry.sending = false;
    if (activeTable !== table || currentReflex?.id !== entry.id) return;
    entry.sent = sent;
    entry.failed = !sent;
    rememberCue('reflex', entry);
    cue('retryReflex').hidden = sent;
    cue('reflexState').textContent = sent ? 'Waiting for MC confirmation.' :
        'Delivery unconfirmed. Check with the MC or resend the same dice.';
}

function renderCues({ detail = {} }) {
    centreCues=detail;
    centreUpdate?.();
    const { prompts, sceneOutcome } = detail;
    const table = activeTable;
    if (receiveNotebook(table,characterData,detail.investigations,showNotification)) {
        updateCluesDisplay();
        updateClueQuestionsList();
        saveToCloud();
    }
    const newScene = sceneOutcome?.scene && (cue('sceneResult').textContent !== sceneOutcome.scene ||
        cue('shiftResult').textContent !== (sceneOutcome.shift || ''));
    if (newScene) showNotification('MC · ' + sceneOutcome.scene);
    const lastAction = requestedAction?.id;
    const match = q => table && q && q.uid === table.uid && q.characterId === characterData.characterId &&
        characterData.name.trim() && /^[\w-]{1,64}$/.test(q.id);
    const correction=prompts?.['undo_'+table?.uid];
    if(match(correction)&&correction.state==='issued'){
        const message=historyForSeat.apply(table,characterData,correction,localStorage);
        if(message){
            if(message.startsWith('MC undid')){
                clearReward();
                dismissJuiceDraft();
                document.querySelectorAll('dialog[open]').forEach(d=>d.close());
                clearAppliedTags();
                characterData.activeCombo=null;
                characterData.lastRollResult=null;
                cue('rollResult').replaceChildren();
                loadCharacterToUI();
                updateBurntTagsDisplay();
                updatePowerDisplay();
            }
            showNotification(message);
            broadcastToMc();
        }
    }
    const decision=prompts?.['weakness_'+table?.uid];
    if(match(decision))receiveWeak(decision);
    const cost = prompts?.['burnout_' + table?.uid];
    if (match(cost) && cost.state === 'issued') receiveCost(cost);
    const reaction = prompts?.['reaction_' + table?.uid];
    const action = prompts?.['action_' + table?.uid];
    cue('sharedChange').hidden = !sceneOutcome?.scene;
    cue('sceneResult').textContent = sceneOutcome?.scene || '';
    cue('shiftResult').textContent = sceneOutcome?.shift || '';
    cue('shiftLine').hidden = !sceneOutcome?.shift;
    requestedAction = match(action) && action.state === 'pending' && readCue('action')?.id !== action.id ? action : null;
    cue('requestedMove').hidden = !requestedAction;
    if (requestedAction && action.id !== lastAction) showNotification('MC requests ' + getMoveDisplayName(action.move));
    cue('movePrompt').textContent = requestedAction ?
        ['MC requests ' + getMoveDisplayName(action.move), action.context].filter(Boolean).join(' · ') : '';

    const visible = match(reaction) && reaction.move === 'resist' && hiddenReceipt !== reaction.id;
    cue('reflexResult').hidden = !visible;
    if(!visible)cue('reflexReward').replaceChildren();
    if (!visible) {
        if(choiceFor(centreReaction))saveToCloud();
        centreReaction=null;setReactionChoice(null);
        currentReflex = null;
        cue('reflexDice').textContent = cue('reflexState').textContent = '';
        return;
    }
    const q = reaction;
    const confirmed = q.state === 'confirmed';
    cue('reflexResult').dataset.receipt = q.id;
    const prior = readCue('reflex');
    const entry = confirmed ? (prior?.id === q.id ? prior : null) : automaticResist(q);
    const roll = entry?.roll;
    if(choiceFor(roll)!==choiceFor(centreReaction))saveToCloud();
    centreReaction=roll;setReactionChoice(roll);
    const incoming = q.status + '-' + q.tier;
    const dice = roll ? roll.dice.join(' + ') + ' with Power ' + roll.power + ' = ' : '';
    cue('reflexDice').textContent = [incoming, dice + (confirmed ? q.total : roll.total), q.reason,
        confirmed ? q.outcome : roll.resultText,
        !q.overdrive && !roll?.inOverdrive && (confirmed ? q.total : roll.total)>=12?'12+ · No Overdrive declared.':''
    ].filter(Boolean).join(' · ');
    const card=cue('reflexReward');
    if(!roll || card.dataset.roll!==q.id || !card.hasChildNodes()){
        card.dataset.roll=q.id;
        showReward(card,roll,finishReward);
    }
    cue('closeReflex').hidden = !confirmed;
    cue('retryReflex').hidden = true;
    cue('reflexState').textContent = confirmed ? 'Confirmed by MC.' : 'Waiting for MC confirmation.';
    if (currentReflex?.id !== q.id && !confirmed) showNotification('Automatic Resist · ' + roll.resultText);
    currentReflex = confirmed ? null : entry;
    if (!confirmed) deliverReflex(entry);
}

function setupCues() {
    const reflex=element('div',null,'move-reward');reflex.id='reflexReward';reflex.hidden=true;
    cue('reflexState').after(reflex);
    const reward=element('div',null,'move-reward');reward.id='moveReward';reward.hidden=true;
    cue('rollResult').after(reward);
    cue('poseOverdrive').addEventListener('change',()=>refreshWeakness());
    document.addEventListener('mc-cues', renderCues);
    cue('retryReflex').onclick = () => {
        if (!currentReflex) return;
        currentReflex.failed = false;
        deliverReflex(currentReflex);
    };
    cue('closeReflex').onclick = () => {
        if(choiceFor(centreReaction)&&!confirm('Dismiss the unclaimed Resist benefit?'))return;
        centreReaction=null;setReactionChoice(null);saveToCloud();
        hiddenReceipt = cue('reflexResult').dataset.receipt;
        cue('reflexResult').hidden = true;
    };
    cue('prepareMove').onclick = () => {
        if (!requestedAction) return;
        const icon = Array.from(document.querySelectorAll('.move-icon')).find(i => i.dataset.move === requestedAction.move);
        icon?.click();
        icon?.scrollIntoView({ block: 'center' });
    };
    cue('askMC').onclick = () => askClueQuestion(true);
    cue('openNotebook').onclick = () => openGetAClueModal(null, false);
}

function recordRoll(dice, total, power, result, resultText, burntTag = null) {
    clearReward();
    const source=burntTag?'':currentDrive();
    const award = resolveJuice(characterData.selectedMove, total, power, {
        overdrive: !!source,
        versatile: juiceEl('poseVersatile').checked,
        house: characterData.juiceHouseRule
    });
    const roll = {
        ...award,
        weaknessGrowth:burntTag?[]:selected(characterData).map(w=>w.i+1),
        inOverdrive:!!source,driveSource:source,
        slayFree:!burntTag && characterData.selectedMove==='slay' ? [...new Set(activePerks(characterData)
          .map(p=>p.name==='1 Vs. 100'?'coverage':p.name==='Love The Limelight'?'focus':'').filter(Boolean))]:[],
        characterId: characterData.characterId, characterName: characterData.name, move: characterData.selectedMove,
        moveName: getMoveDisplayName(characterData.selectedMove),
        dice, total, power, result, resultText, timestamp: Date.now(),
        burntTag, burntTagUsed: !!burntTag, guaranteedHit: !!burntTag,
        burnSlots: burntTag ? [] : rolledSlots(characterData),
        tags: burntTag ? [burntTag] : appliedTagNames(),
        breakdown: burntTag ? 'Burn for a hit' : document.getElementById('powerBreakdown').textContent,
        juiceSpent: burntTag ? 0 : characterData.pendingJuice,
        statusPower: statusPower()
    };
    characterData.lastRoll = roll;
    if(triggered(roll))cue('rollResult').textContent+=' · Overdrive';
    showReward(cue('moveReward'),roll,finishReward);
    if (!burntTag) characterData.pendingJuice = 0;
    characterData.juice += award.juiceGained;
    updateJuiceDisplay();
    updatePoseOptions();
    if (award.juiceGained) {
        document.getElementById('rollResult').textContent += ` · +${award.juiceGained} Juice`;
    }
    // Requests already have a unique event key. Firebase supplies it for free rolls.
    const table = activeTable;
    if (!table) return;
    if (requestedAction && requestedAction.move === roll.move && requestedAction.characterId === roll.characterId) {
        roll.requestId = roll.id = requestedAction.id;
        rememberCue('action', { id: roll.id });
        requestedAction = null;
        cue('requestedMove').hidden = true;
    }
    broadcastDiceRoll(roll).then(sent => {
        if (table === activeTable && !sent) showNotification('Roll kept on this sheet. MC delivery could not be confirmed.');
    });
}

function setupDiceRoller() {
    const rollBtn = document.getElementById('rollBtn');
    const panel=element('div',null,'weak-status');panel.id='weakStatus';panel.hidden=true;
    panel.setAttribute('role','status');rollBtn.before(panel);
    const burnForGuaranteedHitBtn = document.getElementById('burnForGuaranteedHitBtn');
    const resetBtn = document.getElementById('resetBtn');
    const rollResult = document.getElementById('rollResult');

    // NORMAL ROLL (with applied tags)
    rollBtn.addEventListener('click', () => {
        // Check if move is selected
        if (!characterData.selectedMove) {
            alert('⚠️ You must select a Core Move before rolling!');
            return;
        }

        if(!canRollWeakness())return;
        document.querySelector('.earned-growth')?.remove();
        const power = calculateTotalPower();

        // Roll 2d6 (standard PbtA dice roll)
        const die1 = Math.floor(Math.random() * 6) + 1;
        const die2 = Math.floor(Math.random() * 6) + 1;
        const baseRoll = die1 + die2;
        const total = baseRoll + power;

        // Display result
        let resultClass = '';
        let resultText = '';
        if (total >= 10) {
            resultClass = 'success';
            resultText = '🌟 SUCCESS!';
        } else if (total >= 7) {
            resultClass = 'partial';
            resultText = '⚡ PARTIAL SUCCESS!';
        } else {
            resultClass = 'miss';
            resultText = '💥 MISS!';
        }



        rollResult.className = `roll-result ${resultClass}`;
        const powerDisplay = power ? ` ${power < 0 ? '−' : '+'} ${Math.abs(power)} (power)` : '';
        rollResult.textContent = `${resultText}\nRolled: ${die1} + ${die2}${powerDisplay} = ${total}`;

        // Store roll result for Juice spending and MC display
        characterData.lastRollResult = {
            die1: die1,
            die2: die2,
            baseBonus: 0,
            power: power,
            total: total,
            resultClass: resultClass,
            resultText: resultText,
            success: total >= 10,
            partialSuccess: total >= 7 && total < 10,
            timestamp: Date.now()
        };

        recordRoll([die1, die2], total, power, resultClass, resultText);

        // Theme tags remain clicked until the player presses "Reset Dice & Clear Applied Tags"
        // This allows players to see which tags they used for the roll

        // Consume only the temporary effects that contributed to this roll.
        finishAppliedEffects();
        handleMoveSpecificResult(characterData.selectedMove, total, power);
        markWeaknessGrowth();
        if (characterData.name.trim()) broadcastToMc();
        saveToCloud();
    });

    // BURN TAG FOR GUARANTEED HIT
    burnForGuaranteedHitBtn.addEventListener('click', () => {
        // Check if move is selected
        if (!characterData.selectedMove) {
            alert('⚠️ You must select a Core Move before using this!');
            return;
        }

        if(ruling||characterData.weaknessRequest){
            showNotification('Resolve or clear the weakness before burning for a hit.');return;
        }
        // Collect all available (non-burnt) tags
        const availableTags = [];
        characterData.themes.forEach((theme, themeIndex) => {
            theme.powerTags.forEach((tag, tagIndex) => {
                if (tag && tagIndex < theme.unlockedTags && !theme.burntPowerTags[tagIndex]) {
                    availableTags.push({
                        name: tag,
                        themeIndex: themeIndex,
                        tagIndex: tagIndex,
                        type: 'power'
                    });
                }
            });
            // Also add weakness tags
            if (theme.weaknessTag && !theme.burntWeakness) {
                availableTags.push({
                    name: theme.weaknessTag,
                    themeIndex: themeIndex,
                    type: 'weakness'
                });
            }
        });

        characterData.storyTags.forEach((tag, index) => {
            if (tag.playerCreated && tag.isOngoing && !tag.isTemporary) {
                availableTags.push({ name: tag.name, type: 'story', index });
            }
        });
        if (availableTags.length === 0) {
            alert('❌ No available tags to burn! All tags are already burnt.\n\nChoose Recover from action in Downtime to recover them.');
            return;
        }

        // Prompt user to select ONE tag
        const tagNames = availableTags.map((t, i) => `${i + 1}. ${t.name} (${t.type})`).join('\n');
        const selection = prompt(`🔥 BURN TAG FOR GUARANTEED HIT\n\nSelect ONE tag to burn:\n\n${tagNames}\n\nEnter the number (1-${availableTags.length}):`);

        if (!selection) return; // User cancelled

        const tagNum = parseInt(selection);
        if (isNaN(tagNum) || tagNum < 1 || tagNum > availableTags.length) {
            alert('Invalid selection!');
            return;
        }

        const selectedTag = availableTags[tagNum - 1];

        if (selectedTag.type === 'story') {
            // Demo Game p. 25. A burnt ongoing story tag leaves play.
            characterData.storyTags.splice(selectedTag.index, 1);
        } else {
            const theme = characterData.themes[selectedTag.themeIndex];
            if (selectedTag.type === 'power') theme.burntPowerTags[selectedTag.tagIndex] = true;
            else theme.burntWeakness = true;
            characterData.burntTags.push({
                type: selectedTag.type,
                themeIndex: selectedTag.themeIndex,
                tagIndex: selectedTag.type === 'power' ? selectedTag.tagIndex : null,
                name: selectedTag.name
            });
        }

        // Demo Game p. 22: the total is fixed at 7. Only statuses modify
        // the effect Power of 3. No dice, clicked power tags or combos.
        const finalPower = 3 + statusPower();
        const finalTotal = 7;
        rollResult.className = 'roll-result partial guaranteed-hit';
        rollResult.textContent = `🔥 Burnt ${selectedTag.name} · Guaranteed hit 7 · Power ${finalPower}`;

        // Store roll result for MC display
        characterData.lastRollResult = {
            die1: '🔥',
            die2: '🔥',
            baseBonus: 0,
            power: finalPower,
            total: finalTotal,
            resultClass: 'partial',
            resultText: '🔥 GUARANTEED HIT!',
            success: false,
            partialSuccess: true,
            guaranteedHit: true,
            burntTag: selectedTag.name,
            timestamp: Date.now()
        };

        recordRoll([], finalTotal, finalPower, 'partial', '🔥 GUARANTEED HIT!', selectedTag.name);

        showNotification(`🔥 Tag Burned: ${selectedTag.name}`);

        // Update UI
        updateAllThemes();
        updateBurntTagsDisplay();

        // The other story tags do not affect a guaranteed hit.
        finishAppliedEffects(true);
        clearAppliedTags();
        handleMoveSpecificResult(characterData.selectedMove, finalTotal, finalPower);
        if (characterData.name.trim()) broadcastToMc();
        saveToCloud();
    });

    resetBtn.addEventListener('click', () => {
        resetDiceRoll();
    });
}

// ================================
// MOVE-SPECIFIC HANDLERS
// ================================

/**
 * Main move handler - dispatches to specific move functions
 */
function handleMoveRoll(rollTotal, power, selectedMove) {
    if (!selectedMove) return;

    setTimeout(() => {
        switch (selectedMove) {
            case 'slay':
                displaySlayResult(rollTotal, power);
                break;
            case 'strike-a-pose':
                if (rollTotal >= 7) handleStrikeAPoseResult(rollTotal >= 10, rollTotal < 10, false, power);
                break;
            case 'get-a-clue':
                displayGetAClueResult(rollTotal, power);
                break;
            case 'talk-it-out':
                displayTalkItOutResult(rollTotal, power);
                break;
            case 'care':
                displayCareResult(rollTotal, power);
                break;
            case 'resist':
                displayResistResult(rollTotal, power);
                break;
            case 'be-vulnerable':
                displayBeVulnerableResult(rollTotal, power);
                break;
            default:
                console.log('No specific handler for move:', selectedMove);
        }
    }, 500);
}

/**
 * SLAY - Choose upgrades based on result
 */
function displaySlayResult(rollTotal) {
    if(rollTotal>=7)handleSlayResult();
}

/**
 * GET A CLUE - Generate Clues and handle complications
 */
function displayGetAClueResult(rollTotal, power) {
    if (rollTotal >= 7) {
        // Generate Clues = Power
        const cluesGained = Math.max(1, power);
        characterData.clues += cluesGained;
        updateCluesDisplay();

        // Open Get a Clue modal
        const hasComplications = rollTotal >= 7 && rollTotal < 10;
        openGetAClueModal(cluesGained, hasComplications);

        saveToCloud();
    }
    // Miss: MC makes hard move (no special UI needed)
}

/**
 * TALK IT OUT - Choose outcome and handle complications
 */
function displayTalkItOutResult(rollTotal, power) {
    const rollResultDiv = document.getElementById('rollResult');
    
    if (rollTotal >= 10) {
        // SUCCESS (10+) - Show inline options, no modal needed
        rollResultDiv.innerHTML += `<div class="move-result-detail talk-it-out-result success">
            <h4>✨ TALK IT OUT: Success!</h4>
            <p>Choose ONE outcome:</p>
            <div class="outcome-options">
                <div class="outcome-option" onclick="showNotification('📈 Make Progress - They see things more your way')">
                    <strong>📈 Make Progress</strong> - They see things more your way
                </div>
                <div class="outcome-option" onclick="showNotification('🤝 Strike a Deal - Agreed on a trade or compromise')">
                    <strong>🤝 Strike a Deal</strong> - Agree on a trade or compromise
                </div>
                <div class="outcome-option" onclick="showNotification('💕 Bond - Give them a relationship status (tier = ${power})')">
                    <strong>💕 Bond</strong> - Give them a relationship status (tier = ${power})
                </div>
            </div>
        </div>`;
    } else if (rollTotal >= 7) {
        // PARTIAL (7-9) - Show modal with complications
        openTalkItOutModal(power, true);
    }
    // Miss (6-): They put up walls / MC makes hard move (shown in standard roll result)
}

/**
 * CARE - Remove statuses/tags equal to Power
 */
function displayCareResult(rollTotal, power) {
    if (rollTotal >= 7) {
        const hasSideEffect = rollTotal >= 7 && rollTotal < 10;
        openCareModal(power, hasSideEffect);
    }
    // Miss: Care backfires / MC makes hard move
}

/**
 * RESIST - Show tier reduction result
 */
function displayResistResult(rollTotal, power) {
    const rollResultDiv = document.getElementById('rollResult');

    if (rollTotal >= 10) {
        // Full resist - take NO status
        rollResultDiv.innerHTML += `<div class="move-result-detail resist-result">
            <h3>🛡️ RESIST: Full Defense!</h3>
            <p>You completely fend off the effect - take NO status!</p>
        </div>`;
    } else if (rollTotal >= 7) {
        // Partial resist - reduce by 1 tier
        rollResultDiv.innerHTML += `<div class="move-result-detail resist-result">
            <h3>🛡️ RESIST: Partial Defense</h3>
            <p>Take the status with <strong>ONE LESS TIER</strong></p>
            <p class="example-text">Example: Guilty-3 becomes Guilty-2</p>
        </div>`;
    } else {
        // Miss - take full status
        rollResultDiv.innerHTML += `<div class="move-result-detail resist-result miss">
            <h3>❌ RESIST: Failed</h3>
            <p>You take the <strong>FULL STATUS</strong> as intended</p>
        </div>`;
    }
}

/**
 * BE VULNERABLE - Show complications on 7-9
 */
function displayBeVulnerableResult(rollTotal, power) {
    const rollResultDiv = document.getElementById('rollResult');

    if (rollTotal >= 10) {
        // Success - it's wonderful!
        rollResultDiv.innerHTML += `<div class="move-result-detail vulnerable-result success">
            <h3>✨ BE VULNERABLE: Success!</h3>
            <p>You do it and it's <strong>WONDERFUL</strong>! 🌟</p>
            <p>The MC will narrate the positive outcome.</p>
        </div>`;
    } else if (rollTotal >= 7) {
        // Partial - MC chooses complication
        rollResultDiv.innerHTML += `<div class="move-result-detail vulnerable-result partial">
            <h3>⚡ BE VULNERABLE: Partial Success</h3>
            <p>You do it, but the MC chooses ONE complication:</p>
            <div class="complications-list">
                <button class="complication-option" onclick="applyBeVulnerableComplication('side-effects')">
                    😰 <strong>Side Effects</strong><br>
                    <span>Take negative status (sweaty-2, laughing-stock-1, etc.) - cannot Resist</span>
                </button>
                <button class="complication-option" onclick="applyBeVulnerableComplication('burnout')">
                    🔥 <strong>Burnout</strong><br>
                    <span>Record one tag if your MC asks you to. A burn sent by your MC appears automatically.</span>
                </button>
                <button class="complication-option" onclick="applyBeVulnerableComplication('drama')">
                    🎭 <strong>Drama</strong><br>
                    <span>Dramatic story complication (seen by wrong person, etc.)</span>
                </button>
            </div>
        </div>`;
    } else {
        // Miss - fail OR succeed with hard move
        rollResultDiv.innerHTML += `<div class="move-result-detail vulnerable-result miss">
            <h3>💥 BE VULNERABLE: Miss</h3>
            <p>You <strong>FAIL</strong> OR succeed but MC makes a hard move</p>
        </div>`;
    }
}

/**
 * BE VULNERABLE - Apply complication (called by MC)
 */
window.applyBeVulnerableComplication = function(complicationType) {
    let message = '';

    switch (complicationType) {
        case 'side-effects':
            message = '😰 Side Effects applied! MC will assign a negative status (cannot be Resisted).';
            break;
        case 'burnout':
            return chooseCost();
        case 'drama':
            message = '🎭 Drama! MC will narrate a dramatic story complication.';
            break;
    }

    if(message&&choiceFor(characterData.lastRoll)==='vulnerable')settleChoice(characterData.lastRoll);
    showNotification(message);
    saveToCloud();
};

// ================================
// MODAL FUNCTIONS FOR MOVES
// ================================

/**
 * GET A CLUE MODAL
 */
function openGetAClueModal(cluesGained, hasComplications) {
    const earned = cue('getAClueCluesCount');
    earned.parentElement.hidden = cluesGained === null;
    earned.textContent = cluesGained ?? 0;
    cue('getAClueCluesRemaining').textContent = characterData.clues;
    const free=cluesGained!==null&&triggered(characterData.lastRoll)&&characterData.lastRoll.move==='get-a-clue';
    cue('getAClueModal').querySelector('.drive-preview')?.remove();
    if(free)earned.parentElement.after(element('p',rewards['get-a-clue'],'drive-preview'));
    cue('clueQuestionInput').dataset.free=free?'yes':'no';
    cue('questionStatus').textContent = activeTable ? '' : 'Join a table to send a question to the MC.';
    updateCluesDisplay();
    cue('getAClueComplications').style.display = hasComplications ? 'block' : 'none';
    cue('clueQuestionInput').value = '';
    updateClueQuestionsList();
    cue('getAClueModal').classList.remove('hidden');
}

function closeGetAClueModal() {
    cue('getAClueModal').classList.add('hidden');
}

function askClueQuestion(send = false) {
    const input = cue('clueQuestionInput');
    const question = input.value.trim();
    if (!question) return alert('Enter a question first.');
    const free=input.dataset.free==='yes';
    if (!free && characterData.clues < 1) return alert('Each question costs one Clue.');
    const entry = {question, answer:''};
    if (send) {
        if (!activeTable || !characterData.name.trim()) return alert('Join a table with a named character first.');
        if (!queueQuestion(activeTable,characterData,entry)) return alert('Wait for the MC to receive your earlier questions.');
    }
    if(free){
        input.dataset.free='no';
        const hint=cue('getAClueModal').querySelector('.drive-preview');
        if(hint)hint.textContent='Direct question recorded. Each follow-up costs one Clue.';
        finishReward(characterData.lastRoll,'Direct answer earned · All Clues available for follow-ups.');
    }else characterData.clues--;
    characterData.clueJournal.unshift(entry);
    input.value = '';
    updateCluesDisplay();
    updateClueQuestionsList();
    cue('questionStatus').textContent = send ? 'See delivery status below. Retries cost no Clues.' : 'Recorded privately. Ask aloud or in chat.';
    if (send) broadcastToMc();
    showNotification(free?'Overdrive · No Clue spent.':'1 Clue spent.');
    saveToCloud();
}

function updateClueQuestionsList() {
    const list = cue('clueQuestionsList');
    const editing = document.activeElement;
    const position = list.contains(editing) ? [editing.dataset.note,editing.selectionStart,editing.selectionEnd] : null;
    list.replaceChildren();
    if (!characterData.clueJournal.length) list.textContent = 'No questions recorded yet.';
    for (const entry of characterData.clueJournal) {
        const row = document.createElement('article');
        row.className = 'clue-note';
        row.textContent = entry.question;
        const state = deliveryState(activeTable,entry);
        if (state) row.append(element('small',state));
        if (state === 'Awaiting delivery') {
            const retry = element('button','Retry delivery','grow-button');
            retry.type='button';
            retry.onclick = () => broadcastToMc();
            row.append(retry);
        }
        if (entry.mcAnswer) row.append(element('p',entry.mcAnswer,'mc-answer'));
        if (entry.discovery) row.append(element('strong','Story tag · '+entry.discovery,'discovery'));
        const answer = document.createElement('textarea');
        answer.rows = 2;
        answer.maxLength = 1200;
        answer.placeholder = 'Your private notes';
        answer.dataset.note = entry.id || 'local-'+characterData.clueJournal.indexOf(entry);
        answer.setAttribute('aria-label','Your notes for '+entry.question);
        answer.value = entry.answer;
        answer.oninput = () => {
            entry.answer = answer.value;
            saveToCloud();
        };
        row.append(answer);
        list.append(row);
        if (position && answer.dataset.note === position[0]) {
            answer.focus({preventScroll:true});
            answer.setSelectionRange(position[1],position[2]);
        }
    }
}

window.applyGetAClueComplication = function(complicationType) {
    let message = '';

    switch (complicationType) {
        case 'counter-question':
            message = '🔄 Counter Question! The MC/player asks YOU a question for each Clue you spent.';
            break;
        case 'side-effects':
            message = '😰 Side Effects! Take tier-1 relevant status (muddy-1, infatuated-1, etc.) - cannot Resist.';
            break;
        case 'drama':
            message = '🎭 Drama! A dramatic story complication occurs (seen spying, someone notices, etc.).';
            break;
    }

    if(message&&choiceFor(characterData.lastRoll)==='clue')settleChoice(characterData.lastRoll);
    showNotification(message);
    saveToCloud();
};

/**
 * TALK IT OUT MODAL
 */
function openTalkItOutModal(power, hasComplications) {
    const modal = document.getElementById('talkItOutModal');
    const powerDisplay = document.getElementById('talkItOutPower');
    const complicationsSection = document.getElementById('talkItOutComplications');

    powerDisplay.textContent = power;

    // Reset radio buttons
    document.querySelectorAll('#talkItOutModal input[type="radio"]').forEach(radio => {
        radio.checked = false;
    });

    // Show/hide complications
    if (hasComplications) {
        complicationsSection.style.display = 'block';
    } else {
        complicationsSection.style.display = 'none';
    }

    modal.classList.remove('hidden');
}

function closeTalkItOutModal() {
    document.getElementById('talkItOutModal').classList.add('hidden');
}

function confirmTalkItOut() {
    const selectedOutcome = document.querySelector('#talkItOutModal input[name="talkItOutOutcome"]:checked');

    if (!selectedOutcome) {
        alert('Please select an outcome!');
        return;
    }

    const outcomeLabels = {
        'make-progress': 'Make Progress - They see things more your way',
        'strike-deal': 'Strike a Deal - Agree to trade/compromise',
        'bond': `Bond - Give them relationship status (tier = ${document.getElementById('talkItOutPower').textContent})`
    };

    showNotification(`Talk It Out: ${outcomeLabels[selectedOutcome.value]}`);

    settleChoice(characterData.lastRoll);
    closeTalkItOutModal();
    saveToCloud();
}

window.applyTalkItOutComplication = function(complicationType) {
    let message = '';

    switch (complicationType) {
        case 'condition':
            message = '💰 Condition/Price! They have a condition or price you won\'t like.';
            break;
        case 'understanding':
            message = '👁️ Show Understanding! They want you to prove you understand their perspective.';
            break;
        case 'attached':
            const power = document.getElementById('talkItOutPower').textContent;
            message = `💔 Get Attached! They give YOU a relationship status (tier = ${power}).`;
            break;
    }

    showNotification(message);
    saveToCloud();
};

/**
 * CARE MODAL
 */
function openCareModal(power, hasSideEffect) {
    const modal = document.getElementById('careModal');
    modal.querySelector('.drive-preview')?.remove();
    if(triggered(characterData.lastRoll)&&characterData.lastRoll.move==='care')
        modal.querySelector('.move-modal-header').append(element('p','Overdrive · Two additional points included. Resolve effects on other sheets with the MC.','drive-preview'));
    const powerDisplay = document.getElementById('carePowerDisplay');
    const pointsRemaining = document.getElementById('carePointsRemaining');
    const statusList = document.getElementById('careStatusList');
    const storyTagList = document.getElementById('careStoryTagList');
    const sideEffectSection = document.getElementById('careSideEffect');

    powerDisplay.textContent = power;
    pointsRemaining.textContent = power;

    // Store modal state for filtering
    if (!window.careModalState) {
        window.careModalState = {
            showPositive: false,
            showNegative: true,
            showStoryStatuses: false,
            showStoryTags: false
        };
    }

    // Render the status lists with current filters
    renderCareStatusList();
    renderCareStoryTagList();

    modal.onchange=updateCarePointsRemaining;

    // Show/hide side effect warning
    if (hasSideEffect) {
        sideEffectSection.style.display = 'block';
    } else {
        sideEffectSection.style.display = 'none';
    }

    modal.classList.remove('hidden');
}

function renderCareStatusList() {
    const statusList = document.getElementById('careStatusList');
    statusList.innerHTML = '';

    if (characterData.currentStatuses.length === 0) {
        statusList.innerHTML = '<p class="empty-message">No current statuses</p>';
        return;
    }

    // Add filter controls
    const filterDiv = document.createElement('div');
    filterDiv.style.cssText = 'margin-bottom: 15px; padding: 10px; background: rgba(0,0,0,0.2); border-radius: 8px;';
    filterDiv.innerHTML = `
        <div style="font-weight: bold; margin-bottom: 8px; color: var(--text-primary);">Filter Statuses:</div>
        <label style="display: block; margin: 5px 0; cursor: pointer;">
            <input type="checkbox" id="careShowNegative" ${window.careModalState.showNegative ? 'checked' : ''} style="margin-right: 8px;">
            Show Negative (debuffs) - Recommended
        </label>
        <label style="display: block; margin: 5px 0; cursor: pointer;">
            <input type="checkbox" id="careShowPositive" ${window.careModalState.showPositive ? 'checked' : ''} style="margin-right: 8px;">
            Show Positive (buffs)
        </label>
        <label style="display: block; margin: 5px 0; cursor: pointer;">
            <input type="checkbox" id="careShowStoryStatuses" ${window.careModalState.showStoryStatuses ? 'checked' : ''} style="margin-right: 8px;">
            Show Story Statuses
        </label>
    `;
    statusList.appendChild(filterDiv);

    // Add filter change listeners
    document.getElementById('careShowNegative').addEventListener('change', (e) => {
        window.careModalState.showNegative = e.target.checked;
        renderCareStatusList();
    });
    document.getElementById('careShowPositive').addEventListener('change', (e) => {
        window.careModalState.showPositive = e.target.checked;
        renderCareStatusList();
    });
    document.getElementById('careShowStoryStatuses').addEventListener('change', (e) => {
        window.careModalState.showStoryStatuses = e.target.checked;
        renderCareStatusList();
    });

    // Filter and display statuses
    let visibleCount = 0;
    characterData.currentStatuses.forEach((status, index) => {
        const category = status.modifier > 0 ? 'positive'
            : status.modifier < 0 ? 'negative' : categorizeStatus(status.name);

        // Apply filters
        if (category === 'negative' && !window.careModalState.showNegative) return;
        if (category === 'positive' && !window.careModalState.showPositive) return;
        if (category === 'story' && !window.careModalState.showStoryStatuses) return;

        visibleCount++;
        const statusDiv = document.createElement('div');
        statusDiv.className = 'care-removable-item';
        const tier = Number(status.tier) || Math.abs(status.modifier) || 1;

        // Add category indicator
        let categoryIcon = '';
        if (category === 'positive') categoryIcon = '✓';
        else if (category === 'negative') categoryIcon = '✗';
        else categoryIcon = '○';

        statusDiv.innerHTML = `
            <label>
                <input type="checkbox" data-type="status" data-index="${index}" data-tier="${tier}">
                <span>${categoryIcon} ${escapeHtml(status.name)} (Tier ${tier})</span>
            </label>
        `;
        statusList.appendChild(statusDiv);
    });

    if (visibleCount === 0) {
        const emptyMsg = document.createElement('p');
        emptyMsg.className = 'empty-message';
        emptyMsg.textContent = 'No statuses match current filters';
        statusList.appendChild(emptyMsg);
    }
}

function renderCareStoryTagList() {
    const storyTagList = document.getElementById('careStoryTagList');
    storyTagList.innerHTML = '';

    if (characterData.storyTags.length === 0) {
        storyTagList.innerHTML = '<p class="empty-message">No story tags</p>';
        return;
    }

    // Add filter toggle
    const filterDiv = document.createElement('div');
    filterDiv.style.cssText = 'margin-bottom: 15px; padding: 10px; background: rgba(0,0,0,0.2); border-radius: 8px;';
    filterDiv.innerHTML = `
        <label style="display: block; margin: 5px 0; cursor: pointer;">
            <input type="checkbox" id="careShowStoryTags" ${window.careModalState.showStoryTags ? 'checked' : ''} style="margin-right: 8px;">
            Show Story Tags
        </label>
    `;
    storyTagList.appendChild(filterDiv);

    document.getElementById('careShowStoryTags').addEventListener('change', (e) => {
        window.careModalState.showStoryTags = e.target.checked;
        renderCareStoryTagList();
    });

    if (!window.careModalState.showStoryTags) {
        const emptyMsg = document.createElement('p');
        emptyMsg.className = 'empty-message';
        emptyMsg.textContent = 'Story tags hidden (use checkbox above to show)';
        storyTagList.appendChild(emptyMsg);
        return;
    }

    characterData.storyTags.forEach((tag, index) => {
        const tagDiv = document.createElement('div');
        tagDiv.className = 'care-removable-item';
        tagDiv.innerHTML = `
            <label>
                <input type="checkbox" data-type="story-tag" data-index="${index}" data-tier="1">
                <span>○ ${escapeHtml(tag.name)} (1 point)</span>
            </label>
        `;
        storyTagList.appendChild(tagDiv);
    });
}

function updateCarePointsRemaining() {
    const power = parseInt(document.getElementById('carePowerDisplay').textContent);
    const checkboxes = document.querySelectorAll('#careModal input[type="checkbox"][data-tier]:checked');

    let pointsUsed = 0;
    checkboxes.forEach(cb => {
        pointsUsed += parseInt(cb.dataset.tier);
    });

    const remaining = power - pointsUsed;
    document.getElementById('carePointsRemaining').textContent = Math.max(0, remaining);

    // Disable checkboxes if no points remaining
    const allCheckboxes = document.querySelectorAll('#careModal input[type="checkbox"][data-tier]');
    allCheckboxes.forEach(cb => {
        if (!cb.checked && remaining <= 0) {
            cb.disabled = true;
        } else if (!cb.checked) {
            cb.disabled = false;
        }
    });
}

function closeCareModal() {
    document.getElementById('careModal').classList.add('hidden');
}

function confirmCare() {
    const power = parseInt(document.getElementById('carePowerDisplay').textContent);
    const checkboxes = document.querySelectorAll('#careModal input[type="checkbox"][data-tier]:checked');

    let pointsUsed = 0;
    checkboxes.forEach(cb => {
        pointsUsed += parseInt(cb.dataset.tier);
    });

    if (pointsUsed > power) {
        alert(`You can only remove ${power} points worth of statuses/tags!`);
        return;
    }

    if(triggered(characterData.lastRoll)&&characterData.lastRoll.move==='care')
        finishReward(characterData.lastRoll,'Care · Power + 2 · '+pointsUsed+' of '+power+' points spent on this sheet.');
    // Remove selected items
    const toRemove = {
        statuses: [],
        storyTags: []
    };

    checkboxes.forEach(cb => {
        const type = cb.dataset.type;
        const index = parseInt(cb.dataset.index);

        if (type === 'status') {
            toRemove.statuses.push(index);
        } else if (type === 'story-tag') {
            toRemove.storyTags.push(index);
        }
    });

    // Remove in reverse order to avoid index issues
    toRemove.statuses.sort((a, b) => b - a).forEach(index => {
        characterData.currentStatuses.splice(index, 1);
    });
    toRemove.storyTags.sort((a, b) => b - a).forEach(index => {
        characterData.storyTags.splice(index, 1);
    });

    // Update displays
    updateStatusTagsDisplay();
    updateStoryTagsDisplay();

    showNotification(`Care: Removed ${pointsUsed} tiers of statuses/tags`);

    // Handle side effect (7-9)
    const hasSideEffect = document.getElementById('careSideEffect').style.display !== 'none';
    if (hasSideEffect) {
        const sideEffects = ['concerned-1', 'tired-1', 'saddened-1', 'dirty-1', 'drained-1'];
        const randomEffect = sideEffects[Math.floor(Math.random() * sideEffects.length)];

        characterData.currentStatuses.push({
            name: randomEffect.replace('-1', ''),
            tier: 1,
            modifier: -1,
            positive: false,
            isOngoing: false,
            isTemporary: true,
            clicked: false,
            playerCreated: false
        });

        updateStatusTagsDisplay();
        showNotification(`Side Effect: You gain ${randomEffect} (cannot Resist)`);
    }

    settleChoice(characterData.lastRoll);
    closeCareModal();
    saveToCloud();
}

// Helper function to clear applied tags (not burned tags)
function clearAppliedTags() {
    cancelWeak();
    document.querySelector('.earned-growth')?.remove();
    // Clear clicked/applied tags
    characterData.clickedTags = [];
    characterData.usedWeakness = false;
    for (const effect of [...characterData.currentStatuses, ...characterData.storyTags]) {
        effect.clicked = false;
        if (effect.excluded) effect.excluded = false;
    }
    updateStatusTagsDisplay();
    updateStoryTagsDisplay();

    // Remove "applied" class from all tags
    document.querySelectorAll('.tag-item.applied, .weakness-input.applied').forEach(el => {
        el.classList.remove('applied');
    });

    updatePowerDisplay();
}

// Use only the strongest relevant help and hindrance (Demo Game p. 21).
// Prefer ongoing effects on a tie so a temporary one is not wasted.
function relevantStatuses() {
    const best = new Map();
    for (const status of characterData.currentStatuses) {
        if (status.excluded || ((status.isTemporary || status.playerCreated) && !status.clicked)) continue;
        const value = Number(status.modifier ?? (status.positive ? status.tier : -status.tier));
        if (!Number.isFinite(value) || !value) continue;
        const sign = Math.sign(value);
        const prior = best.get(sign);
        if (!prior || Math.abs(value) > Math.abs(prior.value) ||
            (value === prior.value && prior.status.isTemporary && !status.isTemporary)) {
            best.set(sign, { status, value });
        }
    }
    return Array.from(best.values());
}

function statusPower() {
    return relevantStatuses().reduce((sum, entry) => sum + entry.value, 0);
}

function finishAppliedEffects(burn = false) {
    const used = new Set(relevantStatuses().map(entry => entry.status));
    characterData.currentStatuses = characterData.currentStatuses.filter(status =>
        !status.isTemporary || !used.has(status));
    characterData.storyTags = characterData.storyTags.filter(tag =>
        burn || !tag.isTemporary || !tag.clicked);
    // The next action may have different fictional circumstances.
    for (const effect of [...characterData.currentStatuses, ...characterData.storyTags]) {
        effect.clicked = false;
        if (effect.excluded) effect.excluded = false;
    }
    updateStatusTagsDisplay();
    updateStoryTagsDisplay();
    updatePowerDisplay();
}


function calculateTotalPower() {
    let power = 0;
    let breakdown = [];

    // Count clicked power tags (+1 each)
    const powerTagClicks = characterData.clickedTags.filter(t => t.includes('power')).length;
    if (powerTagClicks > 0) {
        power += powerTagClicks;
        breakdown.push(`Power Tags: +${powerTagClicks}`);
    }

    // Count clicked weakness tags (-1 each)
    const weaknessClicks = characterData.clickedTags.filter(t => t.includes('weakness')).length;
    if (weaknessClicks > 0) {
        power -= weaknessClicks;
        breakdown.push(`Weakness: -${weaknessClicks}`);
    }

    const modifier = statusPower();
    if (modifier) {
        power += modifier;
        breakdown.push('Statuses ' + (modifier > 0 ? '+' : '') + modifier);
    }
    for (const tag of characterData.storyTags) {
        if (!tag.clicked) continue;
        const delta = tag.modifier < 0 ? -1 : 1;
        power += delta;
        breakdown.push(tag.name + (delta < 0 ? ' −1' : ' +1'));
    }
    if (characterData.juiceHouseRule && characterData.pendingJuice) {
        power += characterData.pendingJuice;
        breakdown.push('House rule · Juice +' + characterData.pendingJuice);
    }

    // Add active combo power if a combo is being used
    if (characterData.activeCombo && characterData.activeCombo.power) {
        const comboPower = parseInt(characterData.activeCombo.power);
        power += comboPower;
        breakdown.push(`Combo: +${comboPower}`);
    }

    // Update display
    document.getElementById('totalPower').value = power;
    updatePowerBreakdown(breakdown.join(' | ') || 'No modifiers');

    return power;
}

function updatePowerDisplay() {
    calculateTotalPower();
    refreshWeakness();
}

function updatePowerBreakdown(breakdownText) {
    const breakdown = document.getElementById('powerBreakdown');
    breakdown.textContent = breakdownText;
}

function resetDiceRoll() {
    clearReward();
    characterData.lastRollResult = null;
    // Clear applied tags (NOT burnt tags - those persist)
    clearAppliedTags();

    characterData.selectedMove = null;

    // Clear active combo
    characterData.activeCombo = null;

    // Reset a selection without losing Juice that has not affected a roll.
    refundJuiceBoost();
    updatePoseOptions();
    updateJuiceDisplay();

    // Reset UI
    document.querySelectorAll('.move-icon.selected').forEach(el => {
        el.classList.remove('selected');
        el.setAttribute('aria-pressed', 'false');
    });

    document.getElementById('selectedMoveDisplay').textContent = 'No move selected';
    document.getElementById('selectedMoveDisplay').style.background = 'rgba(138, 43, 226, 0.3)';

    document.getElementById('rollResult').textContent = '';
    document.getElementById('rollResult').className = 'roll-result';

    updatePowerDisplay();
    saveToCloud();
}

let ruling=null;
const themeCard=i=>document.querySelectorAll('.theme-card')[i];
function redrawProgress(i) {
    const card=themeCard(i), t=characterData.themes[i];
    let panel=card.querySelector('.theme-progress');
    if (!panel) {
        panel=element('section',null,'theme-progress');
        card.append(panel);
    }
    card.classList.toggle('journey-crossing',!!t.crossing);
    if(t.crossing)panel.replaceChildren();
    else renderProgress(panel,characterData,i,()=>openUpgrade(characterData,i,finishUpgrade));
    renderTrack(panel,characterData,i,commitJourney);
    if(i===0)renderJourney(characterData,commitJourney);
    let extra=card.querySelector('.extra-weak');
    if (!extra) {
        extra=element('div',null,'extra-weak');
        card.querySelector('.weakness-tag').append(extra);
    }
    extra.replaceChildren();
    for(const w of weaknesses([t]).filter(w=>w.j>0)){
        const key=weaknessKey(i,w.j);
        const btn=button('−1 · '+w.name,()=>toggleWeak(key));
        btn.dataset.key=key;
        btn.setAttribute('aria-pressed',String(characterData.clickedTags.includes(key)));
        extra.append(btn);
    }
}
function commitJourney(message,indices,trackOnly=false){
    if(trackOnly){
        updateTrackDisplay(themeCard(indices[0]),indices[0]);
    }else{
        if(indices.length){
            resetDiceRoll();
            loadCharacterToUI();
        }else{
            characterData.themes.forEach((_,i)=>redrawProgress(i));
            showIdentity();
            document.getElementById('themeColor').value=characterData.themeColor;
            applyThemeColor(characterData.themeColor);
            refreshWeakness();
        }
    }
    let saved=false;
    try{saved=storeJourney(localStorage,characterData,indices,trackOnly);}catch{}
    showNotification(message+(saved?'':' · Save character or export JSON to keep this change.'));
    saveToCloud();
}
function saveGrowth(indices,fields=[]) {
    // Keep unrelated unsaved edits off the stored copy. A new hero needs a manual first save.
    try {
        const key='queerz-player-sheets-v1',rows=JSON.parse(localStorage.getItem(key)||'[]');
        const row=rows.find(s=>s.characterId===characterData.characterId);
        if(!row?.themes)throw Error();
        for(const i of new Set(indices)){
            const theme=characterData.themes[i];
            for(const k of ['growth','upgrades','lastUpgrade','perks',...fields])row.themes[i][k]=theme[k];
        }
        row.evolution=characterData.evolution||0;row.momentsReady=characterData.momentsReady||0;
        localStorage.setItem(key,JSON.stringify(rows));
        return true;
    }catch {return false;}
}
function finishUpgrade(i,note,fields) {
    document.querySelector('.earned-growth [data-upgrade="'+i+'"]')?.remove();
    const t=characterData.themes[i],card=themeCard(i);
    setupPowerTags(card,i);updateTagUnlockStatus(i);
    card.querySelectorAll('.tag-input').forEach((input,j)=>input.value=t.powerTags[j]||'');
    card.querySelector('.weakness-input').value=t.weaknessTag;
    renderThemeLock(card, t);
    updateTrackDisplay(card,i);
    characterData.themes.forEach((_,j)=>redrawProgress(j));
    refreshComboAvailableTags?.();
    const saved=saveGrowth([i],fields);
    showNotification(note+(saved?'':' · Save or export your character.'));
    if(activeTable)broadcastToMc();
    refreshWeakness();saveToCloud();
}
function syncWeakUI() {
    characterData.themes.forEach((_,i)=>{
        const card=themeCard(i);
        card.querySelector('.weakness-input').classList.toggle('applied',characterData.clickedTags.includes(weaknessKey(i,0)));
        for(const btn of card.querySelectorAll('.extra-weak button'))btn.setAttribute('aria-pressed',String(characterData.clickedTags.includes(btn.dataset.key)));
    });
    characterData.usedWeakness=!!selected(characterData).length;
    updatePowerDisplay();
}
function setWeak(tags) {
    characterData.clickedTags=characterData.clickedTags.filter(key=>!key.includes('weakness')).concat(tags.map(w=>w.key));
    syncWeakUI();
}
function toggleWeak(key) {
    if(ruling||characterData.weaknessRequest)cancelWeak();
    const tags=selected(characterData);
    setWeak(weaknesses(characterData.themes).filter(w=>tags.some(t=>t.key===w.key)!==(key===w.key)));
}
function refreshWeakness(message='') {
    const panel=cue('weakStatus');
    if(!panel)return;
    const tags=selected(characterData);
    const waiting=!!characterData.weaknessRequest&&!ruling;
    const needs=!!activeTable&&tags.length&&!ruling;
    const roll=cue('rollBtn');
    roll.textContent=waiting?'Waiting for MC…':needs?'Ask MC about weakness':'Roll 2d6 + Power';
    roll.disabled=waiting;
    panel.replaceChildren();
    if(message)panel.append(element('p',message));
    if(tags.length){
        const text=waiting?'Sent to the MC. Dice have not rolled.':ruling?'MC approved. Roll when ready.':
            activeTable?'Ask the MC before rolling.':'Local play · Confirm with your MC before rolling.';
        panel.append(element('p',tags.map(w=>w.name).join(' · ')+' · −'+tags.length+' Power · +1 Growth per weakness on this roll. '+text));
        if(activeTable)panel.append(button('Clear weaknesses',()=>{cancelWeak();setWeak([]);}));
    }
    const move=characterData.selectedMove,source=currentDrive();
    if(source)panel.append(element('p',(source==='Permanent Overdrive'?source:'Overdrive · '+source)+' · On 12+ · '+rewards[move]));
    else if(move){
        const eligible=characterData.themes.filter(t=>perks(t).some(p=>p.move===move||
           (p.name==='Oh, She’s Nasty'&&['slay','strike-a-pose'].includes(move))));
        if(eligible.length)panel.append(element('p','To activate Overdrive, use a relevant tag from '+
           eligible.map(t=>t.name||t.themeCategory||'your improved theme').join(' or ')+'.'));
    }
    const condition=conditionalDrive();
    if(condition&&!driveSource(characterData)){
        const label=element('label'),box=element('input');box.type='checkbox';
        box.checked=conditionalChoice===condition;
        box.onchange=()=>{conditionalChoice=box.checked?condition:'';refreshWeakness();};
        label.append(box,document.createTextNode(' '+condition+' applies to this roll'));panel.append(label);
    }
    panel.hidden=!panel.childNodes.length;
}
function cancelWeak() {
    const pending=ruling||characterData.weaknessRequest;
    if(ruling){
        characterData.weaknessReceipt=ruling.id;
        if(activeTable)rememberCue('weakness',{id:ruling.id});
    }
    ruling=null;delete characterData.weaknessRequest;
    if(pending&&activeTable)saveToCloud();
    refreshWeakness();
}
function receiveWeak(q) {
    if(ruling?.id===q.id)return;
    if(readCue('weakness')?.id===q.id){
        characterData.weaknessReceipt=q.id;
        saveToCloud();
        return;
    }
    const request=characterData.weaknessRequest;
    if(q.request&&request?.id!==q.request){
        characterData.weaknessReceipt=q.id;saveToCloud();return;
    }
    const options=weaknesses(characterData.themes);
    const tags=options.filter(w=>q.tags?.some(t=>t.key===w.key&&t.name===w.name));
    if(q.state==='declined'||!sameTags(q.tags,tags)||!Object.hasOwn(moves,q.move)){
        ruling=q;cancelWeak();setWeak([]);
        const message=q.state==='declined'?'MC declined. Roll without the weakness.':'Weakness changed. Check with your MC.';
        refreshWeakness(message);showNotification(message);return;
    }
    if(characterData.selectedMove!==q.move)document.querySelector('.move-icon[data-move="'+q.move+'"]')?.click();
    ruling=q;
    setWeak(tags);
    showNotification('MC · '+tags.map(t=>t.name).join(' + ')+' for '+moves[q.move]+'. Roll when ready.');
}
function canRollWeakness() {
    const tags=selected(characterData);
    if(!activeTable||!tags.length)return true;
    if(ruling&&ruling.move===characterData.selectedMove&&sameTags(tags,ruling.tags))return true;
    if(characterData.weaknessRequest)return false;
    if(!characterData.name.trim()){showNotification('Enter a character name before requesting approval.');return false;}
    const request={id:crypto.randomUUID(),tags,move:characterData.selectedMove};
    characterData.weaknessRequest=request;
    refreshWeakness();
    broadcastToMc().then(sent=>{
        if(!sent&&characterData.weaknessRequest===request&&!ruling){
            cancelWeak();refreshWeakness('Request not delivered. Check your connection and try again.');
        }
    });
    return false;
}
function markWeaknessGrowth() {
    const tags=selected(characterData);
    if(!tags.length)return;
    const ready=[];
    for(const w of tags){
        const theme=characterData.themes[w.i];
        if(gain(theme))ready.push(w.i);
        updateTrackDisplay(themeCard(w.i),w.i);
    }
    const saved=saveGrowth(tags.map(t=>t.i));
    cancelWeak();setWeak([]);
    const summary=tags.map(w=>w.name+' · +1 Growth on '+(characterData.themes[w.i].name||'Theme '+(w.i+1))).join(' / ');
    const line=element('div',summary+(saved?'':' · Save or export to keep this progress.'),'earned-growth');
    for(const i of new Set(ready)){
        const action=button('Upgrade · '+(characterData.themes[i].name||'Theme '+(i+1)),
            ()=>openUpgrade(characterData,i,finishUpgrade),'grow-button gold');
        action.dataset.upgrade=i;
        line.append(action);
    }
    cue('rollResult').after(line);
    if(ready.length)afterRoll(()=>{
        if(!document.querySelector('dialog[open], .move-modal:not(.hidden), .juice-modal:not(.hidden)'))
            openUpgrade(characterData,ready[0],finishUpgrade);
    });
}

// ================================
// JUICE SYSTEM
// ================================

function updatePoseOptions() {
    conditionalChoice='';
    juiceEl('poseOptions').hidden = characterData.selectedMove !== 'strike-a-pose';
    juiceEl('poseOverdrive').checked = false;
    juiceEl('poseVersatile').checked = false;
}

function refundJuiceBoost() {
    characterData.juice += characterData.pendingJuice;
    characterData.pendingJuice = 0;
}

function setupJuiceTracker() {
    function refresh() {
        updateJuiceDisplay();
        updatePowerDisplay();
        saveToCloud();
    }
    juiceEl('juiceUp').onclick = () => {
        characterData.juice++;
        refresh();
    };
    juiceEl('juiceDown').onclick = () => {
        if (characterData.juice > 0) characterData.juice--;
        refresh();
    };
    juiceEl('spendJuiceBtn').onclick = () => {
        const grant = juiceEl('specialJuiceGrant');
        openJuiceSpendingModal('Spend Juice', characterData.juice, { canUpgrade: grant.checked });
        grant.checked = false;
    };
    juiceEl('juiceHouseRule').onchange = event => {
        characterData.juiceHouseRule = event.target.checked;
        if (!characterData.juiceHouseRule) refundJuiceBoost();
        refresh();
    };
    juiceEl('boostWithJuice').onclick = () => {
        if (!characterData.juiceHouseRule || characterData.juice < 1 || characterData.pendingJuice >= 3) return;
        characterData.pendingJuice++;
        characterData.juice--;
        refresh();
    };
    juiceEl('refundBoost').onclick = () => {
        refundJuiceBoost();
        refresh();
    };
    juiceEl('useComboBtn').onclick = () => alert('Scroll down to the Tag Combos section to select and activate a combo!');
    updateJuiceDisplay();
}

function updateJuiceDisplay() {
    const { juice, juiceHouseRule, pendingJuice } = characterData;
    juiceEl('juiceCount').textContent = juice;
    juiceEl('juiceDown').disabled = juice === 0;
    juiceEl('spendJuiceBtn').disabled = juice === 0;
    juiceEl('juiceHouseRule').checked = juiceHouseRule;
    juiceEl('boostWithJuice').hidden = !juiceHouseRule;
    juiceEl('boostWithJuice').disabled = juice === 0 || pendingJuice >= 3;
    juiceEl('refundBoost').hidden = !pendingJuice;
    juiceEl('refundBoost').textContent = `Undo +${pendingJuice} Power boost`;
}

// ================================
// TAG COMBOS
// ================================

// Store reference to tag population function for use in loadCharacterToUI
let refreshComboAvailableTags = null;

function setupCombos() {
    let selectedTags = [];

    // Populate available tags
    function populateAvailableTags() {
        const availableTagsContainer = document.getElementById('comboAvailableTags');
        availableTagsContainer.innerHTML = '';

        // Collect all non-empty power tags from all themes
        const allPowerTags = [];
        characterData.themes.forEach((theme, themeIndex) => {
            theme.powerTags.forEach((tag, tagIndex) => {
                if (tag.trim() && tagIndex < theme.unlockedTags && !theme.burntPowerTags[tagIndex]) {
                    allPowerTags.push({
                        name: tag,
                        themeIndex: themeIndex,
                        tagIndex: tagIndex
                    });
                }
            });
        });

        if (allPowerTags.length === 0) {
            availableTagsContainer.innerHTML = '<p style="color: var(--text-secondary); margin: 0;">No power tags available. Create some power tags in your themes first!</p>';
            return;
        }

        allPowerTags.forEach(tagInfo => {
            const tagBtn = document.createElement('button');
            tagBtn.className = 'combo-available-tag';
            tagBtn.textContent = tagInfo.name;
            tagBtn.dataset.themeIndex = tagInfo.themeIndex;
            tagBtn.dataset.tagIndex = tagInfo.tagIndex;
            tagBtn.dataset.tagName = tagInfo.name;

            tagBtn.addEventListener('click', () => {
                const tagName = tagBtn.dataset.tagName;
                const themeIdx = parseInt(tagBtn.dataset.themeIndex);
                const tagIdx = parseInt(tagBtn.dataset.tagIndex);

                // Check if already selected
                const existingIndex = selectedTags.findIndex(t =>
                    t.themeIndex === themeIdx && t.tagIndex === tagIdx
                );

                if (existingIndex !== -1) {
                    // Deselect
                    selectedTags.splice(existingIndex, 1);
                    tagBtn.classList.remove('selected');
                } else {
                    // Select (if less than 2 tags selected)
                    if (selectedTags.length < 2) {
                        selectedTags.push({
                            name: tagName,
                            themeIndex: themeIdx,
                            tagIndex: tagIdx
                        });
                        tagBtn.classList.add('selected');
                    } else {
                        alert('You can only select 2 tags for a combo!');
                    }
                }

                updateSelectedTagsDisplay();
                updateTagButtonStates();
            });

            availableTagsContainer.appendChild(tagBtn);
        });
    }

    function updateSelectedTagsDisplay() {
        const display = document.getElementById('comboSelectedTagsDisplay');
        if (selectedTags.length === 0) {
            display.textContent = 'None';
            display.style.color = 'var(--text-secondary)';
        } else {
            display.textContent = selectedTags.map(t => t.name).join(', ');
            display.style.color = 'var(--gold-tag)';
        }
    }

    function updateTagButtonStates() {
        const tagButtons = document.querySelectorAll('.combo-available-tag');
        tagButtons.forEach(btn => {
            if (selectedTags.length >= 2 && !btn.classList.contains('selected')) {
                btn.classList.add('disabled');
                btn.style.pointerEvents = 'none';
            } else {
                btn.classList.remove('disabled');
                btn.style.pointerEvents = 'auto';
            }
        });
    }

    function clearComboForm() {
        document.getElementById('comboName').value = '';
        document.getElementById('comboPower').value = '';
        document.getElementById('comboCoreMove').value = '';
        selectedTags = [];
        updateSelectedTagsDisplay();
        document.querySelectorAll('.combo-available-tag').forEach(btn => {
            btn.classList.remove('selected', 'disabled');
            btn.style.pointerEvents = 'auto';
        });
    }

    const addComboBtn = document.getElementById('addComboBtn');

    addComboBtn.addEventListener('click', () => {
        const name = document.getElementById('comboName').value.trim();
        const power = document.getElementById('comboPower').value;
        const coreMove = document.getElementById('comboCoreMove').value.trim();

        if (!name) {
            alert('Please enter a combo name!');
            return;
        }

        if (!power) {
            alert('Please select a Power value (1-4)!');
            return;
        }

        if (!coreMove) {
            alert('Please select a Core Move!');
            return;
        }

        if (selectedTags.length !== 2) {
            alert('Please select exactly 2 tags for the combo!');
            return;
        }

        const combo = {
            name: name,
            power: parseInt(power),
            coreMove: coreMove,
            tags: selectedTags.map(t => ({
                name: t.name,
                themeIndex: t.themeIndex,
                tagIndex: t.tagIndex
            })),
            id: Date.now()
        };

        characterData.tagCombos.push(combo);

        clearComboForm();
        updateCombosDisplay();
        saveToCloud();
    });

    // Expose tag population function for external use
    refreshComboAvailableTags = () => {
        clearComboForm();
        populateAvailableTags();
    };

    // Initialize
    populateAvailableTags();
    updateSelectedTagsDisplay();
    updateCombosDisplay();
}

function updateCombosDisplay() {
    const comboList = document.getElementById('comboList');
    comboList.innerHTML = '';

    if (characterData.tagCombos.length === 0) {
        comboList.innerHTML = '<p style="color: var(--text-secondary); text-align: center;">No combos created yet</p>';
        return;
    }

    characterData.tagCombos.forEach(combo => {
        const comboCard = document.createElement('div');
        comboCard.className = 'combo-card';

        // Handle both old format (tags as strings) and new format (tags as objects)
        const tagNames = combo.tags.map(tag => typeof tag === 'string' ? tag : tag.name);

        comboCard.innerHTML = `
            <div class="combo-header">
                <h4 class="combo-name">${escapeHtml(combo.name)}</h4>
                <button class="combo-remove-btn" data-combo-id="${combo.id}">×</button>
            </div>
            ${combo.power && combo.coreMove ? `
            <div class="combo-metadata">
                <span class="combo-power">Power: ${combo.power}</span>
                <span class="combo-core-move">${escapeHtml(combo.coreMove)}</span>
            </div>
            ` : ''}
            <div class="combo-tags">
                ${tagNames.map(tag => `<span class="combo-tag-pill">${escapeHtml(tag)}</span>`).join('')}
            </div>
            <button class="combo-use-btn" data-combo-id="${combo.id}">
                Use Combo
            </button>
        `;

        comboList.appendChild(comboCard);
    });

    // Add event listeners
    document.querySelectorAll('.combo-remove-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = parseInt(btn.dataset.comboId);
            characterData.tagCombos = characterData.tagCombos.filter(c => c.id !== id);
            updateCombosDisplay();
            saveToCloud();
        });
    });

    document.querySelectorAll('.combo-use-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const combo = characterData.tagCombos.find(c => c.id === parseInt(btn.dataset.comboId));

            // Check if tags can be burned (new format combos only)
            if (combo.tags && combo.tags.length > 0 && typeof combo.tags[0] === 'object') {
                // Verify both tags are not already burnt
                const tag1 = combo.tags[0];
                const tag2 = combo.tags[1];

                const tag1Burnt = characterData.themes[tag1.themeIndex].burntPowerTags[tag1.tagIndex];
                const tag2Burnt = characterData.themes[tag2.themeIndex].burntPowerTags[tag2.tagIndex];

                if (tag1Burnt || tag2Burnt) {
                    alert(`Cannot use combo! One or both of the required tags are already burnt.\n\nRequired tags: ${tag1.name}, ${tag2.name}\n\nYou must recover burnt tags before using this combo again.`);
                    return;
                }

                // Burn both tags
                characterData.themes[tag1.themeIndex].burntPowerTags[tag1.tagIndex] = true;
                characterData.themes[tag2.themeIndex].burntPowerTags[tag2.tagIndex] = true;

                // Add to burnt tags list
                characterData.burntTags.push({
                    type: 'power',
                    themeIndex: tag1.themeIndex,
                    tagIndex: tag1.tagIndex,
                    name: tag1.name
                });
                characterData.burntTags.push({
                    type: 'power',
                    themeIndex: tag2.themeIndex,
                    tagIndex: tag2.tagIndex,
                    name: tag2.name
                });

                // Update theme displays
                updateAllThemes();
                updateBurntTagsDisplay();

                // Set the active combo (this will add its power to dice rolls until reset)
                characterData.activeCombo = {
                    name: combo.name,
                    power: combo.power,
                    coreMove: combo.coreMove
                };

                // If a core move is specified, auto-select it
                if (combo.coreMove) {
                    characterData.selectedMove = getMoveIdFromName(combo.coreMove);
                    updatePoseOptions();
                    // Update UI to show selected move
                    document.querySelectorAll('.move-icon').forEach(icon => {
                        icon.classList.remove('selected');
                        icon.setAttribute('aria-pressed', String(icon.dataset.move === characterData.selectedMove));
                        if (icon.dataset.move === characterData.selectedMove) {
                            icon.classList.add('selected');
                        }
                    });
                    document.getElementById('selectedMoveDisplay').textContent = combo.coreMove;
                    document.getElementById('selectedMoveDisplay').style.background = 'rgba(74, 124, 126, 0.6)';
                }

                // Update power display to include combo power
                updatePowerDisplay();

                alert(`✨ Combo Activated: ${combo.name}!\n\nCore Move: ${combo.coreMove}\nPower: ${combo.power}\n\nTags Used (BURNT): ${tag1.name}, ${tag2.name}\n\n⚠️ Both tags have been burnt and must be recovered before you can use this combo again!\n\n💡 The combo power (+${combo.power}) will be added to your next dice roll. Click "Reset Dice & Clear Applied Tags" after rolling to clear the combo.`);
            } else {
                // Old format combo
                const tagNames = combo.tags.map(tag => typeof tag === 'string' ? tag : tag.name);
                alert(`✨ Combo Activated: ${combo.name}!\n\nYou used ${tagNames.join(', ')}\n\n(Note: This is an old-format combo. Recreate it to enable tag burning.)`);
            }

            saveToCloud();
        });
    });
}

// ================================
// STATUS & STORY TAGS (From MC)
// ================================

/**
 * Parse tag string from MC
 * NEW FORMAT:
 * - STATUS TAGS: "example-status-tag-1" through "example-status-tag-6" (numerical suffix 1-6, always Ongoing)
 * - STORY TAGS: "example-story-tag" (no suffix, always Ongoing, no modifier)
 * Examples: "weakened-2" (status), "guilty-4" (status), "investigating-the-crime" (story)
 */
function parseTagFromMC(tagString) {
    console.log('🔍 Parsing tag string:', tagString);

    // NEW FORMAT (Current):
    // STATUS TAGS: "example-status-tag-1" through "example-status-tag-6" (always Ongoing, numerical suffix 1-6)
    // STORY TAGS: "example-story-tag" (always Ongoing, no modifier)

    // Check if tag ends with a numerical suffix (1-6) - indicates STATUS TAG
    const statusMatch = tagString.match(/^(.+)-([1-6])$/);

    if (statusMatch) {
        // STATUS TAG with tier 1-6
        const [, name, tier] = statusMatch;
        const parsed = {
            name: name.trim(),
            modifier: -parseInt(tier), // Tier 1-6 becomes NEGATIVE modifier (status = penalty)
            isTemporary: false,        // STATUS tags are always Ongoing
            isOngoing: true,           // STATUS tags are always Ongoing
            rawString: tagString
        };
        console.log('✅ Parsed STATUS tag:', parsed);
        return parsed;
    }

    // If no numerical suffix, it's a STORY TAG (always Ongoing, no modifier)
    const parsed = {
        name: tagString.trim(),
        modifier: 0,           // STORY tags have no modifier
        isTemporary: false,    // STORY tags are always Ongoing
        isOngoing: true,       // STORY tags are always Ongoing
        rawString: tagString
    };
    console.log('✅ Parsed STORY tag:', parsed);
    return parsed;
}

/**
 * Handle tag updates from MC
 */
function handleMCTagUpdate(event) {
    const { statusTags, storyTags } = event.detail;
    // MC entries are an authoritative snapshot. Keep local items, including
    // their selected state, even when Firebase omits empty arrays.
    function merge(existing, incoming, status) {
        const local = existing.filter(item => !item.mcCreated);
        for (const tag of Array.isArray(incoming) ? incoming : []) {
            if (!tag || tag.playerCreated) continue;
            const parsed = typeof tag === 'string'
                ? (status ? parseTagFromMC(tag) : { name: tag, modifier: 0, isOngoing: true })
                : tag;
            if (!parsed.name) continue;
            const previous = existing.find(item => item.mcCreated && item.name === parsed.name &&
                (!status || item.modifier === parsed.modifier));
            const effect = { ...parsed, mcCreated: true, clicked: previous?.clicked ?? false };
            if (status) effect.excluded = previous?.excluded ?? false;
            else if (previous?.clicked) effect.modifier = previous.modifier;
            local.push(effect);
        }
        return local;
    }
    const statuses = merge(characterData.currentStatuses, statusTags, true);
    const stories = merge(characterData.storyTags, storyTags, false);
    const before = JSON.stringify([characterData.currentStatuses, characterData.storyTags]);
    if (JSON.stringify([statuses, stories]) === before) return;
    characterData.currentStatuses = statuses;
    characterData.storyTags = stories;
    updateStatusTagsDisplay();
    updateStoryTagsDisplay();
    updatePowerDisplay();
    if (!event.detail.reset) saveToCloud();
}

function categorizeStatus(statusName) {
    // Normalize the name: lowercase and remove tier numbers (e.g., "Guilty-2" → "guilty")
    const baseName = statusName.toLowerCase().split('-')[0].trim();

    // Positive statuses (helpful buffs)
    const positiveStatuses = [
        'supported', 'confident', 'inspired', 'protected', 'empowered',
        'loved', 'validated', 'energized', 'clear-headed', 'focused',
        'determined', 'hopeful', 'clearheaded'
    ];

    // Negative statuses (harmful debuffs)
    const negativeStatuses = [
        'guilty', 'shaken', 'trapped', 'judged', 'obligated',
        'unworthy', 'bound', 'exhausted', 'confused', 'afraid',
        'isolated', 'broken', 'concerned', 'tired', 'saddened',
        'dirty', 'drained', 'muddy', 'infatuated'
    ];

    if (positiveStatuses.includes(baseName)) {
        return 'positive';
    } else if (negativeStatuses.includes(baseName)) {
        return 'negative';
    } else {
        // Everything else is a story tag
        return 'story';
    }
}

function updateStatusTagsDisplay() {
    const statusList = document.getElementById('statusList');
    if (!statusList) {
        console.error('❌ statusList element not found!');
        return;
    }

    console.log('🔄 Updating status tags display. Count:', characterData.currentStatuses.length);
    statusList.innerHTML = '';

    if (characterData.currentStatuses.length === 0) {
        statusList.innerHTML = '<p style="color: var(--text-secondary); text-align: center;">No status tags yet</p>';
        return;
    }

    // Categorize statuses into three groups
    const positiveStatuses = [];
    const negativeStatuses = [];
    const storyTags = [];

    characterData.currentStatuses.forEach(status => {
        const category = status.modifier > 0 ? 'positive'
            : status.modifier < 0 ? 'negative' : categorizeStatus(status.name);
        if (category === 'positive') {
            positiveStatuses.push(status);
        } else if (category === 'negative') {
            negativeStatuses.push(status);
        } else {
            storyTags.push(status);
        }
    });

    // Render each category with headers
    if (positiveStatuses.length > 0) {
        const header = document.createElement('div');
        header.className = 'status-category-header positive-header';
        header.textContent = '💚 HELPING YOU';
        statusList.appendChild(header);

        const group = document.createElement('div');
        group.className = 'status-category-group';
        positiveStatuses.forEach(status => {
            group.appendChild(createStatusPill(status, 'positive'));
        });
        statusList.appendChild(group);
    }

    if (negativeStatuses.length > 0) {
        const header = document.createElement('div');
        header.className = 'status-category-header negative-header';
        header.textContent = '⚠️ HINDERING YOU';
        statusList.appendChild(header);

        const group = document.createElement('div');
        group.className = 'status-category-group';
        negativeStatuses.forEach(status => {
            group.appendChild(createStatusPill(status, 'negative'));
        });
        statusList.appendChild(group);
    }

    if (storyTags.length > 0) {
        const header = document.createElement('div');
        header.className = 'status-category-header story-header';
        header.textContent = '📋 STORY TAGS';
        statusList.appendChild(header);

        const group = document.createElement('div');
        group.className = 'status-category-group';
        storyTags.forEach(status => {
            group.appendChild(createStatusPill(status, 'story'));
        });
        statusList.appendChild(group);
    }

    console.log('✅ Status tags display updated (grouped by type)');
}

/**
 * Creates a status pill element with appropriate styling
 * @param {Object} status - The status object
 * @param {string} category - 'positive', 'negative', or 'story'
 * @returns {HTMLElement} - The pill element
 */
function createStatusPill(status, category) {
    const pill = document.createElement('button');

    // Base classes
    let pillClasses = ['tag-pill', `status-${category}`];

    // Add source class (MC vs player-created)
    if (status.playerCreated) {
        pillClasses.push('player-created');
    } else {
        pillClasses.push('mc-created');
    }

    if (status.isTemporary) pillClasses.push('temporary-tag');
    if (status.isOngoing) pillClasses.push('ongoing-tag');
    const passive = !status.isTemporary && !status.playerCreated;
    const selected = () => passive ? !status.excluded : !!status.clicked;
    pill.type = 'button';
    pill.setAttribute('aria-pressed', String(selected()));
    pill.title = 'Select if this status affects your action';
    pill.onclick = () => {
        if (passive) status.excluded = !status.excluded;
        else status.clicked = !status.clicked;
        pill.setAttribute('aria-pressed', String(selected()));
        updatePowerDisplay();
    };
    pill.className = pillClasses.join(' ');

    const modifierStr = status.modifier
        ? `(${status.modifier > 0 ? '+' : ''}${status.modifier})`
        : (status.tier ? `(${status.positive ? '+' : '-'}${status.tier})` : '');

    pill.textContent = `${status.name} ${modifierStr}${effectDescription(status)}`;
    return pill;
}

function effectDescription(item) {
    const duration = item.isPermanent ? 'Permanent' : item.isTemporary ? 'Temporary' :
        item.isOngoing || item.ongoing ? 'Ongoing' : '';
    const scale = item.scale === 'any' ? 'Any size' : item.scale ? 'Scale +' + item.scale : '';
    const flashy = item.flashy === 'city' ? 'City spotlight' : item.flashy ? 'Flashy' : '';
    return [duration, scale, flashy].filter(Boolean).map(label => ' · ' + label).join('');
}

function updateStoryTagsDisplay() {
    const storyList = document.getElementById('storyTagList');
    storyList.replaceChildren();
    if (!characterData.storyTags.length) {
        storyList.innerHTML = '<p class="empty-message">No story tags yet</p>';
        return;
    }
    for (const tag of characterData.storyTags) {
        const pill = document.createElement('span');
        pill.className = 'tag-pill story-choice ' + (tag.playerCreated ? 'player-created' : 'mc-created') +
            (tag.isTemporary ? ' temporary-tag' : ' ongoing-tag');
        const title = document.createElement('span');
        title.textContent = tag.name + effectDescription(tag);
        pill.appendChild(title);
        for (const delta of [1, -1]) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = delta === 1 ? '+1' : '−1';
            button.setAttribute('aria-label', tag.name + (delta === 1 ? ' helps' : ' hinders'));
            button.setAttribute('aria-pressed', String(!!tag.clicked && tag.modifier === delta));
            button.onclick = () => {
                tag.clicked = !(tag.clicked && tag.modifier === delta);
                tag.modifier = tag.clicked ? delta : 0;
                for (const other of pill.querySelectorAll('button')) {
                    other.setAttribute('aria-pressed', String(tag.clicked && other === button));
                }
                updatePowerDisplay();
            };
            pill.appendChild(button);
        }
        storyList.appendChild(pill);
    }
}


// ================================
// PORTRAIT TOGGLE
// ================================

const placeholderPortrait = document.getElementById('characterPortrait').src;

function renderForm() {
    const active = characterData.currentPortraitMode === 'qfactor';
    const toggle = cue('portraitToggle');
    toggle.textContent = active ? 'Return to civilian form' : '✦ Q-Factor, Activate!';
    toggle.setAttribute('aria-pressed',String(active));
    cue('characterPortrait').src = (active && characterData.qfactorPortrait) || characterData.civilianPortrait || placeholderPortrait;
    cue('characterPortrait').classList.toggle('transformed',active);
    cue('formStatus').textContent = active ? 'Q-Factor active · '+(characterData.qItem || 'Hero form') : 'Civilian form';
}
function setupPortraitToggle() {
    renderForm();
    cue('portraitToggle').onclick = () => {
        const activate = characterData.currentPortraitMode !== 'qfactor';
        if (activate && !characterData.name.trim()) return showNotification('Give your hero a name first.');
        if (activate && (ruling || characterData.weaknessRequest) && characterData.selectedMove !== 'strike-a-pose')
            return showNotification('Finish the current weakness ruling before activating.');
        characterData.currentPortraitMode = activate ? 'qfactor' : 'civilian';
        renderForm();
        if (activate) {
            document.querySelector('[data-move="strike-a-pose"].move-icon').click();
            cue('formStatus').textContent += ' · Select relevant tags and roll Strike a Pose for Juice.';
            showNotification((characterData.qPhrase || 'Q-Factor, activate!')+' · Strike a Pose selected. Choose your tags and roll.');
        } else showNotification('Civilian form restored. Your effects keep their normal duration.');
        changeForm(activeTable,characterData,activate);
        if (activeTable) broadcastToMc();
        saveToCloud();
    };
}

// ================================
// COLOR CUSTOMIZATION
// ================================

function setupColorPicker() {
    const colorInput = document.getElementById('themeColor');

    colorInput.addEventListener('input', () => {
        characterData.themeColor = colorInput.value;
        applyThemeColor(colorInput.value);
        document.getElementById('themeHex').value = colorInput.value.toUpperCase();
        saveToCloud();
    });

    // Apply initial color
    applyThemeColor(characterData.themeColor);
}

function applyThemeColor(hexColor) {
    // Apply to main theme color
    document.documentElement.style.setProperty('--character-theme-color', hexColor);

    // Apply to various UI elements throughout the app
    document.documentElement.style.setProperty('--teal-primary', hexColor);

    // Create a slightly darker version for hover states
    const rgb = hexToRgb(hexColor);
    if (rgb) {
        const darkerColor = `rgb(${Math.max(0, rgb.r - 30)}, ${Math.max(0, rgb.g - 30)}, ${Math.max(0, rgb.b - 30)})`;
        document.documentElement.style.setProperty('--teal-dark', darkerColor);
    }
}

function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    } : null;
}

// ================================
// CHARACTER INFO
// ================================

const detailFields = {
    houseName: 'houseAffiliation', houseAttack: 'houseBasicAttack', sheetNotes: 'notes',
    civilianUrl: 'civilianPortrait', qfactorUrl: 'qfactorPortrait', qItem:'qItem', qPhrase:'qPhrase'
};

function renderSignature() {
    const select = document.getElementById('signatureChoice');
    const themes = characterData.themes;
    if (themes[characterData.signatureThemeIndex]?.type !== 'rainbow'||themes[characterData.signatureThemeIndex]?.crossing) {
        characterData.signatureThemeIndex = themes.findIndex(theme => !theme.crossing&&theme.type === 'rainbow');
    }
    select.innerHTML = '';
    const cards = document.querySelectorAll('.theme-card');
    themes.forEach((theme, index) => {
        const signature = index === characterData.signatureThemeIndex;
        cards[index].classList.toggle('signature-theme', signature);
        cards[index].querySelector('.theme-category').placeholder = signature
            ? 'Signature · Theme category' : 'Theme category (optional)';
        if (theme.crossing||theme.type !== 'rainbow') return;
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = (index + 1) + ' · ' + (theme.name || 'Rainbow');
        select.appendChild(option);
    });
    select.value = String(characterData.signatureThemeIndex);
    select.disabled = characterData.signatureThemeIndex < 0 || characterData.characterLocked;
}

function showIdentity() {
    document.getElementById('houseNameDisplay').textContent = characterData.houseAffiliation || 'Unaffiliated';
    document.getElementById('themeHex').value = characterData.themeColor.toUpperCase();
    for (const [id, key] of Object.entries(detailFields)) {
        const value = characterData[key];
        document.getElementById(id).value = typeof value === 'string' ? value : '';
    }
    renderSignature();
}

function escapeHtml(value) {
    return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function setupCharacterInfo() {
    for (const [id, key] of Object.entries(detailFields)) {
        const input = document.getElementById(id);
        input.addEventListener('input', () => {
            characterData[key] = input.value;
            if (key==='qItem') renderForm();
            if (key === 'houseAffiliation') {
                document.getElementById('houseNameDisplay').textContent = input.value || 'Unaffiliated';
            }
            saveToCloud();
        });
        if (key.endsWith('Portrait')) input.addEventListener('change', () => {
            if (key === characterData.currentPortraitMode + 'Portrait') {
                document.getElementById('characterPortrait').src = input.value || placeholderPortrait;
            }
        });
    }
    document.getElementById('signatureChoice').addEventListener('change', event => {
        characterData.signatureThemeIndex = Number(event.target.value);
        renderSignature();
        saveToCloud();
    });
    document.getElementById('themeHex').addEventListener('change', event => {
        const hex = event.target.value.trim().replace(/^#/, '');
        if (/^[a-f0-9]{6}$/i.test(hex)) {
            characterData.themeColor = '#' + hex.toUpperCase();
            document.getElementById('themeColor').value = characterData.themeColor;
            applyThemeColor(characterData.themeColor);
            saveToCloud();
        } else {
            showNotification('Use six hex digits, for example #4A7C7E.');
        }
        event.target.value = characterData.themeColor;
    });
    document.getElementById('useHouseAttack').addEventListener('click', () => {
        const index = characterData.signatureThemeIndex;
        const theme = characterData.themes[index];
        const attack = characterData.houseBasicAttack.trim();
        if (!attack || !theme) return showNotification('Enter an attack and choose a Rainbow theme.');
        if (theme.locked) return showNotification('The Signature theme is locked.');
        const existing = theme.powerTags.indexOf(attack);
        let slot = existing >= 0 ? existing : theme.powerTags.findIndex((tag, i) => i >= 3 && !tag);
        if (slot < 0) slot = theme.powerTags.length;
        while (theme.unlockedTags <= slot) addPowerSlot(index);
        const input = document.querySelectorAll('.theme-card')[index].querySelectorAll('.tag-input')[slot];
        theme.powerTags[slot] = attack;
        input.value = attack;
        refreshComboAvailableTags?.();
        saveToCloud();
        showNotification('House attack ready in Signature slot ' + (slot + 1));
    });
    showIdentity();
    const nameInput = document.getElementById('characterName');
    const pronounsInput = document.getElementById('characterPronouns');

    nameInput.addEventListener('input', () => {
        characterData.name = nameInput.value;
        // Store character name in localStorage for MC broadcast matching
        localStorage.setItem('currentCharacterName', nameInput.value);
        if (!nameInput.value.trim()) activeTable?.sharePresence(null);
        applyMcState();
        saveToCloud();
    });

    pronounsInput.addEventListener('input', () => {
        characterData.pronouns = pronounsInput.value;
        saveToCloud();
    });
}

// ================================
// JSON EXPORT/IMPORT
// ================================

// Normalize both the original rainbowThemes/realnessThemes files and
// the current four-theme format before changing the active sheet.
function readCharacter(source) {
    const raw = JSON.parse(source, (key, value) => {
        if (['__proto__','prototype','constructor'].includes(key)) throw new Error('Invalid character field.');
        if (typeof value === 'string') return value.replaceAll('<','‹').replaceAll('>','›');
        return value;
    });
    const defaults = JSON.parse(emptySheet);
    if (raw?.campaign && Array.isArray(raw.players)) {
        throw new Error('This is an MC campaign save. Choose a character file from Export JSON on the Player sheet.');
    }
    if (!raw || typeof raw.name !== 'string') throw new Error('Expected a character name.');
    let themes = raw.themes;
    if (!themes && Array.isArray(raw.rainbowThemes) && Array.isArray(raw.realnessThemes)) {
        themes = [
            ...raw.rainbowThemes.map(t => ({ ...t, themeCategory: t.type, type: 'rainbow' })),
            ...raw.realnessThemes.map(t => ({ ...t, themeCategory: t.type, type: 'anchor' }))
        ];
    }
    if (!Array.isArray(themes) || themes.length !== 4) throw new Error('Expected four themes.');
    const sheet = { ...defaults, ...raw };
    if (Object.prototype.hasOwnProperty.call(raw, '__proto__')) throw new Error('Invalid character fields.');
    if (typeof raw.characterId !== 'string' || !raw.characterId.trim()) sheet.characterId = newCharacterId();
    delete sheet.rainbowThemes;
    delete sheet.realnessThemes;
    sheet.qItem = typeof raw.qItem === 'string' ? raw.qItem.slice(0,80) : '';
    sheet.qPhrase = typeof raw.qPhrase === 'string' ? raw.qPhrase.slice(0,140) : '';
    sheet.currentPortraitMode = raw.currentPortraitMode === 'qfactor' ? 'qfactor' : 'civilian';
    sheet.civilianPortrait = raw.civilianPortrait || raw.streetwearPortrait || '';
    if (!/^#[0-9a-f]{6}$/i.test(sheet.themeColor)) sheet.themeColor = defaults.themeColor;
    for (const field of ['juice', 'clues', 'pendingJuice']) {
        if (!Number.isFinite(sheet[field]) || sheet[field] < 0) sheet[field] = 0;
    }
    sheet.clues = Math.floor(sheet.clues);
    if (!Array.isArray(sheet.clueJournal)) sheet.clueJournal = [];
    sheet.clueJournal = sheet.clueJournal.filter(q => typeof q?.question === 'string')
        .map(q => ({
            question:q.question, answer:typeof q.answer === 'string' ? q.answer : '',
            ...(typeof q.id==='string' && /^[a-f0-9-]{36}$/i.test(q.id) ? {id:q.id} : {}),
            ...(typeof q.mcAnswer==='string' ? {mcAnswer:q.mcAnswer,shared:!!q.shared} : {}),
            ...(typeof q.discovery==='string' ? {discovery:q.discovery} : {})
        }));
    if (Array.isArray(raw.currentClueQuestions)) {
        for (const question of raw.currentClueQuestions) {
            if (typeof question === 'string') sheet.clueJournal.push({ question, answer: '' });
        }
    }
    delete sheet.currentClueQuestions;
    // Older exports may contain a queued house-rule spend but no preference.
    sheet.juiceHouseRule = sheet.juiceHouseRule === true;
    sheet.juice = Math.floor(sheet.juice) + Math.floor(sheet.pendingJuice);
    sheet.pendingJuice = 0;
    delete sheet.createdItemsThisRoll;
    sheet.evolution=raw.evolution;
    delete sheet.weaknessRequest;delete sheet.weaknessReceipt;
    sheet.themes = themes.map((t, index) => {
        if (!t || Object.prototype.hasOwnProperty.call(t, '__proto__') || !Array.isArray(t.powerTags) || t.powerTags.some(tag => typeof tag !== 'string')) {
            throw new Error('Check power tags in theme ' + (index + 1));
        }
        const family = String(t.type || '').toLowerCase();
        const type = family === 'realness' ? 'anchor' : family;
        if (!['rainbow', 'anchor'].includes(type)) throw new Error('Invalid theme type.');
        const theme = { ...createEmptyTheme(type), ...t, type };
        theme.quote = t.quote ?? t.runway ?? t.anchor ?? t.identity ?? '';
        theme.release = t.release ?? t.crack ?? 0;
        theme.weaknessTag=typeof t.weaknessTag==='string'?t.weaknessTag:'';
        theme.moreWeaknesses=Array.isArray(t.moreWeaknesses)?t.moreWeaknesses.filter(n=>typeof n==='string'&&n.trim()):[];
        theme.perks=perks(t).filter(p=>typeof p?.name==='string'&&typeof p.effect==='string');
        theme.upgrades=Number.isSafeInteger(t.upgrades)&&t.upgrades>=0?t.upgrades:0;
        theme.growth=Number.isInteger(t.growth)&&t.growth>=0&&t.growth<=3?t.growth:0;
        gain(theme,0);
        theme.powerTags = [...t.powerTags];
        if (!Number.isInteger(t.unlockedTags)) {
            theme.unlockedTags = Math.max(3, t.powerTags.reduce((count, tag, i) => tag ? i + 1 : count, 0));
        }
        while (theme.powerTags.length < 6) theme.powerTags.push('');
        theme.unlockedTags = Math.max(0, Math.min(theme.unlockedTags, theme.powerTags.length));
        theme.burntPowerTags = theme.powerTags.map((_, i) => !!t.burntPowerTags?.[i]);
        theme.locked = t.locked ?? !!raw.characterLocked;
        return theme;
    });
    normalize(sheet);
    for (const field of ['currentStatuses', 'storyTags', 'burntTags', 'tagCombos']) {
        if (!Array.isArray(sheet[field]) || sheet[field].some(t => !t)) {
            throw new Error('Invalid ' + field);
        }
    }
    sheet.currentStatuses = sheet.currentStatuses.filter(item => !item.mcCreated).map(item =>
        typeof item === 'string' ? parseTagFromMC(item) : item);
    sheet.storyTags = sheet.storyTags.filter(item => !item.mcCreated).map(item =>
        typeof item === 'string' ? { name: item, isOngoing: true } : item);
    if ([...sheet.currentStatuses, ...sheet.storyTags].some(tag => typeof tag.name !== 'string')) {
        throw new Error('Invalid status or story tag.');
    }
    sheet.tagCombos.forEach((combo, index) => {
        if (!Array.isArray(combo.tags) || combo.tags.some(tag => !tag)) throw new Error('Invalid combo.');
        if (typeof combo.tags[0] === 'object' && (combo.tags.length !== 2 ||
            combo.tags.some(tag => !sheet.themes[tag.themeIndex]?.powerTags?.[tag.tagIndex]))) {
            throw new Error('Check the two tags in combo ' + (index + 1));
        }
        if (!Number.isSafeInteger(combo.id)) combo.id = index + 1;
    });
    if (sheet.burntTags.some(tag => !sheet.themes[tag.themeIndex])) throw new Error('Invalid burnt tag.');
    // Loading an export must never publish the old roll as a new action.
    for (const effect of [...sheet.storyTags, ...sheet.currentStatuses]) effect.clicked = false;
    sheet.lastRoll = null;
    sheet.lastRollResult = null;
    sheet.selectedMove = null;
    sheet.clickedTags = [];
    sheet.usedWeakness = false;
    sheet.activeCombo = null;
    sheet.downtimeUnlocked = false;
    sheet.restLog=Array.isArray(sheet.restLog)?sheet.restLog.filter(e=>typeof e?.key==='string').slice(-64):[];
    return sheet;
}

function replaceSheet(sheet) {
    clearReward();
    ruling=null;
    document.querySelector('.earned-growth')?.remove();
    document.querySelector('dialog.grow-dialog[open]:not(#pasteDialog)')?.close();
    cue('burnStatus').textContent = '';
    dismissJuiceDraft();
    closeGetAClueModal();
    cue('clueQuestionsList').replaceChildren();
    renderCues({});
    // Theme editor handlers are bound to these four objects. Keep their
    // identities across loads so the next edit actually reaches the export.
    const bound = characterData.themes;
    bound.forEach((theme, i) => {
        Object.keys(theme).forEach(key => delete theme[key]);
        Object.assign(theme, sheet.themes[i]);
    });
    Object.keys(characterData).forEach(key => delete characterData[key]);
    Object.assign(characterData, sheet, { themes: bound });
    loadCharacterToUI();
    rememberActive();
    applyMcState();
    downtime?.restore();
}

function openSheet(text) {
    const imported = readCharacter(text);
    document.getElementById('importStatus').hidden = true;
    const previous = JSON.parse(JSON.stringify(characterData));
    try {
        replaceSheet(imported);
        if (previous.characterId !== imported.characterId || !characterData.name.trim()) {
            activeTable?.sharePresence(null);
        }
        historyForSeat.reset(activeTable,characterData);
    } catch (error) {
        replaceSheet(previous);
        throw error;
    }
    clearTimeout(saveTimeout);
    if (activeTable && characterData.name.trim()) broadcastToMc();
}

function setupDeviceSheets() {
    const key = 'queerz-player-sheets-v1';
    const select = document.getElementById('deviceSheets');
    const open = document.getElementById('openDevice');
    const read = () => JSON.parse(localStorage.getItem(key) || '[]');
    function refresh() {
        const sheets = read();
        select.innerHTML = '';
        for (const sheet of sheets) {
            const option = document.createElement('option');
            option.value = sheet.characterId;
            option.textContent = sheet.name + ' · ' + sheet.characterId.slice(-4);
            select.appendChild(option);
        }
        open.disabled = !sheets.length;
    }
    function saveDevice() {
        if (!characterData.name.trim()) {
            showNotification('Add a character name first.');
            return false;
        }
        try {
            const others = read().filter(sheet => sheet.characterId !== characterData.characterId);
            localStorage.setItem(key, JSON.stringify([characterData, ...others]));
            refresh();
            rememberActive();
            showNotification('Saved in this browser.');
            return true;
        } catch (error) {
            alert('Could not save in this browser. Export JSON to keep your changes.');
            return false;
        }
    }
    document.getElementById('saveDevice').addEventListener('click', saveDevice);
    document.getElementById('saveLeave').addEventListener('click', () => {
        if (!activeTable) return;
        if (!confirm('Save this sheet in this browser and leave? Finish pending choices first. A save does not include open prompts or undo history.')) return;
        if (saveDevice()) document.getElementById('leaveTable').click();
    });
    open.addEventListener('click', () => {
        if (!confirm('Open this character? Save or export any changes you want to keep first.')) return;
        try {
            const selected = read().find(sheet => sheet.characterId === select.value);
            openSheet(JSON.stringify(selected));
            showNotification('Character opened.');
        } catch (error) {
            alert('Could not open this character. ' + error.message);
        }
    });
    try { refresh(); } catch (error) { open.disabled = true; }
}

function setupFileHandling() {
    setupDeviceSheets();
    document.getElementById('newCharacterBtn').addEventListener('click', () => {
        if (!confirm('Start a blank character? Export any changes you want to keep first.')) return;
        document.getElementById('importStatus').hidden = true;
        replaceSheet(readCharacter(emptySheet));
        activeTable?.sharePresence(null);
        clearTimeout(saveTimeout);
        document.getElementById('characterName').focus();
    });
    const uploadInput = document.getElementById('characterUpload');
    const exportBtn = document.getElementById('exportBtn');

    const pick = document.getElementById('pickCharacter');
    const paste = document.getElementById('pasteCharacter');
    const dialog = document.getElementById('pasteDialog');
    const input = document.getElementById('pasteText');
    const pasteError = document.getElementById('pasteError');
    const status = document.getElementById('importStatus');
    function announce(message) {
        status.textContent = message;
        status.hidden = !message;
    }
    function loadText(text) {
        if (!text.trim()) throw new Error('The character file is empty.');
        try {
            openSheet(text.trim());
        } catch (error) {
            if (error instanceof SyntaxError) throw new Error('Invalid JSON. Use the complete file from Export JSON.');
            throw error;
        }
        announce('Loaded ' + (characterData.name.trim() || 'a blank character') + '. Choose Save character to keep a copy in this browser.');
    }
    pick.addEventListener('click', () => uploadInput.click());
    uploadInput.addEventListener('change', async () => {
        const file = uploadInput.files[0];
        if (!file) return;
        // Clear immediately so the same file can be retried after any failure.
        uploadInput.value = '';
        const table = activeTable;
        const hero = characterData.characterId;
        pick.disabled = paste.disabled = true;
        announce('Reading ' + file.name + '…');
        try {
            const text = await file.text().catch(() => {
                throw new Error('Could not read this file. Save it to this device and try again, or use Paste JSON.');
            });
            if (table !== activeTable || hero !== characterData.characterId) {
                throw new Error('The table or character changed. Choose the file again.');
            }
            loadText(text);
            alert('✅ Character loaded successfully!');
        } catch (error) {
            announce('Could not load ' + file.name + '. ' + error.message);
            alert(status.textContent);
        } finally {
            pick.disabled = paste.disabled = false;
        }
    });
    paste.addEventListener('click', () => {
        pasteError.hidden = true;
        dialog.showModal();
    });
    dialog.querySelector('form').addEventListener('submit', event => {
        event.preventDefault();
        try {
            loadText(input.value);
            dialog.close();
        } catch (error) {
            pasteError.textContent = error.message;
            pasteError.hidden = false;
        }
    });
    dialog.addEventListener('close', () => { input.value = ''; });
    document.getElementById('cancelPaste').addEventListener('click', () => dialog.close());
    pick.disabled = paste.disabled = false;
    announce('');
    if (location.hash === '#paste-json') paste.click();

    exportBtn.addEventListener('click', () => {
        const portable={...characterData};
        delete portable.weaknessReceipt;delete portable.weaknessRequest;
        const dataStr = JSON.stringify(portable, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `${characterData.name || 'character'}-queerz.json`;
        a.click();

        URL.revokeObjectURL(url);
        alert('✅ Character exported successfully!');
    });
}

function loadCharacterToUI() {
    showIdentity();
    // Character info
    document.getElementById('characterName').value = characterData.name;
    document.getElementById('characterPronouns').value = characterData.pronouns;
    document.getElementById('themeColor').value = characterData.themeColor;
    applyThemeColor(characterData.themeColor);

    // Store character name in localStorage for MC broadcast matching
    if (characterData.name) {
        localStorage.setItem('currentCharacterName', characterData.name);
    }

    renderForm();

    // Juice
    updatePoseOptions();
    juiceEl('specialJuiceGrant').checked = false;
    updateJuiceDisplay();

    // Clues (NEW)
    if (characterData.clues !== undefined) {
        updateCluesDisplay();
    }

    // Themes
    document.querySelectorAll('.theme-card').forEach((card, index) => {
        const theme = characterData.themes[index];

        card.querySelector('.theme-type-selector').value = theme.type;
        card.querySelector('.theme-name-input').value = theme.name;
        card.querySelector('.theme-category').value = theme.themeCategory || '';
        card.querySelector('.runway-quote-input').value = theme.quote;

        // Power tags
        setupPowerTags(card, index);
        const tagInputs = card.querySelectorAll('.tag-input');
        tagInputs.forEach((input, i) => {
            input.value = theme.powerTags[i] || '';
        });

        // Weakness
        card.querySelector('.weakness-input').value = theme.weaknessTag;

        updateThemeVisuals(card, index);
        updateTrackDisplay(card, index);

        // Apply locked status if theme is locked
        renderThemeLock(card, theme);
        card.querySelector('.weakness-input').classList.toggle('burnt', !!theme.burntWeakness);
    });

    renderCharacterLock();
    document.getElementById('rollResult').textContent = '';
    document.getElementById('selectedMoveDisplay').textContent = 'No move selected';
    document.querySelectorAll('.move-icon').forEach(icon => {
        icon.classList.remove('selected');
        icon.setAttribute('aria-pressed', 'false');
    });
    document.querySelectorAll('.applied').forEach(tag => tag.classList.remove('applied'));
    updateAllThemes();
    updatePowerDisplay();

    // Combos
    updateCombosDisplay();

    // Refresh available tags for combo creation based on loaded character's power tags
    if (refreshComboAvailableTags) {
        refreshComboAvailableTags();
    }

    updateBurntTagsDisplay();
    updateStatusTagsDisplay();
    updateStoryTagsDisplay();
}

// ================================
// FIREBASE / CLOUD SAVE
// ================================

let saveTimeout = null;
function saveToCloud() {
    centreUpdate?.();
    if(activeTable)queueMicrotask(()=>historyForSeat.observe(activeTable,characterData));
    clearTimeout(saveTimeout);
    const table = activeTable;
    const uid = window.currentUserId;
    saveTimeout = setTimeout(() => {
        if (!characterData.name.trim()) return;
        if (uid && uid === window.currentUserId && localStorage.getItem('disableCloudSave') === 'false') {
            saveCharacterToCloud(characterData);
        }
        if (table && activeTable === table) broadcastToMc();
    }, 1000);
}

function broadcastToMc() {
    const receipt = activeTable ? readCue('burnout-' + characterData.characterId) : undefined;
    return broadcastPlayerToMc(characterData, receipt);
}

// Local notifications
function showNotification(message) {
    let notices = cue('sheetNotices');
    if (!notices) {
        notices = document.createElement('div');
        notices.id = 'sheetNotices';
        notices.setAttribute('role','status');
        document.body.appendChild(notices);
    }
    if (notices.childElementCount >= 2) notices.firstElementChild.remove();
    const notification = document.createElement('div');
    notification.style.cssText = `
        background: #163247;
        color: #fff;
        border: 1px solid #9adfd9;
        max-width: min(430px, calc(100vw - 40px));
        overflow-wrap: anywhere;
        pointer-events: none;
        padding: 15px 25px;
        border-radius: 10px;
        font-weight: bold;
        z-index: 10000;
        animation: slideIn 0.3s ease-out;
    `;
    notification.textContent = message;
    notices.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease-in';
        setTimeout(() => notification.remove(), 300);
    }, 2000);
}

// ================================
// JUICE SPENDING MODAL (NEW)
// ================================

// Spending is a preview until Done. Never put unfinished choices on the
// character, in an export, or in the MC's live roster.
let juiceDraft = null;
const juiceEl = id => document.getElementById(id);
const upgradeFields = ['prolongEffect', 'scaleUpEffect', 'makeFlashier'];

function openJuiceSpendingModal(source, budget, options = {}) {
    if (juiceDraft || budget <= 0) return;
    juiceDraft = { budget, pose: options===characterData.lastRoll, restKey: options.restKey, items: [], selected: null, statusOnly: !!options.statusOnly, tagsOnly: !!options.versatile,
        canUpgrade: !!options.canUpgrade, overdrive: !!options.overdrive };
    juiceEl('juiceTitle').textContent = source;
    juiceEl('juiceContext').textContent = `${budget} Juice for this action. You can edit your choices until you press Done. Unspent Juice stays on the tracker.`;
    juiceEl('newStoryTagName').value = '';
    juiceEl('newStatusName').value = '';
    juiceEl('statusTier').value = '1';
    juiceEl('storyPurchase').hidden = !!options.statusOnly;
    juiceEl('statusPurchase').hidden = !!options.versatile;
    juiceEl('specialUpgrades').hidden = !juiceDraft.canUpgrade;
    juiceEl('prolongHint').textContent = options.overdrive
        ? 'Make this effect permanent. You can have one permanent effect at a time.'
        : 'Keep the effect in play after its first use.';
    juiceEl('scaleHint').textContent = options.overdrive
        ? 'Choose a group or area of any size.' : 'Reach a larger group or area.';
    juiceEl('flashyHint').textContent = options.overdrive
        ? 'Draw attention from anyone in the City.' : 'Keep everyone’s attention on you.';
    renderJuiceDraft();
    const modal = juiceEl('juiceSpendingModal');
    modal.classList.remove('hidden');
    modal.showModal();
    modal.querySelector('.juice-modal-content').scrollTop = 0;
}

function dismissJuiceDraft() {
    juiceDraft = null;
    const modal = juiceEl('juiceSpendingModal');
    modal.close();
    modal.classList.add('hidden');
}

function closeJuiceSpendingModal() {
    const stories=characterData.storyTags.length,statuses=characterData.currentStatuses.length;
    if (!juiceDraft || !commitJuice(juiceDraft, characterData)) return;
    if(juiceDraft.pose||characterData.juice===0&&choiceFor(characterData.lastRoll)==='pose')settleChoice(characterData.lastRoll);
    if(juiceDraft.restKey&&juiceDraft.items.length){
        let saved=false;
        try{saved=persistPurchases(localStorage,characterData,juiceDraft.restKey,stories,statuses);}catch{}
        if(!saved)showNotification('Save your character to keep these purchases.');
    }
    dismissJuiceDraft();
    updateJuiceDisplay();
    updateStatusTagsDisplay();
    updateStoryTagsDisplay();
    updatePowerDisplay();
    saveToCloud();
}

function addJuiceEffect(status) {
    if (!juiceDraft || juiceEl(status ? 'statusPurchase' : 'storyPurchase').hidden) return;
    const field = juiceEl(status ? 'newStatusName' : 'newStoryTagName');
    const tier = status ? Number(juiceEl('statusTier').value) : 0;
    const name = field.value.trim();
    if (!name) {
        field.setCustomValidity('Enter a name for this effect.');
        field.reportValidity();
        field.setCustomValidity('');
        return;
    }
    if (status && (!Number.isInteger(tier) || tier < 1 || tier > 4)) return;
    if ((tier || 1) > reviewJuice(juiceDraft, characterData).remaining) {
        field.setCustomValidity(`You need ${tier || 1} Juice for that effect. Change your choices first.`);
        field.reportValidity();
        field.setCustomValidity('');
        return;
    }
    const item = { name, tier, prolong: false, scale: 0, flashy: false };
    juiceDraft.items.push(item);
    juiceDraft.selected = item;
    field.value = '';
    juiceEl('statusTier').value = '1';
    renderJuiceDraft();
}

function chooseJuiceUpgrades(reset = false) {
    if (!juiceDraft?.canUpgrade || !juiceDraft.selected) return;
    const item = juiceDraft.selected;
    item.prolong = !reset && juiceEl('prolongEffect').checked;
    item.flashy = !reset && juiceEl('makeFlashier').checked;
    item.scale = !reset && juiceEl('scaleUpEffect').checked
        ? Number(juiceEl('scaleCount').value) || 1 : 0;
    renderJuiceDraft();
}

function renderJuiceDraft() {
    const { items, selected, overdrive, canUpgrade } = juiceDraft;
    const { spent, remaining, error } = reviewJuice(juiceDraft, characterData);
    juiceEl('modalJuiceCount').textContent = Math.max(0, remaining);
    juiceEl('juiceSummary').textContent = error || `Spend ${spent} Juice · ${remaining} left from this action`;
    juiceEl('juiceSummary').classList.toggle('juice-error', !!error);
    juiceEl('closeJuiceModalBtn').disabled = !!error;
    const list = juiceEl('createdItemsList');
    list.replaceChildren();
    for (const item of items) {
        const row = document.createElement('div');
        row.className = 'juice-item';
        const select = document.createElement(canUpgrade ? 'button' : 'div');
        select.className = 'juice-item-info';
        const title = document.createElement('strong');
        title.textContent = item.name;
        const details = [
            item.tier ? 'Status ' + item.tier : 'Story tag',
            item.prolong ? (overdrive ? 'Permanent' : 'Ongoing') : 'Temporary',
            item.scale && (overdrive ? 'Any size' : 'Scale +' + item.scale),
            item.flashy && 'Flashy', effectCost(item) + ' Juice'
        ];
        select.append(title, details.filter(Boolean).join(' · '));
        if (canUpgrade) {
            select.setAttribute('aria-pressed', String(item === selected));
            select.onclick = () => {
                juiceDraft.selected = item;
                renderJuiceDraft();
                list.querySelector('[aria-pressed="true"]').focus();
            };
        }
        const remove = document.createElement('button');
        remove.className = 'juice-secondary';
        remove.textContent = 'Remove';
        remove.setAttribute('aria-label', 'Remove ' + item.name);
        remove.onclick = () => {
            items.splice(items.indexOf(item), 1);
            if (item === selected) juiceDraft.selected = items.at(-1) || null;
            renderJuiceDraft();
            (list.querySelector('button') || juiceEl('closeJuiceModalBtn')).focus();
        };
        row.append(select, remove);
        list.appendChild(row);
    }
    if (!canUpgrade) return;
    juiceEl('upgradeTarget').textContent = selected
        ? `Upgrading “${selected.name}”${items.length > 1 ? '. Select another effect above to edit it.' : ''}${error ? ' ' + error : ''}`
        : 'Add a story tag or status first.';
    for (const id of upgradeFields) juiceEl(id).disabled = !selected;
    juiceEl('prolongEffect').checked = !!selected?.prolong;
    juiceEl('scaleUpEffect').checked = !!selected?.scale;
    juiceEl('makeFlashier').checked = !!selected?.flashy;
    juiceEl('resetJuiceUpgrades').disabled = !selected || !(selected.prolong || selected.scale || selected.flashy);
    juiceEl('scaleSteps').hidden = !selected?.scale || overdrive || juiceDraft.budget <= 2;
    const scale = juiceEl('scaleCount');
    // Bound option creation even if the balance came from a large import.
    const max = Math.min(juiceDraft.budget - 1, Math.max(12, (selected?.scale || 1) + 1));
    scale.replaceChildren();
    for (let i = 1; i <= max; i++) scale.add(new Option(String(i), String(i)));
    scale.value = String(selected?.scale || 1);
}

function setupJuiceDialog() {
    juiceEl('createStoryTagBtn').onclick = () => addJuiceEffect(false);
    juiceEl('createStatusBtn').onclick = () => addJuiceEffect(true);
    juiceEl('closeJuiceModalBtn').onclick = closeJuiceSpendingModal;
    juiceEl('juiceSpendingModal').oncancel = dismissJuiceDraft;
    for (const id of [...upgradeFields, 'scaleCount']) {
        juiceEl(id).onchange = () => chooseJuiceUpgrades();
    }
    juiceEl('resetJuiceUpgrades').onclick = () => {
        chooseJuiceUpgrades(true);
        juiceEl('prolongEffect').focus();
    };
}


// ================================
// DOWNTIME MOVES (NEW)
// ================================

let downtime;
function setupDowntime() {
    downtime=playerDowntime(characterData,e=>{
        if(e.kind==='recover'){
            updateAllThemes();updateBurntTagsDisplay();refreshComboAvailableTags?.();
            characterData.themes.forEach((t,i)=>themeCard(i).querySelector('.weakness-input').classList.remove('burnt'));
            cue('burnStatus').textContent='Recovered all burnt tags.';
        }
        if(e.changes)updateStatusTagsDisplay();
        if(Number.isInteger(e.slot))updateTrackDisplay(themeCard(e.slot),e.slot);
        updateCluesDisplay();updateJuiceDisplay();updatePowerDisplay();
        refreshWeakness();saveToCloud();
    },showNotification,openJuiceSpendingModal,round=>{centreRound=round;centreUpdate?.();});
    // Clues tracker
    const cluesUp = document.getElementById('cluesUp');
    const cluesDown = document.getElementById('cluesDown');

    cluesUp.addEventListener('click', () => {
        characterData.clues++;
        updateCluesDisplay();
        saveToCloud();
    });

    cluesDown.addEventListener('click', () => {
        if (characterData.clues > 0) {
            characterData.clues--;
            updateCluesDisplay();
            saveToCloud();
        }
    });

    updateCluesDisplay();
}

function updateCluesDisplay() {
    document.getElementById('cluesCount').textContent = characterData.clues;
    cue('getAClueCluesRemaining').textContent = characterData.clues;
    const free = cue('clueQuestionInput').dataset.free === 'yes';
    const cost = free ? 'Free' : '1 Clue';
    cue('askMC').textContent = 'Ask MC · '+cost;
    cue('recordOnly').textContent = 'Record only · '+cost;
    cue('recordOnly').disabled = !free && !characterData.clues;
    cue('askMC').disabled = !activeTable || (!free && !characterData.clues);
    cue('cluesDown').disabled = !characterData.clues;
    const count = characterData.clueJournal.length;
    cue('openNotebook').textContent = 'Open question notebook' + (count ? ' (' + count + ')' : '');
}

// ================================
// The ordinary roll and a reflex may resolve independently.
let conditionalChoice='';
function conditionalDrive(){
    if(!characterData.selectedMove)return '';
    const active=activePerks(characterData);
    if(active.some(p=>p.name==='Firing All Synapses'))return 'Firing All Synapses · This Memory drives the move';
    for(const theme of characterData.themes){
        const p=perks(theme).find(p=>p.name==='Good Talk');
        if(p)return 'Good Talk · Relationship involved and move matches '+(p.detail||'your three choices');
    }
    return '';
}
function currentDrive(){
    return driveSource(characterData)||
        (characterData.selectedMove==='strike-a-pose'&&juiceEl('poseOverdrive').checked?'Declared for Strike a Pose':'')||
        (conditionalChoice&&conditionalChoice===conditionalDrive()?conditionalChoice:'');
}
function clearReward(){
    document.getElementById('slayUpgradesModal')?.close();
    const card=cue('moveReward');
    if(card){card.replaceChildren();card.hidden=true;}
    document.querySelector('.earned-growth')?.remove();
}
function finishReward(roll,text,effects=[]){
    if(!roll||roll.resolution||roll.characterId!==characterData.characterId)return;
    if(!roll.automatic&&characterData.lastRoll!==roll)return;
    if(roll.automatic&&cue('reflexReward').dataset.roll!==roll.id)return;
    const card=cue(roll.automatic?'reflexReward':'moveReward');
    if(text==='care-focus'){openCareModal(Math.max(1,roll.power+2),false);return;}
    roll.resolution=text;
    if(roll.automatic&&activeTable){
        const entry=readCue('reflex');
        if(entry?.id===roll.id)rememberCue('reflex',{...entry,roll});
    }
    for(const effect of effects)(effect.tier?characterData.currentStatuses:characterData.storyTags).push(effect);
    if(effects.length){updateStoryTagsDisplay();updateStatusTagsDisplay();updatePowerDisplay();}
    showReward(card,roll,finishReward);
    const table=activeTable;
    if(table&&roll.id){
        const receipt=element('small','Sending to the MC…');card.append(receipt);
        sendResult(table.ref('playerRolls/'+table.uid+'/'+roll.id+'/resolution'),text).then(()=>receipt.textContent='Shared with the MC.').catch(()=>{
            receipt.textContent='Delivery unconfirmed. Read this result to the MC.';
        });
        broadcastToMc();
    }
    saveToCloud();
}

// ================================
// MISC UI
// ================================

function setupMiscUI() {
    // Recover burnt tags button
    const recover = cue('recoverBtn');

    const record = document.createElement('button');
    record.className = 'burn-cost';
    record.textContent = 'Record burnout · Soft move';
    record.onclick = chooseCost;
    const status = document.createElement('p');
    status.id = 'burnStatus';
    status.className = 'burn-status';
    status.setAttribute('role','status');
    recover.before(status, record);

    // Send to MC button
    const sendToMcBtn = document.getElementById('sendToMcBtn');
    if (sendToMcBtn) {
        sendToMcBtn.addEventListener('click', async () => {
            if (!characterData.name.trim()) return showNotification('Add a character name first.');
            const table = activeTable;
            if (!table) return showNotification('Join a table with your MC’s code first.');
            sendToMcBtn.disabled = true;
            sendToMcBtn.textContent = 'Sending…';
            try {
                const sent = await broadcastToMc();
                if (table !== activeTable) return;
                showNotification(sent ? '📤 Character sent to MC!' : 'Could not send. Check your connection and try again.');
            } finally {
                sendToMcBtn.disabled = false;
                sendToMcBtn.textContent = '📤 Send to MC';
            }
        });
    }

    document.getElementById('lockCharacterBtn').addEventListener('click', toggleCharacterLock);
    renderCharacterLock();

    // Toggle moves panel
    const toggleMovesBtn = document.getElementById('toggleMovesBtn');
    const movesPanel = document.getElementById('movesPanel');

    toggleMovesBtn.addEventListener('click', () => {
        movesPanel.classList.toggle('hidden');
    });

    setupJuiceDialog();


}

// ================================
// INITIALIZATION
// ================================

document.addEventListener('DOMContentLoaded', () => {
    console.log('🌈 QUEERZ! Player Companion v2 initializing...');

    initializeThemes();
    setupMoveSelection();
    setupDiceRoller();
    setupJuiceTracker();
    setupDowntime();
    setupCombos();
    setupPortraitToggle();
    setupColorPicker();
    setupCharacterInfo();
    setupFileHandling();
    setupMiscUI();

    // Listen for MC tag updates
    setupCues();
    bindActionCentre();
    document.addEventListener('mc-tag-update', handleMCTagUpdate);

    // Initial UI update
    updateBurntTagsDisplay();
    updateStatusTagsDisplay();
    updateStoryTagsDisplay();
    updateCluesDisplay(); // NEW: Update clues display

    // Store initial character name in localStorage for MC broadcast matching
    if (characterData.name) {
        localStorage.setItem('currentCharacterName', characterData.name);
    }


    restoreFromCreator();
    const checkbox = document.getElementById('disableCloudSave');
    const button = document.getElementById('cloudSyncToggle');
    function displayPreference(disabled) {
        checkbox.checked = disabled;
        button.textContent = disabled ? '☁️ Cloud: OFF' : '☁️ Cloud: ON';
        button.classList.toggle('cloud-disabled', disabled);
        button.classList.toggle('cloud-enabled', !disabled);
        button.setAttribute('aria-pressed', String(!disabled));
        if (disabled) document.getElementById('cloudBadge').textContent = '☁️';
    }
    function changePreference(disabled) {
        localStorage.setItem('disableCloudSave', String(disabled));
        displayPreference(disabled);
        showNotification(disabled ? 'Cloud save off. Sharing continues at joined tables.' : 'Cloud save on.');
        if (!disabled) saveToCloud();
    }
    displayPreference(localStorage.getItem('disableCloudSave') !== 'false');
    checkbox.addEventListener('change', () => changePreference(checkbox.checked));
    button.addEventListener('click', () => changePreference(!checkbox.checked));
    // A login switch must not copy the previous user's sheet automatically.
    let firstLogin = !window.currentUserId;
    window.addEventListener('firebaseAuthReady', () => {
        if (firstLogin && characterData.name.trim()) saveToCloud();
        firstLogin = false;
    });
    startPlayerTables(() => {
        historyForSeat.reset(activeTable,characterData);
        clearReward();
        dismissJuiceDraft();
        updatePoseOptions();
        juiceEl('specialJuiceGrant').checked = false;
        resetBroadcast();
        ruling=null;
        delete characterData.weaknessRequest;delete characterData.weaknessReceipt;
        setWeak([]);
        characterData.lastRoll = null;
        characterData.lastRollResult = null;
        characterData.downtimeUnlocked = false;
        downtime.bind();
        document.getElementById('rollResult').textContent = '';
        document.querySelectorAll('.move-modal, .juice-modal')
            .forEach(modal => modal.classList.add('hidden'));
        renderCues({});
        handleMCTagUpdate({ detail: { reset: true, statusTags: [], storyTags: [] } });
    });
    applyMcState();

    console.log('✅ Player Companion ready!');
});

// Add CSS animations
const style = document.createElement('style');
style.textContent = `
@keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
}
@keyframes slideOut {
    from { transform: translateX(0); opacity: 1; }
    to { transform: translateX(100%); opacity: 0; }
}
`;
document.head.appendChild(style);

// ================================
// DEBUG/TEST FUNCTIONS
// ================================

/**
 * Test function to manually add tags (for debugging)
 * Call from browser console: testAddTags()
 */
window.testAddTags = function() {
    console.log('🧪 Testing tag display with sample data...');

    // Simulate MC sending tags with NEW FORMAT
    const testEvent = new CustomEvent('mc-tag-update', {
        detail: {
            statusTags: [
                "inspired-2",    // Status tag with tier 2
                "weakened-1",    // Status tag with tier 1
                "focused-3"      // Status tag with tier 3
            ],
            storyTags: [
                "undercover",              // Story tag (no modifier)
                "investigating-the-crime"  // Story tag (no modifier)
            ]
        }
    });

    document.dispatchEvent(testEvent);
    console.log('✅ Test tags dispatched. Check the Status/Story Tags sections.');
};

/**
 * Test function to simulate actual MC broadcast structure
 * Call from browser console: testMCBroadcast()
 */
window.testMCBroadcast = function() {
    console.log('🧪 Testing with actual MC broadcast structure...');

    const currentCharName = localStorage.getItem('currentCharacterName');
    console.log('  Current character name in localStorage:', currentCharName);

    // Simulate the actual MC broadcast structure with NEW format from MC
    const mockBroadcast = {
        players: [
            {
                name: currentCharName || "Test Character",
                tags: {
                    status: [
                        "mama-jays-blessing-1",  // NEW FORMAT: Status tag with tier 1
                        "weakened-2",            // NEW FORMAT: Status tag with tier 2
                        "guilty-4"               // NEW FORMAT: Status tag with tier 4
                    ],
                    story: [
                        "investigating-the-crime",  // NEW FORMAT: Story tag (no modifier)
                        "undercover-at-the-bar"     // NEW FORMAT: Story tag (no modifier)
                    ]
                }
            }
        ]
    };

    console.log('  Mock broadcast data:', mockBroadcast);

    // Manually trigger the tag extraction logic
    const statusTags = mockBroadcast.players[0].tags.status || [];
    const storyTags = mockBroadcast.players[0].tags.story || [];

    const testEvent = new CustomEvent('mc-tag-update', {
        detail: {
            statusTags: statusTags,
            storyTags: storyTags
        }
    });

    document.dispatchEvent(testEvent);
    console.log('✅ MC-style broadcast dispatched. Check the Status/Story Tags sections.');
};

/**
 * Test function to check if display elements exist
 */
window.checkDisplayElements = function() {
    console.log('🔍 Checking display elements...');
    const statusList = document.getElementById('statusList');
    const storyList = document.getElementById('storyTagList');

    console.log('statusList element:', statusList ? '✅ Found' : '❌ NOT FOUND');
    console.log('storyTagList element:', storyList ? '✅ Found' : '❌ NOT FOUND');

    if (statusList) console.log('  statusList parent:', statusList.parentElement);
    if (storyList) console.log('  storyTagList parent:', storyList.parentElement);

    return { statusList: !!statusList, storyList: !!storyList };
};

console.log('💡 Debug functions available:');
console.log('  - testAddTags() - Test with simple tag format');
console.log('  - testMCBroadcast() - Test with actual MC broadcast structure');
console.log('  - checkDisplayElements() - Verify DOM elements exist');

// ===================================
// GLOBAL EXPORTS FOR ONCLICK HANDLERS
// Required for modal buttons in dynamically created HTML
// ===================================

// Talk It Out modal functions
window.openTalkItOutModal = openTalkItOutModal;
window.closeTalkItOutModal = closeTalkItOutModal;
window.confirmTalkItOut = confirmTalkItOut;

// Get A Clue modal functions
window.openGetAClueModal = openGetAClueModal;
window.closeGetAClueModal = closeGetAClueModal;
window.askClueQuestion = askClueQuestion;

// Care modal functions
window.openCareModal = openCareModal;
window.closeCareModal = closeCareModal;
window.confirmCare = confirmCare;

// Core character data and functions
window.characterData = characterData;
window.saveToCloud = saveToCloud;
window.showNotification = showNotification;

// Tag display functions
window.updateStatusTagsDisplay = updateStatusTagsDisplay;
window.updateStoryTagsDisplay = updateStoryTagsDisplay;

console.log('🎭 Modal functions exposed globally');
console.log('📊 characterData accessible via window.characterData');

function rememberActive(){
    sessionStorage.setItem('q.open',characterData.characterId);
}
function restoreFromCreator(){
    try {
        const fresh = sessionStorage.getItem('q.openNext');
        if(fresh) {
            sessionStorage.removeItem('q.openNext');
            for (const k of Object.keys(sessionStorage)) if (k.startsWith('queerz.table.player.')) sessionStorage.removeItem(k);
        }
        const id = fresh || sessionStorage.getItem('q.open');
        const raw = sessionStorage.getItem('q.import');
        if(raw) {
            sessionStorage.removeItem('q.import');
            openSheet(raw);
            // Re-importing a backup must not silently overwrite a newer local save.
            const exists = Array.from(document.getElementById('deviceSheets').options)
                .some(option => option.value === characterData.characterId);
            if (!exists) document.getElementById('saveDevice').click();
            const notice = document.getElementById('importStatus');
            notice.textContent = 'Loaded ' + characterData.name + ' from the Creator.' +
                (exists ? ' Your previous save is intact. Choose Save character to replace it.' : '');
            notice.hidden = false;
        } else if(id) {
            const list = JSON.parse(localStorage.getItem('queerz-player-sheets-v1')||'[]');
            const row=list.find(s=>s.characterId===id);
            if(row) openSheet(JSON.stringify(row));
        }
    } catch (error) {
        const notice = document.getElementById('importStatus');
        notice.textContent = 'Could not load that character. ' + error.message;
        notice.hidden = false;
        alert(notice.textContent);
    }
    document.getElementById('fastSave').onclick=()=>document.getElementById('saveDevice').click();
    document.getElementById('returnToCreator').onclick=()=>{
        if (!confirm('Return to the creator? Save or export any changes first.'))return;
        if(activeTable)document.getElementById('leaveTable').click();
        setTimeout(()=>location.assign('./creator.html'),350);
    };
    const code = sessionStorage.getItem('q.nextCode');
    sessionStorage.removeItem('q.nextCode');
    if(code) {
        document.getElementById('tableInput').value=code;
        document.getElementById('tableMessage').textContent='Check the code and press Join table to share your character summary and rolls.';
    }
}

import {navigatorFor} from './shared/jump.js';
navigatorFor(false);

import {setupCentre} from './action-centre.js';
import {choiceFor,settleChoice} from './shared/actions.js';
import {setReactionChoice} from './firebase-broadcast.js';
let centreUpdate,centreRound,centreReaction,centreCues={};

function bindActionCentre(){
    centreUpdate=setupCentre({
        state(){
            const weak=cue('weakStatus'),reflex=cue('reflexResult');
            return {
                sheet:characterData,active:activeTable,moveName:getMoveDisplayName,
                spotlight:centreCues.spotlight,self:centreCues.self,
                request:requestedAction,scene:centreCues.sceneOutcome?.scene,
                weakness:weak&&!weak.hidden&&(characterData.weaknessRequest||ruling)?
                    {waiting:!!characterData.weaknessRequest&&!ruling,detail:weak.querySelector('p')?.textContent}:null,
                round:centreRound&&{...centreRound,summary:cue('restStatus').textContent},
                reaction:reflex&&!reflex.hidden?{
                    roll:centreReaction,confirmed:!cue('closeReflex').hidden,retry:!cue('retryReflex').hidden,
                    dice:cue('reflexDice').textContent,status:cue('reflexState').textContent
                }:null
            };
        },
        resume(key){
            const roll=characterData.lastRoll;
            if(!characterData.lastRollResult||choiceFor(roll)!==key)return;
            const partial=roll.total<10;
            if(key==='pose')openJuiceSpendingModal(roll.overdrive?'Strike a Pose · Overdrive':'Strike a Pose',
                Math.min(characterData.juice,roll.juiceGained),roll);
            if(key==='slay')openSlay(roll,text=>finishReward(roll,text));
            if(key==='clue'||key==='question')openGetAClueModal(Math.max(1,roll.power),partial);
            if(key==='talk')openTalkItOutModal(roll.power,partial);
            if(key==='care')openCareModal(roll.power,partial);
        }
    });
}
