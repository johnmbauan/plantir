// Checks that every page, dialog, menu and pop-up looks right on a phone, in English and Italian.
//
// It builds the app against a made-up Supabase address and opens each screen in Chrome at 320, 390
// and 430 px. Playwright answers every request itself: the built files come from disk and Supabase
// answers come from madeUpAccount.mjs, so nothing reaches the network or a real account.
//
// Usage: npm run check:screens -- [options]
// - --screens=plants,add-plant  checks only these screens (names are in screens.mjs)
// - --widths=390                checks only these widths
// - --languages=it              checks only these languages
// - --skip-build                reuses the last build
// - --screenshots=<folder>      saves a picture of each screen there
// Set SCREEN_CHECKS_CHROME to the path of a Chrome or Chromium to use instead of the installed Chrome.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { MADE_UP_USER, answerBackendRequest } from './madeUpAccount.mjs';
import * as measurements from './measurements.mjs';
import { SCREENS } from './screens.mjs';

const CHECKS_FOLDER = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_FOLDER = path.resolve(CHECKS_FOLDER, '../..');
const BUILD_FOLDER = path.join(os.tmpdir(), 'plantir-screen-checks');
const APP_ADDRESS = 'http://plantir.test';
const SUPABASE_ADDRESS = 'http://made-up-supabase.test';
export const SESSION_STORAGE_KEY = `sb-${new URL(SUPABASE_ADDRESS).hostname.split('.')[0]}-auth-token`;
const SCREEN_HEIGHT_BY_WIDTH = { 320: 568, 390: 844, 430: 932 };
const KEYBOARD_SHARE_OF_HEIGHT = 0.4;
const SCREENS_AT_ONCE = 6;
const CONTENT_TYPE_BY_EXTENSION = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.ico': 'image/x-icon',
};

/** Builds the app so that it talks to the made-up Supabase address and never reads the real .env file. */
async function buildAppAgainstMadeUpBackend() {
  process.env.VITE_SUPABASE_URL = SUPABASE_ADDRESS;
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'made-up-key';
  await build({
    root: PROJECT_FOLDER,
    configFile: path.join(PROJECT_FOLDER, 'vite.config.js'),
    envDir: CHECKS_FOLDER,
    logLevel: 'warn',
    build: { outDir: BUILD_FOLDER, emptyOutDir: true },
  });
}

/** Reads the app's words in both languages, to find buttons by the text the app shows. */
export function readTranslations() {
  return Object.fromEntries(['en', 'it'].map((language) => [
    language,
    JSON.parse(fs.readFileSync(path.join(PROJECT_FOLDER, `src/i18n/locales/${language}.json`), 'utf8')),
  ]));
}

/** Builds a helper that gives the text for a key in one language, with its {{values}} filled in. */
export function createTextHelper(translations, language) {
  return (key, values = {}) => {
    const template = key.split('.').reduce((section, part) => section?.[part], translations[language]);
    if (typeof template !== 'string') throw new Error(`no ${language} text for ${key}`);
    return template.replace(/{{\s*(\w+)\s*}}/g, (_, name) => String(values[name] ?? ''));
  };
}

/** Builds a signed-in session for the made-up person, as Supabase keeps it in the browser. */
export function buildSession() {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const expiresAt = Math.floor(Date.now() / 1000) + 86400;
  return {
    access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: MADE_UP_USER.id, exp: expiresAt, role: 'authenticated' })}.made-up`,
    refresh_token: 'made-up',
    token_type: 'bearer',
    expires_in: 86400,
    expires_at: expiresAt,
    user: MADE_UP_USER,
  };
}

/** Builds a three-day forecast starting today, as the weather service returns it. */
export function buildForecast() {
  const getDate = (daysFromToday) => {
    const date = new Date(Date.now() + daysFromToday * 864e5);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };
  return { daily: { time: [0, 1, 2].map(getDate), temperature_2m_max: [8, 6, 9], temperature_2m_min: [1, 2, 3], weather_code: [2, 61, 0] } };
}

/**
 * Answers every request of a browser page: the app from the build folder, Supabase from the made-up
 * account and the weather from a fixed forecast. Anything else is refused, so nothing leaves the computer.
 */
async function answerAllRequests(context, scenario, language) {
  const corsHeaders = {
    'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*',
  };
  await context.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === APP_ADDRESS) {
      const filePath = path.join(BUILD_FOLDER, decodeURIComponent(url.pathname));
      const isFile = filePath.startsWith(BUILD_FOLDER) && fs.existsSync(filePath) && fs.statSync(filePath).isFile();
      const servedPath = isFile ? filePath : path.join(BUILD_FOLDER, 'index.html');
      return route.fulfill({ body: fs.readFileSync(servedPath), contentType: CONTENT_TYPE_BY_EXTENSION[path.extname(servedPath)] ?? 'application/octet-stream' });
    }
    if (url.origin === SUPABASE_ADDRESS) {
      const answer = answerBackendRequest({
        scenario, language, method: request.method(), url: request.url(),
        wantsOneRow: (request.headers().accept ?? '').includes('pgrst.object'),
      });
      return route.fulfill({ status: answer.status, headers: corsHeaders, contentType: 'application/json', body: JSON.stringify(answer.body) });
    }
    if (url.hostname === 'api.open-meteo.com') return route.fulfill({ json: buildForecast() });
    if (url.hostname === 'geocoding-api.open-meteo.com') {
      return route.fulfill({ json: { results: [{ id: 1, name: 'Bologna', latitude: 44.49, longitude: 11.34, country: 'Italy', admin1: 'Emilia-Romagna' }] } });
    }
    return route.abort();
  });
}

/** Opens one screen at one width and language, measures it, and returns its problems by check. */
async function checkScreen(browser, screen, width, language, translations, screenshotFolder) {
  const height = SCREEN_HEIGHT_BY_WIDTH[width] ?? 844;
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: true, hasTouch: true, locale: language === 'it' ? 'it-IT' : 'en-US', reducedMotion: 'reduce',
  });
  const pageErrors = [];
  try {
    await answerAllRequests(context, screen.scenario ?? 'full', language);
    if (screen.isSignedIn) {
      await context.addInitScript(([key, session]) => localStorage.setItem(key, JSON.stringify(session)), [SESSION_STORAGE_KEY, buildSession()]);
    }
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error' && !/WebSocket|realtime|ERR_FAILED/i.test(message.text())) pageErrors.push(message.text().slice(0, 160));
    });
    await page.goto(APP_ADDRESS + screen.path);
    await page.addStyleTag({ content: '.mantine-Notifications-root { display: none !important; }' });
    await page.waitForFunction(() => document.fonts.status === 'loaded' && !document.querySelector('[aria-busy=true]'));
    await page.waitForTimeout(600);
    if (screen.openOnPage) {
      await screen.openOnPage(page, createTextHelper(translations, language));
      await page.waitForTimeout(500);
    }
    if (screenshotFolder) {
      fs.mkdirSync(screenshotFolder, { recursive: true });
      await page.screenshot({ path: path.join(screenshotFolder, `${screen.name}-${width}-${language}.png`) });
    }
    const screenSize = { width, height };
    const problemsByCheck = {
      'scrolls sideways': await page.evaluate(measurements.findSidewaysScrolling, screenSize),
      'cut off': await page.evaluate(measurements.findCutOffText, screenSize),
      'text size or typeface': await page.evaluate(measurements.findTextOffTheScale),
      'pop-up outside the screen': await page.evaluate(measurements.findPopupsOutsideScreen, screenSize),
      'dialog part out of view': await page.evaluate(measurements.findDialogPartsOutOfView, screenSize),
      'behind the bottom bar': await page.evaluate(measurements.findContentBehindBottomBar),
      'touch target under 44 px': await page.evaluate(measurements.findSmallTouchTargets, screenSize),
    };
    const heightWithKeyboard = Math.round(height * (1 - KEYBOARD_SHARE_OF_HEIGHT));
    await page.setViewportSize({ width, height: heightWithKeyboard });
    await page.waitForTimeout(200);
    problemsByCheck['covered by the keyboard'] = await page.evaluate(measurements.findPartsUnderKeyboard, { width, height: heightWithKeyboard });
    problemsByCheck['page error'] = [...new Set(pageErrors)];
    return problemsByCheck;
  } catch (error) {
    return { 'could not open': [error.message.split('\n')[0]], 'page error': [...new Set(pageErrors)] };
  } finally {
    await context.close();
  }
}

/** Runs the checks, prints each problem with the screens that have it, and fails when there is one. */
async function runScreenChecks() {
  const { values: options } = parseArgs({
    options: {
      screens: { type: 'string' },
      widths: { type: 'string', default: '320,390,430' },
      languages: { type: 'string', default: 'en,it' },
      'skip-build': { type: 'boolean', default: false },
      screenshots: { type: 'string' },
    },
  });
  const startedAt = Date.now();
  const screenNames = options.screens?.split(',');
  const unknownNames = screenNames?.filter((name) => !SCREENS.some((screen) => screen.name === name)) ?? [];
  if (unknownNames.length) throw new Error(`no screen called ${unknownNames.join(', ')}`);
  if (!options['skip-build'] || !fs.existsSync(path.join(BUILD_FOLDER, 'index.html'))) await buildAppAgainstMadeUpBackend();

  const translations = readTranslations();
  const browser = await chromium.launch(process.env.SCREEN_CHECKS_CHROME
    ? { executablePath: process.env.SCREEN_CHECKS_CHROME }
    : { channel: 'chrome' });
  const jobs = [];
  for (const screen of SCREENS.filter((candidate) => !screenNames || screenNames.includes(candidate.name))) {
    for (const width of options.widths.split(',').map(Number)) {
      for (const language of options.languages.split(',')) jobs.push({ screen, width, language });
    }
  }

  const screensByProblem = new Map();
  let nextJob = 0;
  await Promise.all(Array.from({ length: SCREENS_AT_ONCE }, async () => {
    while (nextJob < jobs.length) {
      const { screen, width, language } = jobs[nextJob++];
      const problemsByCheck = await checkScreen(browser, screen, width, language, translations, options.screenshots);
      for (const [check, problems] of Object.entries(problemsByCheck)) {
        for (const problem of problems) {
          const key = `${check}: ${problem}`;
          if (!screensByProblem.has(key)) screensByProblem.set(key, []);
          screensByProblem.get(key).push(`${screen.name} ${width} ${language}`);
        }
      }
    }
  }));
  await browser.close();

  for (const [problem, screens] of [...screensByProblem].sort(([first], [second]) => first.localeCompare(second))) {
    const shown = screens.sort().slice(0, 4).join(', ');
    console.log(`${problem}\n    on ${shown}${screens.length > 4 ? ` and ${screens.length - 4} more` : ''}`);
  }
  const seconds = Math.round((Date.now() - startedAt) / 1000);
  console.log(`\nChecked ${jobs.length} screens in ${seconds} s: ${screensByProblem.size === 0 ? 'no problems' : `${screensByProblem.size} problems`}.`);
  process.exitCode = screensByProblem.size === 0 ? 0 : 1;
}

// Runs only when started as a program, so that tests can import the helpers above.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await runScreenChecks();
