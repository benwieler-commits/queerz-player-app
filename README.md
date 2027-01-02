# QUEERZ! Player Companion App v2

## V17 · Q-Factor and investigations

### Make an entrance

In **Q-Factor & portraits** in the Creator or **Q-Factor, character details & portraits** on your sheet, enter an optional item or style, phrase and portrait URLs. If your item is a power, include it as a Signature power tag. Describing it alone gives no modifier.

Press **Q-Factor, Activate!** to switch portraits and select **Strike a Pose**. Your civilian portrait or emblem stays visible if you skip the second image. With the V17 MC connected, the table sees your entrance, including the item and phrase. Select relevant tags and roll to earn Juice as usual. **Return to civilian form** changes your appearance and announces your return. Existing effects keep their normal duration.

### Use a Clue

1. Under **Clues**, open **Open question notebook**. Write a question about the investigation.
2. **Ask MC** sends that question to your connected MC. **Record only** keeps it on your sheet so you can ask aloud. Either choice costs one Clue unless the button says **Free** for an Overdrive question. **Retry delivery** resends the same entry for free while it is pending.
3. Stay at the table until you get an answer. The MC can reply privately or share the answer in **Table announcements**. Personal notes stay on your sheet. An answer gives information. If it also gives you a useful advantage, the MC can award a story tag to select on a relevant roll.

Save or export your sheet before leaving. The notebook preserves replies, notes and past awards even after a tag expires. Anyone you give the JSON to can read them. Pending questions do not automatically follow you to a new table.

## V16.2 · Moving between browsers

Use **Export JSON** and **Save & leave** before moving to a new browser. The Creator now keeps the character ID from the export. If this browser already has a save with that ID, the imported file opens for review. Choose **Save character** to replace the local copy. Older files without IDs receive one on import. Export again and use that copy or **My heroes** next time.

Changing logins can leave an Away seat on the MC desk. The MC can hide that seat and check which tags or requests you still need. Two people who are both online stay separate, even with identical names.

## V16.1 · Load a character

1. Save or export your current hero before switching. On the [Player sheet](index.html), choose **Upload JSON**. From the [Creator](creator.html), choose **My heroes** and then **Import JSON**. A campaign save belongs in the MC app.
2. If a file will not open, save a local copy and try again. For files larger than the Creator’s 1.8 MB limit, go straight to the Player sheet. You can also open the file in a text editor, copy all the text, choose [Paste JSON](index.html#paste-json) and select **Load character**.
3. Check the loaded name, then choose **Save character** to keep the sheet in this browser. To share your hero, enter the MC’s code and choose **Join table**. Switching characters at a live table shares the new named character with the MC.

## V16 · Take a break and return

- If your connection drops, keep the sheet open. The MC sees **Away** once the disconnect registers. Wait for **Live sync** and check your last roll together.
- To stop playing, finish open choices, then use **Save & leave**. This saves the character in this browser before leaving. If the save fails, you stay at the table. Export JSON as a backup before changing devices or clearing browser data.
- To return, use the same browser profile, select your saved hero and choose **Open selected character**. Join with the MC’s table code. Open prompts and undo history are not part of the save.
- If you see **Presence unavailable**, try **Send to MC**. Ask the MC to check the V16 database rules if it persists.

## V15 · Recover a live table

- **Syncing…** means the app is waiting for the first updates. **Live sync** means the table is connected and the active subscriptions have returned data. It cannot verify database security or tell you whether a particular write arrived.
- **Offline** means you should keep the tab open and wait. Firebase reconnects automatically. Check the last roll together before rolling again.
- **Retry sync** restarts only the interrupted subscriptions. It leaves the table, character and open choices in place. If errors continue, save or export progress and ask the MC to check table access and Firebase rules. Reloading can lose unfinished choices.

## V14 · Start here

- Open [the guided creator](creator.html) to make your own hero, or use [the full character sheet](index.html) to play, import a sheet or manage saved characters. Save and export your work before changing browsers. The preview and this site have separate storage.
- Use the action centre to see outstanding choices. Select a requested move and choose tags before rolling. Resist runs automatically alongside that move. A weakness at a live table requires a ruling. Once approved, press Roll to use it.
- Review your Juice choices before confirming. The sheet tracks improvements, Overdrive, Growth and theme changes. Open Downtime when the MC starts a break.
- For an accidental change, tell the MC immediately and leave the sheet open. The MC can request an undo of the latest eligible change. Later edits and reloading the sheet may make that undo unavailable.

Use [the matching MC branch](https://github.com/benwieler-commits/queerz-mc-app/tree/main) and [local Firebase instructions](https://github.com/benwieler-commits/queerz-mc-app/blob/main/tests/README.md). The [creator bundle](creator-build.md) is included for static hosting and Capacitor. Both clients use Firebase directly. New table codes are required when moving from the preview.

## 2.2.0 · Join an MC’s table

You can create, save and roll a character locally. To play online, open your sheet, enter the MC’s 16-character **Table code** and select **Join table**. You can paste the code with or without the dashes. If you join before opening a character, a named sheet will appear on the MC’s roster when you open it. Use **Send to MC** to resend it.

**Leave table** stops the live feed, removes your seat when connected and keeps your character on screen. It clears MC tags, spotlight, scene, downtime and the last roll. Your own statuses and story tags travel with the sheet. Save or export the sheet before refreshing. This tab tries to reconnect to the same open table using the same login. If the MC pauses, wait for them to resume, then rejoin.

Only share the code with your group. Anyone signed in with the code can join an open table. Previously shared rolls remain in that table’s history.

## Taking action and reacting

An MC request for a regular move appears under **MC Broadcast**. Select the move, pick relevant tags and roll normally. The MC can ask someone else to act without changing the spotlight.

For a resistible consequence the MC names the effect and tier. Your connected app rolls **Automatic Resist** immediately, even if you just used Strike a Pose. The MC supplies the relevant net Power for this reflex, separate from the tags and Juice you have selected for your action. The card shows the dice and result. You never have to press Roll a second time. A 10+ avoids the status, 7–9 drops one tier, and 6 or less takes the stated tier only. The MC confirms before the condition appears. Special abilities and Overdrive choices are handled at the table. Manual Resist is still available for independent rolls.

### What goes where?

- **Clues** count questions. A Get a Clue hit earns at least one, even at zero or negative Power. Deepen Relationship lets you divide three points between Clues and Juice. Ask the MC or player aloud or in chat. Use **Open question notebook** to spend one Clue, record the question and write down the honest answer. An answer can give you a new approach all by itself. Save or export the character to keep the notes across sessions. They are included in the full sheet and its optional backup, and omitted from the table summary.
- **Story tags** describe something you can use in the fiction. A backstage pass may help you bluff your way past security or give away your cover. Pick +1 or −1 beside the dice only when relevant. A temporary tag lasts one use. An ongoing tag can come up again while it still makes sense. The MC can award a tag if a discovery creates an opportunity.
- **Statuses** describe how someone is doing. Their tier sets their impact. MC conditions start selected on ordinary rolls. Tap any irrelevant condition to exclude it for the action. Only the strongest relevant help and hindrance count.

## Make your character

Start with **New character** or upload a previously exported sheet. The bundled characters are examples. Enter any name, pronouns, theme names, categories, motivations, power tags and weaknesses. **Character details & portraits** includes an optional house, attack, Signature choice, notes and portrait URLs. The colour field accepts six hex digits.

The folio uses the Creator Guide's four themes. Standard characters have at least one Rainbow theme and one Realness theme, with a Rainbow theme as their Signature. The app leaves the mix up to the table. Legacy Realness themes map to the existing Anchor controls. Use **Add power tag** to expand an unlocked theme. **Add attack to Signature tags** fills the fourth slot when free and preserves existing tags. Extra power tags in an uploaded character stay editable when unlocked.

**Characters on this device** saves distinct copies by sheet ID. Select a saved name and suffix to reopen that sheet. Save changes before switching. Export JSON for a portable backup.

**Cloud** controls the full sheet backup and defaults off unless you previously enabled it. While joined, a named character shares its summary, including the current portrait, themes, status and story tags, and its rolls. Notes stay out of this summary. Each Firebase login has one seat per table. The private backup setting is independent.

For local playtesting, use the [Firebase emulator setup in the MC repository](https://github.com/benwieler-commits/queerz-mc-app/tree/main/tests). Both builds need the matching MC database rules before production rollout. Opening this app directly still uses the configured project.

---

## ✨ NEW FEATURES

### 1. **Flexible 4-Theme System**
- **Any Combination**: Choose any mix of **Rainbow (Runway)** or **Anchor (Realness)** themes
- **Rainbow/Runway Themes** 🌈: Motivation-focused themes with Growth/Shade trackers
- **Anchor/Realness Themes** ⚓: Identity-focused themes with Growth/Release trackers
- Switch theme types on-the-fly with dropdown selectors

### 2. **Tag Unlocking System**
- Each new theme starts with six power tag slots, three of them unlocked.
- Three Growth marks earn an improvement. You can spend it on a power tag or another available improvement. Extra Growth carries over.

### 3. **Theme Fading Mechanics**

#### Rainbow Themes
- **Shade Tracker**: 3 boxes
- When all 3 filled → theme **fades** and must be replaced with an **Anchor theme**

#### Anchor Themes
- **Release Tracker**: 3 boxes
- When all 3 filled → theme **fades** and must be replaced with a **Rainbow theme**

### 4. **Tag Burning & Recovery**
- Burn one available tag for a fixed hit of 7. Status modifiers adjust the effect Power of 3.
- **Burnt tags cannot be used** until the MC prompts recovery
- **"Recover All Burnt Tags"** button restores all burnt tags during Downtime

### 5. **Core Move Selection (Required)**
- **Must select a move** before rolling dice
- 7 Core Moves available: Strike a Pose, Slay, Get a Clue, Talk It Out, Care, Be Vulnerable, Resist
- Visual feedback with highlighted selection

### 6. **Juice System**

Strike a Pose earns Juice equal to Power on a hit. The minimum is 1 on 7–9, 2 on 10+, or 3 on 12+ with Overdrive active. The other six core moves grant no automatic Juice by default. Preparation and relationship downtime have their own awards.

Add story tags or positive statuses, edit the preview and choose **Done Spending Juice**. Each tag, tier or upgrade costs 1. Upgrades normally require 10+. **Reset choices** clears only the selected effect’s upgrades. **Remove** drops the entire planned effect.

For special grants and the optional ordinary-hit and Power house rules, see the [Juice guide](JUICE-SYSTEM-IMPLEMENTATION-GUIDE.md).

### 7. **Auto-Growth on Weakness**
- Each weakness invoked on a regular roll marks Growth on its own theme, including on a hit.
- Helps balance risk/reward of using weaknesses

### 8. **Color Customization**
- **Hexcode color picker** to customize your character sheet
- Changes borders, highlights, and theme colors throughout the app
- Saved in character JSON for persistence

### 9. **Portrait Toggle**
- Switch between **Civilian** and **Q-Factor** portrait modes
- The MC receives the active portrait

### 10. **MC-Managed Tags**
- **Status Tags** and **Story Tags** are assigned by the MC
- Positive status tags add power, negative tags subtract
- Player receives them via Firebase broadcast

---

## 📋 GAME MECHANICS

### Power Calculation
1. **Click Power Tags** → Each adds +1 Power (once per roll)
2. Select relevant player statuses. The strongest help and strongest hindrance count.
3. Choose **+1** or **−1** for each relevant story tag.
4. **Total Power** displayed before rolling

### Dice Rolling Flow
1. **Select Core Move** (required)
2. **Click relevant tags** from your themes
3. **Check total power** in dice roller
4. **Roll 2d6 + Power**
5. **Resolve the move** and spend any Juice awarded.
6. **Reset** when done to clear selections and refund any unused house-rule boost.

### Tag Combos
- Create custom combos with two eligible tags
- Activating a combo burns those two tags
- Stored in character data for reuse

### Growth & Fading
- **Growth**: 3 boxes fill → unlock next tag OR create enhanced theme
- **Shade (Rainbow)**: 3 boxes fill → theme fades, replace with Anchor
- **Release (Anchor)**: 3 boxes fill → theme fades, replace with Rainbow

---

## 🔥 FIREBASE INTEGRATION

### Player → MC Broadcast
The player automatically broadcasts to the MC:
- Character name & pronouns
- Current portrait (Civilian or Q-Factor)
- Status tags
- Story tags
- Juice count

### MC → Player Broadcast
The player receives from the MC:
- Current scene name & image
- Background music & audio player
- NPC/Spotlight character portrait
- Status tags (with power modifiers)
- Story tags

---

## 💾 DATA MANAGEMENT

### Export Character (End of Session)
1. Click **"💾 Export JSON"**
2. Keep the JSON file in a safe place. It includes your notes.

### Import Character (Start of Session)
1. Choose your exported character file
2. Click **"📁 Upload JSON"**
3. Character loads with all progress intact

### Auto-Save (Cloud)
- The full sheet saves about one second after edits stop when Cloud is on.
- Cloud sync indicator in header shows connection status

---

## 🎨 DESIGN PHILOSOPHY

### Folio Style
Based on the original `styles-player.css` design:
- **3-column layout** (themes on sides, portrait/dice in center)
- **Teal primary** (#4A7C7E), **coral accent** (#E89B9B), **gold tags** (#F4D35E)
- **Rainbow theme**: Pink/purple gradient borders with glow
- **Anchor theme**: Teal/blue gradient borders with glow
- **Glass-morphism** effects on combos and move selector

### Responsive
- Collapses to single column on mobile (<900px)
- Touch-friendly buttons and inputs
- Maintains readability across devices

---

## 🚀 GETTING STARTED

### 1. Open the App
Open the hosted Player Companion or start the local rehearsal from the MC project.

### 2. Set Up Your Character
- Enter name and pronouns
- Choose a theme color
- Add portrait URLs (optional)

### 3. Configure Your Themes
- Select Rainbow or Anchor for each of the 4 themes
- Name each theme
- Add your power tags (first 3 are unlocked)
- Add a weakness tag to each theme

### 4. During Play
- Click a Core Move before each roll
- Click tags you want to use
- Roll dice
- Manage Juice and track Growth
- Let MC update your Status/Story tags

### 5. After Session
- Export JSON
- Keep an independent backup

---

## 📁 FILE STRUCTURE

```
index.html          # Main HTML structure
styles.css           # Complete styling with Rainbow/Anchor themes
app.js            # Full game mechanics & Firebase integration
blank-character-v2.json     # Template for new characters
firebase-config.js          # Firebase configuration and personal backup
table-session.js            # Joining, leaving and detaching listeners
```

---

## 🆚 DIFFERENCES FROM OLD PLAYER APP

| Feature | Old App | New App v2 |
|---------|---------|------------|
| Theme Structure | Fixed layout | Flexible Rainbow/Anchor combination |
| Tags per Theme | 3 | 6 (3 unlocked, 3 greyed out) |
| Growth System | Basic | Unlock tags progressively |
| Fading Mechanics | None | Shade/Release trackers |
| Tag Burning | Basic | Flame icons with recovery system |
| Core Move Selection | Optional | **Required** before rolling |
| Juice System | Manual | Strike a Pose, downtime and manual grants |
| Weakness Mechanics | None | Growth on invoked weaknesses |
| Color Customization | Fixed | Hexcode picker |
| Portrait Modes | Single | Civilian + Q-Factor toggle |

---

## 🐛 TROUBLESHOOTING

### Tags Won't Click
- Check if tag is burnt (greyed out with strikethrough)
- Check if tag is locked (greyed out, need to fill Growth)
- Make sure tag has text entered

### Can't Roll Dice
- **You must select a Core Move first**
- Red warning will appear if you try without selecting

### Juice Not Generating
- Check that you rolled **Strike a Pose**. Other core moves award Juice only if house rules are enabled.
- Rolling **6-** gives no Juice

### Firebase Not Connecting
- Check cloud status badge in header
- Check Live sync separately from the Cloud backup control.
- Refresh page if connection fails

### Theme Not Fading
- Shade/Release only trigger when **all 3 boxes are filled**
- You must manually replace the theme (system just alerts you)

---

## 📞 SUPPORT

For bugs or feature requests, open an issue on:
- [Player App Repository](https://github.com/benwieler-commits/queerz-player-app)
- [MC App Repository](https://github.com/benwieler-commits/queerz-mc-app)

---

## 🙏 CREDITS

- **Design**: Based on original QUEERZ! physical character sheets
- **CSS Framework**: Folio-style layout from `styles-player.css`
- **Firebase**: Real-time sync and broadcasting
- **Icons**: Unicode emojis for accessibility

---

**Made with 🌈 for the QUEERZ! community**
