# Spending Juice in the Player Companion

## Try one roll

Select **Strike a Pose**. If an improvement gives this particular move Overdrive, mark it before rolling. On a hit the spending window opens. With 2 Juice, try adding a story tag called *Rooftop shortcut*, then choose **Prolong Effect**. The preview should show an ongoing tag and zero Juice left.

Uncheck a box to change one choice. **Reset choices** clears the upgrades on the selected effect. **Remove** takes the effect and its upgrades out of the preview. Select any planned effect to edit its upgrades, even if two effects have identical names.

**Done Spending Juice** applies the preview once and shares the updated sheet summary with your MC if you are connected. If the total costs too much, change a choice or remove an effect. Nothing in the preview changes the character until you confirm.

## Standard awards

Use the final result to find the row, then use the move's Power to calculate the amount. The higher number wins.

| Strike a Pose result | Juice | Upgrades |
| --- | --- | --- |
| 6 or less | 0 | None |
| 7–9 | Power or 1 | Normally none |
| 10+ | Power or 2 | 1 per upgrade |
| 12+ with Overdrive active | Power or 3 | 1 per maximized upgrade |

Rolling 12 without Overdrive uses the regular 10+ row. A guaranteed hit uses the 7–9 row with the effect Power of 3 adjusted by applicable statuses. The six other core moves do not grant Juice by default.

**Prepare for Action** gives 3 Juice. **Deepen Relationship** divides 3 points between Clues and Juice. Use the Juice from the latter for a relationship status. Neither inherits upgrade permission from an earlier roll.

## What a point buys

- Spend 1 Juice per story tag. When a tag matters, choose **+1** if it helps or **−1** if it hinders. Press the same button again to deselect it. A story tag does not grant weakness Growth.
- Spend 1 per positive status tier. The picker covers tiers 1–4. The group and MC handle exceptional conditions. Select relevant player statuses to apply them. Only the highest help and highest hindrance count.
- Temporary effects disappear after contributing to a roll. **Prolong Effect** makes an effect ongoing. You can choose it on later relevant actions. Burning an ongoing player story tag for a hit removes it.
- **Scale Up Effect** increases the group or area by one size factor per point. **Make It Flashier** draws attention. Both appear on the effect for the MC. The table resolves the fictional consequences.
- In Overdrive on 12+, Prolong can make one effect permanent, Scale can reach any size, and Flashier can draw attention across the City. The player chooses which improvements apply.

The sheet tracks the player's own effects. Coordinate with the MC and recipient for an effect meant for an ally. Only the recipient should count the benefit. The app does not edit another player's character.

## Table choices

**Love Is Versatile** applies when the appropriate Magic tags create story tags. The minimum increases by one and upgrades are allowed even on 7–9. The status picker is hidden for that use.

For other theme or scenario grants, use the tracker’s plus and minus buttons with the MC. Choose the 10+ grant option only if the granting rule says so. The app does not infer theme eligibility, pay tag burns or enforce per-session limits for these manual grants.

The popup limits spending to the current award. As a bookkeeping choice, unused points remain visible on the tracker when you finish. Agree with the MC how to resolve those points. Resetting the dice clears selections without erasing the balance.

Under **Special grants & house rules**, the optional per-character setting restores the previous ordinary-hit awards of 1 on 7–9 or 3 on 10+. It also allows a direct boost of 1 Power per Juice, up to 3 per regular roll. Reset or undo an unused boost for a refund. Changing this setting never changes other characters.

## Rules and verification

See *QUEERZ! Player’s Guide* pp. 36–37 and 49, *Player Moves* p. 2, *Free Demo Game* pp. 21–25, 31 and 33, and *Creator Guide* pp. 53, 57, 65 and 73. The full Player’s Guide clarifies minimum awards and Overdrive beyond the short reference sheet.

The award and cost functions are in `juice.js`. The paired [MC test suite](https://github.com/benwieler-commits/queerz-mc-app/tree/dev/2.2.0-table-sessions/tests) checks the responsive layout, both roll paths, spending, reset, duplicate names, and confirmed effect delivery to the correct table.
