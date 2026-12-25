// Player's Guide pp. 36–37. A 12 alone doesn't put a move in Overdrive.
// The player identifies applicable improvements, independent of the sheet's name or type.
export function resolveJuice(move, total, power, options = {}) {
    const pose = move === 'strike-a-pose' && total >= 7;
    const overdrive = pose && total >= 12 && options.overdrive === true;
    const versatile = pose && options.versatile === true;
    const minimum = overdrive ? 3 : total >= 10 ? 2 : 1;
    const ordinary = options.house && total >= 7 ? (total >= 10 ? 3 : 1) : 0;
    return {
        juiceGained: pose ? Math.max(power, minimum + Number(versatile)) : ordinary,
        canUpgrade: pose && (total >= 10 || versatile),
        overdrive, versatile
    };
}

// Drafts live only in the spending dialog. Recompute the cost on every edit
// and again on confirmation. No running deductions or name-based lookups.
export function effectCost(item) {
    return (item.tier || 1) + Number(item.prolong) + item.scale + Number(item.flashy);
}

export function reviewJuice(draft, sheet) {
    const spent = draft.items.reduce((sum, item) => sum + effectCost(item), 0);
    const remaining = Math.min(sheet.juice, draft.budget) - spent;
    let error = '';
    if (remaining < 0) error = `You need ${-remaining} more Juice. Clear a choice or remove an effect.`;
    if (draft.items.some(item => !item.name || !Number.isInteger(item.tier) || item.tier < 0 || item.tier > 4 ||
        !Number.isSafeInteger(item.scale) || item.scale < 0 || (draft.overdrive && item.scale > 1) ||
        (!draft.canUpgrade && (item.prolong || item.scale || item.flashy)) ||
        (draft.tagsOnly && item.tier) || (draft.statusOnly && !item.tier))) {
        error = 'Check which effects this action allows.';
    }
    if (draft.overdrive) {
        const permanent = [...sheet.storyTags, ...sheet.currentStatuses].filter(item => item.isPermanent);
        if (draft.items.filter(item => item.prolong).length + permanent.length > 1) {
            error = 'You can have only one permanent effect. Clear Prolong Effect on one of them.';
        }
    }
    return { spent, remaining, error };
}

export function commitJuice(draft, sheet) {
    const { spent, error } = reviewJuice(draft, sheet);
    if (error) return false;
    for (const item of draft.items) {
        const effect = {
            name: item.name, modifier: item.tier || 1,
            clicked: false, playerCreated: true,
            isTemporary: !item.prolong, isOngoing: item.prolong
        };
        if (item.prolong && draft.overdrive) effect.isPermanent = true;
        if (item.scale) effect.scale = draft.overdrive ? 'any' : item.scale;
        if (item.flashy) effect.flashy = draft.overdrive ? 'city' : true;
        if (item.tier) {
            sheet.currentStatuses.push({ ...effect, tier: item.tier, positive: true });
        } else {
            sheet.storyTags.push(effect);
        }
    }
    sheet.juice -= spent;
    return true;
}
