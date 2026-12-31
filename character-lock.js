// A faded theme may be editable on an otherwise locked sheet. Only an explicit
// whole-character toggle should override all four individual theme locks.
export function setCharacterLock(sheet, locked) {
    sheet.characterLocked = locked;
    for (const theme of sheet.themes) theme.locked = locked;
}

export function renderLockAction(button, sheet) {
    button.textContent = sheet.characterLocked ? '🔓 Unlock Character' : '🔒 Lock Character';
    button.title = sheet.characterLocked ? 'Edit your themes and Signature again' : 'Protect your themes from accidental edits';
}

export function renderThemeLock(card, theme) {
    const locked = !!theme.locked;
    // Read-only tags can still be applied to rolls. Slot availability and
    // burnt tags are separate from the edit lock.
    for (const field of card.querySelectorAll('.theme-name-input, .runway-quote-input, .theme-category, .weakness-input, .tag-input')) {
        field.readOnly = locked;
    }
    card.querySelector('.theme-type-selector').disabled = locked;
    card.classList.toggle('theme-locked', locked);
}

// Keep ordinary edits subject to Save character, even when the player toggles
// the lock before deciding whether to keep those edits.
export function saveLockState(sheet, storage) {
    const key = 'queerz-player-sheets-v1';
    const sheets = JSON.parse(storage.getItem(key) || '[]');
    const saved = sheets.find(row => row.characterId === sheet.characterId);
    if (!Array.isArray(saved?.themes) || saved.themes.length !== sheet.themes.length) return false;
    setCharacterLock(saved, sheet.characterLocked);
    storage.setItem(key, JSON.stringify(sheets));
    return true;
}
