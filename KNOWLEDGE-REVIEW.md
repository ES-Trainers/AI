# Knowledge review against the official pages (read on 26 Nov 2026)

Pages read: terms.html, refund-policy.html, rules.html, fair-play.html, privacy.html, contact.html (as requested), plus about.html and bgmi.html because they hold the deadline and tournament-card rules. All six policy pages say "Last updated: 31 October 2026". The tournament details on rules.html and bgmi.html are loaded by JavaScript ("Loading tournament information...") so their live content could not be read.

## Findings
| # | Finding | Action |
|---|---|---|
| 1 | **Owner / founder / managers "Salik Shaikh" is not stated on any official page.** The previous frontend and my v0.1 backend carried it. | Removed. `organization.owner/founder/managers = null`; new entry `ORG_PEOPLE` says no official page names them and points to the Contact page. The frontend preview's `ORG.owner/founder/managers` were emptied too, so it no longer claims it. |
| 2 | The Contact page lists **a secondary contact named Salik with a personal phone number and Gmail address.** | Only the name and the Contact page link are used. The phone and email are deliberately not stored anywhere. Your call whether the bot may quote them. |
| 3 | Support email `esportstraning@gmail.com` (spelled that way) is correct everywhere. WhatsApp and Instagram links match. | Confirmed. |
| 4 | Registration steps, the button names "Check Availability" / "Verify Team", "Player 1 is the team leader" and the **3 to 30 character team-name limit** are not on any of the six pages. | Kept, but marked `official-pages-partly-unverified` with a note. Check them against the live registration form. |
| 5 | Missing coverage: privacy, fair play, about, entry-fee rules. | Added `PRIVACY`, `FAIR_PLAY`, `ABOUT_ES_TRAINERS`, `ENTRY_FEE`, `ORG_PEOPLE`, from the pages. |
| 6 | Deadline text lacked "enforced by the server" and "or earlier if the status is changed". Prize text lacked "not automatically calculated from registered teams". | Added (terms.html). |
| 7 | Refund timing: no page publishes a number of days. | `REFUND_STATUS` now says so explicitly, explains Initiated vs Processed, that bank time is outside ES Trainers' control, and that individual refunds cannot be looked up here. |
| 8 | Old texts contained "preview mode / once connected" sentences that would mislead a live assistant. | Removed from every entry; the build now **rejects** such wording. |
| 9 | Hindi and Gujarati texts are inherited from the previous frontend. I did not re-verify them, and where I improved the English/Hinglish wording (REFUND_STATUS, REGISTRATION_DEADLINE, PRIZE_POOL) the hi/gu versions are older. New entries have English + Hinglish (ORG_PEOPLE and fixed texts also hi/gu); missing languages fall back to English with a note. | Native review needed. |

## Entry status (`verification.status` in knowledge.json)
Every retrievable entry records its source pages and the check date. `matches-official-pages`: REFUND, REFUND_ELIGIBILITY, REFUND_STATUS, CANCELLATION, RESCHEDULING, DISQUALIFICATION, DUPLICATE_PAYMENT, PAYMENT_FAILURE, PAYMENT_NOT_CONFIRMED, ELIGIBILITY, ROOM_CREDENTIALS, TOURNAMENT_RULES, MATCH_TIMINGS, TOURNAMENT_RESULTS, PRIZE_POOL, ENTRY_FEE, REGISTRATION_DEADLINE, REG_FULL, REG_USED, REGISTRATION_CONFIRMATION, TOURNAMENT_INFORMATION, COMMUNITY, CONTACT_SUPPORT, SUPPORT_DETAILS, ORG_PEOPLE, PRIVACY, FAIR_PLAY, ABOUT_ES_TRAINERS. `official-pages-partly-unverified`: REGISTRATION, TEAM_NAME, PAYMENT, TEAM_SIZE, PLAYER_REPLACEMENT (see finding 4).
This is my reading, comparing meaning claim by claim; it is not a legal review. A test asserts 14 key facts (48 hours, four players plus optional fifth, full refund on cancellation, no refund on disqualification, and others).
Not reviewed: history.html, the homepage, live tournament cards, the WhatsApp/Instagram pages.
