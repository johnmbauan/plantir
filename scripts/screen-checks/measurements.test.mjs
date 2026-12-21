// Runs each measurement in Chrome on small made-up pages, one with the problem and one without.
// Measurements need a real browser to lay pages out, so these tests are skipped where Chrome is missing.
import { afterAll, beforeEach, describe, it, expect } from 'vitest';
import { chromium } from 'playwright-core';
import * as measurements from './measurements.mjs';

const SCREEN = { width: 320, height: 568 };
const browser = await chromium.launch(process.env.SCREEN_CHECKS_CHROME
  ? { executablePath: process.env.SCREEN_CHECKS_CHROME }
  : { channel: 'chrome' }).catch(() => null);

describe.skipIf(!browser)('measurements', () => {
  let page;

  beforeEach(async () => {
    const context = await browser.newContext({ viewport: SCREEN, isMobile: true, hasTouch: true });
    page = await context.newPage();
  });

  afterAll(async () => {
    await browser?.close();
  });

  /** Shows a phone-sized page with the given body and runs one measurement on it. */
  async function measure(measurement, body, screen = SCREEN) {
    await page.setViewportSize(screen);
    await page.setContent(`<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0">${body}</body></html>`);
    return page.evaluate(measurement, screen);
  }

  it('finds a page wider than the screen, and a box that scrolls sideways', async () => {
    expect(await measure(measurements.findSidewaysScrolling, '<div style="width:400px">wide</div>')).toEqual(['the page is 80 px wider than the screen']);
    expect(await measure(measurements.findSidewaysScrolling, '<div aria-label="Sensors" style="width:100px;overflow-x:auto"><div style="width:300px">row</div></div>'))
      .toEqual(['"Sensors" scrolls sideways by 200 px']);
    expect(await measure(measurements.findSidewaysScrolling, '<div style="width:300px">fits</div>')).toEqual([]);
  });

  it('finds text a box cuts off, unless it ends in an ellipsis or is hidden for screen readers only', async () => {
    const box = 'width:60px;overflow:hidden;white-space:nowrap';
    expect(await measure(measurements.findCutOffText, `<div style="${box}">Aggiungi pianta</div>`)).toEqual(['"Aggiungi pianta" is cut off']);
    expect(await measure(measurements.findCutOffText, `<div style="${box};text-overflow:ellipsis">Aggiungi pianta</div>`)).toEqual([]);
    expect(await measure(measurements.findCutOffText, `<div style="${box};position:absolute;clip:rect(0 0 0 0)">Aggiungi pianta</div>`)).toEqual([]);
  });

  it('finds text past the edge of the screen, and a hint longer than its field', async () => {
    expect(await measure(measurements.findCutOffText, '<span style="position:absolute;left:300px;white-space:nowrap">Segna tutte come lette</span>'))
      .toEqual(['"Segna tutte come lette" goes past the edge of the screen']);
    expect(await measure(measurements.findCutOffText, '<input style="width:80px;font-size:16px" placeholder="Cerca una città per vedere le previsioni">'))
      .toEqual(['the hint "Cerca una città per vedere le previsioni" is cut off']);
  });

  it('finds a control under 44 px, but not one inside a larger clickable card', async () => {
    expect(await measure(measurements.findSmallTouchTargets, '<button aria-label="Clear" style="width:20px;height:20px;margin:50px"></button>'))
      .toEqual(['"Clear" is 20 by 20 px']);
    expect(await measure(measurements.findSmallTouchTargets, '<div style="cursor:pointer;padding:30px"><button style="height:20px">Basilico</button></div>'))
      .toEqual([]);
  });

  it('finds text off the six sizes or outside the two typefaces, but allows a monospace code', async () => {
    const appFont = "'Atkinson Hyperlegible Next'";
    expect(await measure(measurements.findTextOffTheScale, `<p style="font:13px ${appFont}">small</p>`)).toEqual(['"small" is 13 px']);
    expect(await measure(measurements.findTextOffTheScale, '<p style="font:16px Arial">other</p>')).toEqual(['"other" uses Arial']);
    expect(await measure(measurements.findTextOffTheScale, `<p style="font:16px ${appFont}">fine</p><pre style="font:14px monospace">PLT1.abc</pre>`)).toEqual([]);
  });

  it('finds the end of the page hidden behind the bottom bar', async () => {
    const bar = '<nav class="main-navigation" style="position:fixed;bottom:0;left:0;right:0;height:60px"><span>Plants</span></nav>';
    expect(await measure(measurements.findContentBehindBottomBar, `${bar}<main class="app-main"><div style="height:2000px"></div></main>`))
      .toEqual(['the bottom bar hides the last 60 px of the page']);
    expect(await measure(measurements.findContentBehindBottomBar, `${bar}<main class="app-main" style="padding-bottom:60px"><div style="height:2000px"></div></main>`))
      .toEqual([]);
  });

  it('finds a dialog whose title and main button scroll out of view, but not one that keeps them in place', async () => {
    const dialog = (part) => `<div role="dialog" style="position:fixed;inset:0;overflow:auto">${part('top')}<div style="height:2000px"></div>${part('bottom')}</div>`;
    const scrolling = dialog((side) => (side === 'top' ? '<h2>Edit sensor</h2>' : '<button data-variant="filled">Save</button>'));
    const sticky = dialog((side) => (side === 'top'
      ? '<h2 style="position:sticky;top:0;margin:0">Edit sensor</h2>'
      : '<button data-variant="filled" style="position:sticky;bottom:0">Save</button>'));

    expect(await measure(measurements.findDialogPartsOutOfView, scrolling)).toEqual(['the main button is out of view at the top', 'the title is out of view at the end']);
    expect(await measure(measurements.findDialogPartsOutOfView, sticky)).toEqual([]);
  });

  it('finds a menu that opens partly outside the screen', async () => {
    expect(await measure(measurements.findPopupsOutsideScreen, '<div role="menu" style="position:fixed;left:200px;top:10px;width:200px;height:50px"></div>'))
      .toEqual(['the menu opens outside the screen (200, 10, 400, 60)']);
    expect(await measure(measurements.findPopupsOutsideScreen, '<div role="menu" style="position:fixed;left:10px;top:10px;width:200px;height:50px"></div>'))
      .toEqual([]);
  });

  it('finds the main button covered by the keyboard, unless it stays at the bottom of the dialog', async () => {
    const shortScreen = { width: 320, height: 300 };
    const dialog = (buttonStyle) => `<div role="dialog" style="position:fixed;inset:0;overflow:auto"><input type="text"><div style="height:600px"></div><button data-variant="filled" style="${buttonStyle}">Save</button></div>`;

    expect(await measure(measurements.findPartsUnderKeyboard, dialog(''), shortScreen)).toEqual(['the keyboard covers "Save"']);
    expect(await measure(measurements.findPartsUnderKeyboard, dialog('position:sticky;bottom:0'), shortScreen)).toEqual([]);
  });
});
