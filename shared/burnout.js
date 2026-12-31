import {protectedTheme} from './progression.js';
// A consequence never calls the roller. Slot + name matters for duplicate tags.
export function burnChoices(sheet, includeProtected=false) {
    const result = [];
    for (const [themeIndex, theme] of (sheet.themes || []).entries()) {
        if ((!includeProtected && protectedTheme(theme)) || !Array.isArray(theme?.powerTags)) continue;
        theme.powerTags.forEach((name, tagIndex) => {
            if (typeof name === 'string' && name.trim() && tagIndex < theme.unlockedTags &&
                !theme.burntPowerTags?.[tagIndex]) {
                result.push({type:'power', themeIndex, tagIndex, name});
            }
        });
    }
    (sheet.storyTags || []).filter(t => t && !t.mcCreated).forEach((tag, tagIndex) => {
        if (tag.playerCreated && tag.isOngoing && !tag.isTemporary && typeof tag.name === 'string' && tag.name.trim())
            result.push({type:'story', tagIndex, name:tag.name});
    });
    return result;
}

export function eligible(sheet, tag) {
    return burnChoices(sheet).some(t => t.type === tag?.type && t.name === tag.name &&
        t.themeIndex === tag.themeIndex && t.tagIndex === tag.tagIndex);
}

export function applyBurnout(sheet, tag, reason) {
    if (!eligible(sheet, tag)) return false;
    if (tag.type === 'story') {
        const item = sheet.storyTags.filter(t => t && !t.mcCreated)[tag.tagIndex];
        sheet.storyTags.splice(sheet.storyTags.indexOf(item), 1);
    } else {
        const {themeIndex, tagIndex, name} = tag;
        const theme = sheet.themes[themeIndex];
        (theme.burntPowerTags ??= [])[tagIndex] = true;
        const key = 'theme' + themeIndex + '-power' + tagIndex;
        sheet.clickedTags = (sheet.clickedTags || []).filter(t => t !== key);
        (sheet.burntTags ??= []).push({type:'power', themeIndex, tagIndex, name, reason});
    }
    return true;
}

export function rolledSlots(sheet) {
    const stories = sheet.storyTags.filter(t => !t.mcCreated && !(t.isTemporary && t.clicked));
    return burnChoices({...sheet,storyTags:stories},true).filter(tag =>
        tag.type === 'power' ? sheet.clickedTags.includes('theme' + tag.themeIndex + '-power' + tag.tagIndex) :
        stories[tag.tagIndex].clicked).map(t => [t.themeIndex ?? -1, t.tagIndex, t.name]);
}

export function usedOnRoll(tag, roll) {
    if (!Array.isArray(roll?.burnSlots)) return Array.isArray(roll?.tags) && roll.tags.includes(tag.name);
    return roll.burnSlots.some(slot => slot?.[0] === (tag.themeIndex ?? -1) &&
        slot[1] === tag.tagIndex && slot[2] === tag.name);
}

export function pickBurnout(sheet, roll, submit, host = false) {
    const dialog = document.createElement('dialog');
    dialog.className = 'burn-dialog';
    dialog.setAttribute('aria-labelledby', 'burn-title');
    dialog.innerHTML = `<form>
        <h2 id="burn-title"></h2>
        <p></p>
        <fieldset><legend>Choose one tag</legend></fieldset>
        <p class="burn-warning" role="status"></p>
        <label>What happened? (optional)<input maxlength="160" placeholder="The mirror cracks under the strain"></label>
        <div><button type="button">Cancel</button><button type="submit" disabled>Burn tag</button></div>
    </form>`;
    const form = dialog.querySelector('form');
    form.querySelector('h2').textContent = 'Burnout · ' + sheet.name;
    form.querySelector('p').textContent = (host ? 'Use when the move or your table allows this cost. ' :
        'Only record a cost agreed with your MC. Skip this if the MC is sending it. ') +
        'The roll stands. Protected Signature tags are excluded.';
    const list = form.querySelector('fieldset');
    const confirm = form.querySelector('[type=submit]');
    const warning = form.querySelector('.burn-warning');
    const used = tag => usedOnRoll(tag, roll);
    const options = burnChoices(sheet).sort((a,b) => Number(used(b)) - Number(used(a)));
    let choice;
    for (const tag of options) {
        const row = document.createElement('label');
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'burn-choice';
        const text = document.createElement('span');
        text.textContent = tag.name;
        const detail = document.createElement('small');
        detail.textContent = (tag.type === 'power' ?
            'Theme ' + (tag.themeIndex + 1) + ' · ' + (sheet.themes[tag.themeIndex].name || 'Untitled') :
            'Ongoing story') + ' · Slot ' + (tag.tagIndex + 1) + (used(tag) ? (roll.burnSlots ? ' · Used on roll' : ' · Name on roll') : '');
        text.append(detail);
        row.append(radio, text);
        list.append(row);
        radio.onchange = () => {
            choice = tag;
            warning.textContent = tag.type === 'power' ? 'Unavailable until recovered in downtime.' :
                'This story tag leaves play. Recover All will not bring it back.';
            confirm.disabled = false;
        };
    }
    if (!options.length) {
        list.textContent = 'No available power or player-created ongoing story tags.';
        if (host) list.append(' If tags are missing, have the player save and refresh their sheet.');
    }
    form.querySelector('[type=button]').onclick = () => dialog.close();
    form.onsubmit = async event => {
        event.preventDefault();
        if (!choice || confirm.disabled) return;
        confirm.disabled = true;
        list.disabled = true;
        try {
            await submit(choice, form.querySelector('[maxlength]').value.trim() || 'Soft move');
            dialog.close();
        } catch (error) {
            warning.textContent = error.message;
            list.disabled = false;
        }
    };
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
}
