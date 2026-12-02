# RED ROOM 21 — release status
Baseline: v0.4.15, commit 13ba57d32473c85c8ac583d84e80261d45078209.
Verified 2026-12-02: Chromium 37/37, WebKit 37/37, model/assets/audio 10/10.
Evidence: https://github.com/Damian0625/RED-ROOM-21/actions/runs/46897318074 and https://github.com/Damian0625/RED-ROOM-21/actions/runs/46897318166.

## Frozen functional baseline
- Blackjack rules and card animation.
- Career progression, inventory, pawn shop and settlement.
- Menu/navigation and room ambience controls.
- Existing approved room imagery and saved-game schema.

Do not redesign or rewrite these modules unless a reproducible defect is identified. Record the defect, make the smallest targeted change, and run regression tests. A passing test is evidence for its scope, not a claim of exhaustive correctness.

## Remaining release gates
| Gate | State | Acceptance |
| --- | --- | --- |
| Four soundtrack files | Embedded | Offline decoding in both browsers; source license review; listening review |
| Sound effects | Embedded | Listening review and playback compatibility |
| Room artwork | Present | Visual review of all 14 rooms |
| Group AI | Functional | Distinct participant portraits; visual review |
| Dealer motion | Partial | Natural expression, blinking and dealing gestures without background distortion |
| Physical iPhone | Not verified | Manual play, touch, audio unlock and save/reload on an actual device |

No percentage estimates are used as proof of completion. Mark an individual gate verified only with evidence. Preserve previous verified results unless a regression is demonstrated. New revisions must pass the complete browser and model suites.
