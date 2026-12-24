# UI and UX plan

**Status:** Done. Steps 1, 2 and 4 to 8 are done. Step 3 was built and then withdrawn, except for "I watered it".
**Scope:** every screen except Admin
**Based on:** reading the code, and opening the main screens on phone and desktop sizes with made-up data. The password pages, the later setup and calibration steps and the expedition return screen were reviewed in code only.

## 1. Summary

The app is solid underneath. Its main weakness is that it reports readings instead of answering the question people open it with: *who needs water today?*

It also has two looks. The Garden has its own illustrated world. Everything else is default component styling on a pale pink background.

The plan does three things:

1. Fix the places where the app misleads people or shuts them out.
2. Rebuild the dashboard around one idea that only Plantir can own: **your plants as cut-away pots on a shelf, sorted by when they need water.**
3. Carry that idea, and the Garden's drawing style, through the rest of the app.

![Proposed dashboard, desktop](images/ui-ux-dashboard-desktop.png)

<img src="images/ui-ux-dashboard-mobile.png" alt="Proposed dashboard, mobile" width="300">

These are rough mocks that test the idea. They are not final artwork.

**Update, 21 December 2026:** the shelf was built in step 3 and then withdrawn, because the owner prefers the dashboard as it was. The dashboard is back to its list of plants, with "I watered it" added to each plant that needs water. The parts of this plan that build on the pot drawing need a new decision before they start: the plant page in step 4, the interactive pot in step 6 and the calibration view in step 7.

## 2. What was wrong before step 1

Step 1 fixed everything in the first two tables except the history chart, which step 4 replaced.

### It misleads

| Problem | Where |
| --- | --- |
| The default sort is lowest humidity first, so a healthy cactus at 9% sits above a basil at 14% that needs water. | `Dashboard.tsx` |
| A plant with no sensor is labelled "Offline", as if something broke. | `plantService.ts`, `enrichPlant` |
| "Needs water" has four colours: blue chip, terracotta bar, orange badge, yellow notification. | `FilterChip.css`, `plantStatus.ts`, `NotificationBell.tsx` |
| The offline notification stops at "The following plants haven't sent data in too long:" and never names them. | `NotificationBell.tsx` |
| The history chart has no alert line and no scale. Each chart stretches to fit, so a battery going from 70% to 62% looks like a collapse. | `HistoryLineChart` |
| The same reading is called "humidity" on the dashboard and "moisture" in Plants Center. | `en.json`, `it.json` |

### It shuts people out

| Problem | Where |
| --- | --- |
| Dashboard rows cannot be reached or opened with a keyboard. | `PlantLeaderboard.tsx` |
| On a 390 px phone, the edit and delete buttons in Plants Center are off-screen with no hint to scroll. On the Plants tab, so is moisture. | `PlantsTab.tsx`, `DevicesTab.tsx` |
| On a phone, "Register new sensor" is cut off in both languages, and the Italian snooze chip runs past its card. | `DevicesTab.tsx`, `PlantLeaderboard.tsx` |
| Several text colours are too faint. The minimum is 4.5:1. Reading times are 2.99, grey help text is 3.0 to 3.3, the landing button is 3.09 and the landing labels are 2.77. | `index.css`, `Dashboard.css`, landing styles |
| Most touch targets on the phone dashboard are under 44 px. Changing city is 22 px. | shared styles |
| An unknown address shows a blank page. | `App.tsx` |
| English speakers see Italian on their first visit, and a flash of Italian each time the app loads. The page always tells browsers and screen readers it is in English. | `guestLocale.ts`, `LanguageContext.tsx`, `index.html` |

### It makes people work

- **There is no way to say "I watered it".** The core action of the product is missing.
- **Plants are listed twice**, on the dashboard and in Plants Center, with different tools in each. Editing from a plant's details closes them, changes page and opens another window.
- **Plant details have no address**, so they can't be linked to, and the phone's back button leaves the dashboard instead of closing them.
- **Choosing an expedition team on a phone** is a page about 3,900 px tall, because the creatures are stacked one per row.
- **The sensor setup guide recommends a computer**, although people do this standing next to the plant with a phone.
- **Telegram setup** asks people to find a numeric ID through a third-party bot.

### It looks like other apps

- Cream background, terracotta accent, uppercase labels above headings, 01/02/03 cards and rows of identical rounded cards are the most common template look right now. The landing page has all of them.
- No typeface is chosen, so the app looks different on every device. About 30 different font sizes are in use, with no shared scale.
- The landing page never mentions the Garden, the most original thing in the product.
- A new user's Garden says "Empty soil. Possibility. A lonely pebble." and shows 21 grey ghosts.

## 3. Design direction

### The signature: the cut-away pot

Wet soil is darker than dry soil, and pots dry from the top down. Everyone who owns a plant knows this. So each plant is drawn as a pot cut in half, with dark soil up to the current reading and pale soil above it.

The drawing carries real data, most of which the app already stores:

| Part of the drawing | Data |
| --- | --- |
| Height of the dark soil | Current moisture |
| Dashed line | The plant's alert level |
| Pot height | Pot height setting |
| Sensor in the soil | A sensor is assigned |
| Grey soil | No recent reading, or no sensor |
| Foliage | One of six drawn shapes, picked in the plant form (new) |

It replaces the progress bar, the status chip and the 🪴 placeholder. The number and a short sentence always sit beside it, so nothing depends on colour or drawing alone.

### The layout: shelves

Shelves are a schedule: **Today**, **This week**, **Later** and **Can't tell**. The heading on the dashboard is a sentence, not a row of counters.

- Content is left-aligned, with a maximum width of about 1,180 px. Today the bars stretch across the whole monitor.
- On desktop, short shelves share a row, which removes the empty space visible in the mock.
- Above 12 plants, shelves switch to small pots and search appears.

### Colour

The colours are calm, matte and close to each other in lightness. Green and terracotta are the ones the app has always had: green for leaves, terracotta for pots. The page and the lines around cards are the palest terracotta, so that the green stands out. Surfaces are flat: cards have a thin line instead of a shadow, and there are no gradients, pure white or black.

| Name | Hex | Used for |
| --- | --- | --- |
| Ink | `#37453C` | Text |
| Quiet ink | `#5B5F58` | Secondary text |
| Leaf green | `#3D6849` | Brand, links, selected items. `#4A7C59` for bars and `#6FA080` in the logo. |
| Terracotta | `#D67A5B` | The current page in the menu, and sunshine. `#A34A2E` for text and for what needs attention soon, such as a low battery. `#B3593E` for the main button on the landing page and the count of unread notifications. |
| Palest terracotta | `#FAF2EE` | Page background |
| Surface | `#FFFCFA` | Cards, fields, dialogs |
| Water | `#48697D` | Anything about watering, and nothing else |
| Wet soil / Dry soil | `#6D5444` / `#DCC6B4` | Proposed for the moisture chart in step 4. Not in `src/styles/tokens.css`, since step 3 was withdrawn. |

These replace the stronger colours that step 2 started with. The mock images in this plan still show the earlier ones.

One more meaning was needed when these were built: a rose red (`#994E5E`) for errors and deleting, kept apart from terracotta. All values are in `src/styles/tokens.css`.

"Needs water" stays blue everywhere, including the moisture bar, so one status never has two colours. The softest text pairing measures 4.5:1, which is the minimum, so `src/theme.test.ts` checks them.

### Type

- **Aleo** for headings, plant names and large numbers. It is a sturdy slab with soft corners, close to the lettering on plant markers, and was drawn by an Italian designer.
- **Atkinson Hyperlegible Next** for everything else. It was made for legibility, which suits a phone at arm's length and serial numbers with 0/O and 1/l.
- Six sizes: 14, 16, 18, 21, 28, 40. Nothing smaller than 14.
- Both are free, and are served from our own site.

### Motion

One moment matters: when the sensor confirms a watering, the soil darkens and rises. Everything else only moves in response to a tap. All of it respects the reduced-motion setting, which only the Garden does today.

### Checked against the obvious choice

| First instinct | Why it changed |
| --- | --- |
| Replace the green and terracotta with a new palette | Two new palettes were tried in step 2. The original colours are what makes the app recognisable, so they stayed, with their faint text fixed. |
| Large circular moisture gauges | Any smart-home app could use them. The pot could not belong to anyone else. |
| Put creatures on every screen | It would turn a care tool into a game. They appear only where there is nothing else to show. |
| A dark theme | Doubles the work and solves none of the problems above. |

## 4. Screen by screen

### Navigation

Three places instead of a dashboard, a Plants Center with tabs, and a Garden: **Plants**, **Sensors**, **Garden**. On phones they become a bottom bar, replacing the menu button and drawer. Old addresses redirect, because existing links use them. Done in step 4.

### Plants (today's dashboard)

- Heading sentence, then shelves, as in the mock.
- Weather becomes part of the sentence, and appears only when it changes what to do: "Rain is due tomorrow, so Basilico may not need you."
- **I watered it** pauses the reminder until the next reading. If the soil then rises, the pot fills. If it doesn't: "The sensor hasn't noticed any water. Check that the probe is all the way in."
- Tapping it earns nothing in the Garden. Only a sensor reading does, which keeps the existing rule against rewarding false care.
- **About 3 days left** is estimated from how fast the soil has dried since the last watering. With under three days of data it is not shown, and the plant goes on a shelf called **Fine for now**.
- Silent sensors get a likely cause: "Silent since yesterday. Battery was at 8%."
- **The one place for what needs you.** A sensor that needs the person says so in the row of its plant, with one sentence and one button. Done in step 4:
  - A silent sensor gives the likely cause, and **Show me how** lists the steps to wake it up.
  - A low battery asks to charge it soon.
  - A sensor that was never calibrated offers **Calibrate**.
- Adding, editing and deleting plants also happen here. Done in step 4.

### Plant page (replaces the details window)

```
< Plants
+--------------+  Basilico                          [Edit]
|  large pot   |  Basil, on the balcony
|  or photo    |  14%. Needs water today.
+--------------+  [ I watered it ]  Wait for the rain

Moisture                              7 d  14 d  30 d  90 d
100 |
    |   ^ watered         ^ watered
    |  / \___            / \___
 28 |--------\----------/------\---- alert line
  0 +-------------------------------
Usually needs water every 6 days.

Care      Light, soil, feeding, in plain sentences
Sensor    PLT-001, battery 62%, reads every 4 h    [Adjust]
```

- One moisture chart on a fixed 0 to 100 scale, with the alert line, waterings and the range recommended for the species. Battery becomes one line of text.
- Editing happens on this page.
- It has its own address, so notifications can open it directly.

Done in step 4, with photos instead of the pot drawing, which step 3 withdrew:

- The page is at `/plants/:id`, and a row on the Plants page opens it. Watering and single-plant offline notifications, the Sensors page and the old `/plants-center?plantId=` address link to it.
- The top shows the photo, the species, the moisture against the alert line, the sensor note and "I watered it".
- The chart shows 7 to 90 days and says how often the plant was watered lately. Care is a list of plain sentences. The sensor card gives battery, reading interval and last reading, with Calibrate and Edit sensor.
- Later, the battery history came back as a second, shorter chart under the moisture chart, in the same card. It follows the same 7 to 90 day buttons and uses the same fixed 0 to 100% scale, so a small drop looks small, with a line at 10%, where the Plants page asks to charge the sensor.
- Editing was first a page of its own, at `/plants/:id/edit`. It is now a dialog over the plant page, like editing a sensor, so the plant page is never left. The dialog has the same fields as adding a plant, and a "Delete plant" button that opens the delete confirmation. The old `/plants/:id/edit` address opens the plant page.

### Sensors

A page for managing sensors: setting them up, calibrating, editing and deleting them. Each row shows the sensor's plant, battery, last reading and how often it reads, and marks a silent or uncalibrated sensor. What to do about it is said on the Plants page, next to the plant, so nobody has to visit Sensors to find out that something is wrong. "Add manually" moves inside the setup guide as "I already have a serial number". On phones, rows become stacked entries, so nothing sits off-screen. Done in step 4.

### Setup and calibration

- Built for a phone first. Joining the sensor's Wi-Fi can cut off the internet, so all instructions and the code stay on one screen that works offline, and progress survives closing the page. Done in step 7: setup has three steps, fills the screen on phones and keeps its buttons at the bottom.
- Step names are visible. Done in step 7: on phones only the current step shows its name, so the row still fits.
- Each step gets a drawing of the real sensor: twist the cap, press Restart, three green flashes. Done in step 7.
- Calibration shows the probe in air, then in a glass up to the white line, with each reading on a gauge from air to water and how to move the sensor. Done in step 7.

### Garden

- The scene fills the width and becomes the page, instead of sitting in a card inside a card.
- Locked creatures leave the scene. **Who might visit next** shows three outlines with the hint for each.
- Sending an expedition opens beside the scene on desktop and as three short steps on phones, with creatures three per row. The chosen three walk to the path as you pick them.
- Creature profiles lead with a large portrait and their latest memory. Empty sections and the six help icons go.
- The journal reads as a journal, latest story first, with a drawing for each keepsake.

Done in step 5. The journal became its own page, at `/garden/journal`: the latest story is shown whole, and older ones show their opening lines until you ask for the rest. Keepsakes and trails sit beside the stories on desktop and under them on phones.

### Creatures elsewhere

They appear in five places only: the empty plant list, a page that doesn't exist, the end of sensor setup, the end of first-time setup, and the "all fine today" dashboard.

### Landing page

```
Your plant can't tell you                  [ photo of the sensor
it's thirsty. This can.                      in a real pot      ]
[ Ask for a sensor ]
======================= soil line =========================
(dark soil background; the probe continues down the page)
Drag the soil level. See the message you would get.
[ interactive pot ]  ->  "Pothos needs water."
```

- The page is one long cut-away: air above, soil below, with the probe running down into it.
- The interactive pot explains the product faster than three feature cards.
- Then a real family chat, three setup photos and the Garden at full width.
- "Without guessing", "Stop guessing" and "Stop guessing when to water" become one promise, made once.

Done in step 6. The three setup photos do not exist yet, so each step shows a drawing of what you do instead. Below the alert level the pot's message asks for water. Above it, the message says Plantir stays quiet.

### Sign in, profile and settings

- Sign-in pages show the Garden painting for the current time of day, and gain the language switch. The painting is done, in step 6, and the language switch in step 7.
- Profile moves into Settings, as "You": the photo, the nickname and the email. Done in step 7.
- Settings save as you change them. Done in step 7.
- Telegram becomes one button that opens the bot already linked to the account. Done in step 7, and set up on the live project on 22 December 2026.

### Phones

Every page and dialog must look right on a phone, not just fit on one. Step 1 fixed the worst problems at 390 px. This step goes through the whole app on purpose, and does not wait for the redesigns above.

On a phone, a page or dialog looks right when:

- nothing scrolls sideways, and nothing is cut off or hidden behind the bottom bar
- this holds at 320, 390 and 430 px wide, in English and in Italian, whose words are longer
- text uses the six sizes, and every touch target is at least 44 px
- a long dialog scrolls inside, while its title, close button and main button stay in view
- the on-screen keyboard does not cover the field being typed in, or the button that saves it
- menus and pop-ups open fully inside the screen

Pages to check:

- Landing page, sign in, forgotten password, reset password, set password and the missing-page screen
- Dashboard, Plants Center with both tabs, Garden, profile and settings

Dialogs and pop-ups to check:

- Plant details, add or edit plant, delete plant and profile photo
- Sensor setup, calibration, edit sensor and delete sensor
- Creature profile, send an expedition with its team picker, expedition journal, mission help, the expedition return screen and the pop-up for garden items
- Notifications, the user menu and the sort menu

Admin stays out of scope, as in the rest of this plan. Where a later step rebuilds a screen, such as the team picker in step 5 or sensor setup in step 7, fix only what stops people using it today.

Done in step 8. The 36 screens that the screen checks open, which cover the lists above, pass at 320, 390 and 430 px in both languages. What changed:

- The notifications panel was 360 px wide on every phone, so at 320 px it ran off the screen and made the page wider. It now fits the screen.
- At the end of a dialog, the buttons share its width on phones. When they do not fit side by side, each takes the whole width, with the main button on top. Before, they wrapped into a ragged column.
- On the narrowest phones, Add plant takes a row of its own under the three icon buttons, instead of being cut to "Aggiungi p".
- The steps of sensor setup and calibration stay on one line, instead of leaving the last step alone on a second one.
- Getting started keeps its close button beside its title, and each step's buttons move under its text when there is no room beside it.
- The alert slider in the sensor form no longer sticks out of the form, and no longer shows through its footer when the form scrolls.
- The clear button in the species and plant fields can be tapped from 44 px around it.
- The button for a custom photo wraps its label instead of cutting it off.
- Hints in the city, creature and plant fields were shortened to fit. The field labels already say the rest.
- A location that the city lookup cannot name shows as "Your location" in the language of the app, instead of "My Location" in English.

## 5. Order of work

Each step can ship on its own.

| Step | What | Why here |
| --- | --- | --- |
| 1. Repairs (done) | Everything in "It misleads" and "It shuts people out", except the chart. Needs no new design. | Helps people now, whatever happens to the rest |
| 2. Foundations (done) | Colours, type, sizes, bottom bar | Everything later builds on it |
| 3. The shelf (withdrawn) | Pot drawing, shelves, "I watered it", days-left estimate. Only "I watered it" stayed. | The biggest gain in both use and identity |
| 4. Plant page and Sensors (done) | New chart, editing in place, end of Plants Center | Finishes the everyday path |
| 5. Garden (done) | Full-width scene, team picker, profiles, journal | Independent of 3 and 4 |
| 6. Landing and sign-in (done) | Cut-away page, interactive pot, the Garden painting behind sign-in. Pages already load separately. | Reuses the pot drawing |
| 7. Setup and settings (done) | Phone-first setup, calibration view, Profile in Settings, saving as you go, Telegram link | Needs testing with a real sensor |
| 8. Phone layout (done) | Every page and dialog checked and fixed on phones, as described in "Phones" | Independent of 4 to 7, so it can start now. Every later step keeps to it. |

### Technical notes

- **Step 1, alert wording:** alert emails and Telegram messages say "Moisture reading", and "Umidità rilevata" in Italian, the same words as the app's own notifications. Their text is in `supabase/functions/alert-notifier/i18n.ts`, which is deployed separately.
- **Step 3, withdrawn:** the shelves, the pot drawings, the days-left estimate and the drawing picker in the plant form were removed on 21 December 2026. Their code is in commit `6697fb7`, in `src/components/PlantShelf/`, if a later step wants parts of it.
- **Step 3, what stayed:** "I watered it" pauses the reminder for two reporting intervals and can be undone. When the next reading shows no water, the row says so. It is `src/components/PlantWateringActions.tsx`.
- **Step 3, database:** its three migrations are live. The app no longer uses `plants.foliage_shape`, and reads `get_recent_humidity_readings` only to check a reported watering. Removing the column needs a new migration.
- **Step 4, chart:** the chart is drawn in `src/pages/plant/MoistureChart.tsx`. Its labels and dates are HTML on top of the drawing, so they keep their size on phones. It reads 90 days of readings, in parts of 1,000 rows, because the database returns at most 1,000 rows at a time.
- **Step 4, old addresses:** `/dashboard` and `/plants-center` redirect to Plants and Sensors, in `src/pages/OldAddressRedirect.tsx`. Keep them: alert emails link to `/dashboard`, in `supabase/functions/alert-notifier/emailTemplate.ts`, which is deployed separately.
- **Step 4, sensor notes:** the Plants page reads the sensors as well as the plants, to know which sensors were never calibrated. If reading the sensors fails, the plants still show, without calibration notes.
- **Step 5, scene:** the scene is now a group of buttons, not a single image, so screen readers reach every creature. It shows only creatures that live in the Garden. The painting follows the time of day: `src/components/Garden/gardenBackdrop.ts` picks it, and `useTimeOfDay.ts` checks the time every minute.
- **Step 5, sending a team:** `src/components/Garden/ExpeditionPlanner.tsx` has two layouts that share one state: `panel`, beside the scene from 62em, and `steps`, in a full-screen dialog below that. The chosen creatures walk to the stones in `GARDEN_GATE_SLOTS`, in `src/constants/achievements.ts`.
- **Step 5, journal:** the page is `src/pages/GardenJournalPage.tsx`. Each keepsake has a line drawing in `src/components/Garden/KeepsakeDrawing.tsx`. A new keepsake needs a drawing there, or it shows a sparkle.
- **Step 5, still open:** at bond level 4 a creature's profile says its own mission is open and can be sent "from the button at the top", but nothing sends a personal mission yet. This was already the case before step 5.
- **Step 6, pages load separately:** every page except the landing page now loads when it is first opened, in `src/App.tsx`. The main script went from 1.27 MB (334 KB compressed) to 805 KB (247 KB compressed), and Admin is no longer in it. While a page loads, `src/components/PageLoading.tsx` shows a spinner, and the header stays in place.
- **Step 6, landing page:** the sections are in `src/pages/landing/`, and their styles in `Landing.module.css`. The Garden section loads on its own, because the creature drawings are 76 KB. The main script stayed at 808 KB. To use real setup photos, replace the drawings in `LandingSetup.tsx`.
- **Step 6, sign-in pages:** the four sign-in cards sit on `src/components/SignInBackground.tsx`, which shows the Garden painting for the time of day.
- **Step 7, saved setup progress:** once the setup code exists, the setup guide saves its step, plant and code on the device, in `src/components/DeviceRegistrationWizard/savedSetupProgress.ts`. Opening Sensors again continues from there with the same code, until the code expires. Only the account that made the code can continue with it.
- **Step 7, language switch:** `src/components/SignInHeader.tsx` puts the switch beside the logo on the four sign-in pages. On the page that sets the first password, the language chosen becomes the account's language.
- **Step 7, sensor setup:** `src/components/DeviceRegistrationWizard/steps/ConnectStep.tsx` puts every instruction, with its drawing, and the setup code on one screen. Saved progress moved to a new key, `plantir.sensorSetupProgress.v2`, because the steps changed; progress saved by the old four-step setup is ignored.
- **Step 7, sensor's own page:** the sensor's Wi-Fi page names the code field "Setup code from the Plantir app", matching the setup guide. That text is in the firmware, `arduino/humidity_remote_controlled/WifiProvisioner.cpp`. Sensors flashed before 23 December 2026 still say "Setup or reconnect code from Plants Center" until they are flashed again.
- **Step 7, calibration:** `src/components/DeviceCalibrationWizard/steps/ReadingStep.tsx` shows the dry and the wet step. The gauge runs from the driest reading calibration accepts (3000) to the wettest (600), in `calibrationValidation.ts`. "N seconds ago" and the two-minute countdown use the time this page received each reading, not the server's clock. The countdowns must match `CALIBRATION_INTERVAL_MS` and `CALIBRATION_DURATION_MS` in `CalibrationRunner.cpp`.
- **Step 7, Settings:** the page is `src/pages/settings/SettingsPage.tsx`, with one file per part. `/profile` now opens Settings. Notification choices save without the Telegram chat, so a chat linked while Settings is open is never overwritten.
- **Step 7, Telegram link:** "Connect Telegram" asks `supabase/functions/telegram-connect` for a one-time code, valid 15 minutes, and opens the bot with it. When the person presses Start, Telegram sends the code to `supabase/functions/telegram-webhook`, which stores the chat and replies. Settings checks every 3 seconds until the chat appears. Typing a chat id by hand still works, under "Enter a chat ID instead". The button needed four things done once on the live project, and all four were done on 22 December 2026:
  1. Apply the migration `20261222120000_telegram_link_tokens.sql` with `supabase db push`.
  2. Deploy the functions with `supabase functions deploy telegram-connect telegram-webhook`.
  3. Choose a random secret and store it with `supabase secrets set TELEGRAM_WEBHOOK_SECRET=<secret>`.
  4. Tell Telegram where to send the bot's messages: `curl "https://api.telegram.org/bot<bot token>/setWebhook" -d url=https://<project>.supabase.co/functions/v1/telegram-webhook -d secret_token=<secret> -d allowed_updates='["message"]'`.

  Redo steps 3 and 4 together if the secret or the bot token ever changes: the webhook refuses every message whose secret does not match. The bot now receives its messages through this webhook, so Telegram's `getUpdates` no longer works for it.
- **Step 8, screen checks:** `npm run check:screens` opens all 37 screens at 320, 390 and 430 px in both languages, about a minute in all. The code is in `scripts/screen-checks/`: `screens.mjs` lists the screens and how to open each, `measurements.mjs` holds the checks, and `madeUpAccount.mjs` answers in place of Supabase. Add a screen there when a step adds one. It measures against the phone's screen, not the browser window, because a phone browser widens its window to fit a page that is too wide. It does not measure contrast: the step 2 contrast checks are not in the repository.
- **Tests:** every new component, hook and function gets its own test file, and test cases move with any logic that moves.

## 6. How we will know it worked

- A person who has never seen the app can say which plant needs water within five seconds.
- Every action on the Plants page works with a keyboard, and at 390 px in both languages.
- All text meets 4.5:1 and all touch targets are at least 44 px.
- Every page and dialog works at 320 px in both languages, without sideways scrolling or hidden buttons.
- At least half of confirmed waterings start with "I watered it".

## 7. Decisions made

1. **Plants and Sensors replace Plants Center.** This is the largest change to how people move around.
2. **Drawn pots on the shelf, photos on the plant page.** Photos can't show moisture, and most look alike when small.
3. **The Garden is shown on the landing page.** It is the clearest difference from other sensors.
4. **Plants is the one place for what needs you, and Sensors is for managing them.** Decided on 21 December 2026, after the screens for step 4. With a pure split, people would have to visit Sensors to learn that a sensor is silent, low or not calibrated.
