// Lists every page, dialog, menu and pop-up the screen checks open. A screen with openOnPage starts
// on its page and then clicks its way to what it checks. The text helper gives the words the app
// shows in the language being checked, so the same steps work in English and in Italian.

/**
 * Opens the dialog that edits a plant, from the Edit button of the plant page, which "Edit sensor" also contains.
 * It waits for the form, which shows once the dialog has read the plant.
 */
async function openPlantForm(page, text) {
  await page.getByRole('button', { name: text('plantPage.edit'), exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: text('plantForm.saveSubmit') }).waitFor();
}

/** Opens the Garden element nearest to one side of the scene, which shows its pop-up. */
async function focusGardenElementAtSide(page, side) {
  const elements = page.locator('.garden-scene button');
  const lefts = await elements.evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().left));
  const chosen = side === 'left' ? lefts.indexOf(Math.min(...lefts)) : lefts.indexOf(Math.max(...lefts));
  await elements.nth(chosen).focus();
}

/** Opens the first creature in the Garden scene that has a profile. */
async function openFirstCreatureProfile(page) {
  const elements = page.locator('.garden-scene button');
  const count = await elements.count();
  for (let index = 0; index < count; index += 1) {
    await elements.nth(index).evaluate((button) => button.click());
    if (await page.getByRole('dialog').count()) return;
  }
  throw new Error(`none of the ${count} Garden elements opened a profile`);
}

export const SCREENS = [
  { name: 'landing', path: '/' },
  { name: 'sign-in', path: '/login' },
  { name: 'forgotten-password', path: '/forgot-password' },
  { name: 'reset-password', path: '/reset-password' },
  { name: 'set-password', path: '/set-password#type=invite', isSignedIn: true },
  { name: 'missing-page', path: '/no/such/page' },

  { name: 'plants', path: '/plants', isSignedIn: true },
  { name: 'plants-getting-started', path: '/plants', isSignedIn: true, scenario: 'new' },
  { name: 'plant-page', path: '/plants/1', isSignedIn: true },
  { name: 'plant-page-without-sensor', path: '/plants/8', isSignedIn: true },
  { name: 'sensors', path: '/sensors', isSignedIn: true },
  { name: 'garden', path: '/garden', isSignedIn: true },
  { name: 'settings', path: '/settings', isSignedIn: true },
  {
    // Opens the fallback that takes a Telegram chat id typed by hand.
    name: 'settings-telegram-chat-id',
    path: '/settings',
    isSignedIn: true,
    openOnPage: (page, text) => page.getByRole('button', { name: text('settings.telegram.manualToggle') }).click(),
  },

  { name: 'add-plant', path: '/plants', isSignedIn: true, openOnPage: (page, text) => page.getByRole('button', { name: text('dashboard.addPlant') }).first().click() },
  { name: 'plant-edit', path: '/plants/1', isSignedIn: true, openOnPage: openPlantForm },
  { name: 'plant-photo', path: '/plants/1', isSignedIn: true, openOnPage: (page, text) => page.getByRole('button', { name: text('plantDetail.viewFullSizeAria', { name: 'Basilico' }) }).click() },
  {
    name: 'delete-plant',
    path: '/plants/1',
    isSignedIn: true,
    openOnPage: async (page, text) => {
      await openPlantForm(page, text);
      await page.getByRole('dialog').getByRole('button', { name: text('plantForm.deletePlant') }).click();
    },
  },
  { name: 'profile-photo', path: '/settings', isSignedIn: true, openOnPage: (page, text) => page.getByRole('button', { name: text('profile.avatar.viewAria') }).click() },
  { name: 'sensor-setup', path: '/sensors?register=1', isSignedIn: true },
  {
    name: 'sensor-setup-connect',
    path: '/sensors?register=1',
    isSignedIn: true,
    openOnPage: async (page, text) => {
      await page.getByRole('dialog').getByRole('button', { name: text('common.next') }).click();
      await page.getByRole('dialog').getByRole('button', { name: text('registrationWizard.connect.copy') }).waitFor();
    },
  },
  { name: 'calibration', path: '/sensors', isSignedIn: true, openOnPage: (page, text) => page.getByRole('row').nth(1).getByRole('button', { name: text('devicesTab.calibrateSensor') }).click() },
  {
    // Starts calibration and waits for the made-up sensor's third reading, which lands short of the water.
    name: 'calibration-reading',
    path: '/sensors',
    isSignedIn: true,
    openOnPage: async (page, text) => {
      await page.getByRole('row').nth(1).getByRole('button', { name: text('devicesTab.calibrateSensor') }).click();
      await page.getByRole('dialog').getByRole('button', { name: text('calibrationWizard.startCalibration') }).click();
      await page.getByRole('dialog').getByText(text('calibrationWizard.wet.tooDry')).waitFor({ timeout: 20000 });
    },
  },
  { name: 'edit-sensor', path: '/sensors?deviceId=10', isSignedIn: true },
  { name: 'delete-sensor', path: '/sensors', isSignedIn: true, openOnPage: (page, text) => page.getByRole('row').nth(1).getByRole('button', { name: text('devicesTab.deleteDevice') }).click() },

  { name: 'creature-profile', path: '/garden', isSignedIn: true, openOnPage: (page) => openFirstCreatureProfile(page) },
  { name: 'send-expedition', path: '/garden', isSignedIn: true, openOnPage: (page, text) => page.getByRole('button', { name: text('garden.openMap') }).first().click() },
  {
    name: 'expedition-team-picker',
    path: '/garden',
    isSignedIn: true,
    openOnPage: async (page, text) => {
      await page.getByRole('button', { name: text('garden.openMap') }).first().click();
      await page.getByRole('button', { name: text('common.next') }).click();
      await page.getByRole('button', { name: text('common.next') }).click();
      await page.locator('.expedition-planner__creature').first().click();
    },
  },
  {
    name: 'mission-help',
    path: '/garden',
    isSignedIn: true,
    openOnPage: async (page, text) => {
      await page.getByRole('button', { name: text('garden.openMap') }).first().click();
      await page.getByRole('button', { name: text('garden.openHelp') }).first().click();
    },
  },
  { name: 'expedition-journal', path: '/garden/journal', isSignedIn: true },
  { name: 'expedition-journal-older-story', path: '/garden/journal', isSignedIn: true, openOnPage: (page, text) => page.getByRole('button', { name: text('garden.journal.readWhole') }).first().click() },
  { name: 'expedition-return', path: '/garden', isSignedIn: true, scenario: 'expeditionReady' },
  { name: 'garden-item-left', path: '/garden', isSignedIn: true, openOnPage: (page) => focusGardenElementAtSide(page, 'left') },
  { name: 'garden-item-right', path: '/garden', isSignedIn: true, openOnPage: (page) => focusGardenElementAtSide(page, 'right') },

  { name: 'notifications', path: '/plants', isSignedIn: true, openOnPage: (page, text) => page.getByRole('button', { name: text('notifications.bellAria') }).click() },
  { name: 'user-menu', path: '/plants', isSignedIn: true, openOnPage: (page, text) => page.getByRole('button', { name: text('userMenu.accountMenuAria') }).click() },
  { name: 'sort-menu', path: '/plants', isSignedIn: true, openOnPage: (page, text) => page.getByRole('button', { name: text('plantFilter.sortAria') }).click() },
  { name: 'change-city', path: '/plants', isSignedIn: true, openOnPage: (page, text) => page.getByRole('button', { name: text('weather.changeCityAria') }).click() },
];
