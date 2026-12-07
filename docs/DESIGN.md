# Design: "Iron & plates"

Agreed with the owner on 2026-11-23 (Phase 10c). Code lives in `src/design`; this file says why it looks the way it does.

## Idea

Galaw is a training log for people who lift, run and stretch. The look is borrowed from the gym floor: graphite and chalk for surfaces and text, and the colours of competition weight plates for anything that needs a colour. Nothing else gets a colour, so colour always means something.

## Colour

Two palettes with the same tokens (`palettes.dark`, `palettes.light` in `tokens.ts`). The user picks System, Light or Dark in Profile → Appearance (stored in `app_settings`). Every pair used for text is tested for 4.5:1 contrast and every plate colour for 3:1 against cards, in both schemes (`tokens.test.ts`).

| Token           | Dark      | Light     | Use                                                       |
| --------------- | --------- | --------- | --------------------------------------------------------- |
| `bg`            | `#16181C` | `#F2F3F5` | Page                                                      |
| `surface`       | `#1F2227` | `#FFFFFF` | Cards                                                     |
| `surfaceRaised` | `#292D34` | `#E8EAEE` | Inputs, chips, things inside cards                        |
| `textPrimary`   | `#EDEBE6` | `#15181D` | Chalk / ink                                               |
| `accent`        | `#7AA7FF` | `#2154D1` | The blue 20 kg plate: primary actions, selection, "today" |
| `plateRed`      | `#F26B60` | `#D6453A` | Cardio                                                    |
| `plateBlue`     | `#6E9CFF` | `#2F63E0` | Strength                                                  |
| `plateYellow`   | `#F2C94C` | `#A07800` | Intervals, records                                        |
| `plateGreen`    | `#5FD08F` | `#1F8B52` | Mobility, done                                            |
| `plateWhite`    | `#D8DADF` | `#7D8592` | Sports and other                                          |

Activity kinds always wear the same plate colour (`TRACKING_TONE`): on history rows, Track categories and the muscle charts. `danger` is a separate, softer red so a destructive button never looks like a cardio badge.

## Type

- **Barlow Semi Condensed** (SIL OFL 1.1, bundled through `@expo-google-fonts`) for screen titles (`display`, 32), section titles (`title`, 24) and every figure (`stat` 30, `numeric` 24, `timer` 80). Condensed numerals fit weights, times and totals in narrow columns and read like gym scoreboards.
- The system font (Roboto) for everything else: body 14, headings 15, labels and captions 12.
- Custom faces carry their own weight; never set `fontWeight` on them (Android would fake a bolder one).

## Shape and layout

- Cards are rounded rectangles (16). Buttons are pills. An action never looks like content.
- Buttons side by side go in a `ButtonRow`: each gets an equal share of the width. A label stays on one line and shrinks to fit, so buttons in a row are always the same size.
- Pages are a title, an optional date line, then sections. A section is a `SectionHeader` (title, optional "All …" link) above its card, not a heading buried inside the card.
- `Card tone="accent"` is reserved for the one thing to act on now: today's plan.
- One memorable element per page at most. On Home it is the week strip: seven plates, filled for days trained.

## Rules for code

- Colours come from `useColors()` or `makeStyles((c) => …)`. No hex values in screens and no static colour imports; `consistency.test.ts` enforces it.
- Shared pieces (`Stat`, `SectionHeader`, `Card`, `Button`, `IconButton`, `CheckButton`) before anything hand-made.
- Copy is plain and specific: "Add 1 exercise", "Finish session". Empty screens say what to do next.
