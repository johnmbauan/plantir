// Measures one screen as it is shown in the browser. Each function runs inside the page through
// page.evaluate, so it may use only browser APIs and its own arguments, never anything else in this
// file. Each returns a list of problems in plain words; an empty list means the screen passes.
//
// Every function gets the size of the phone's screen. The browser's own window size is not used:
// on a phone, a page that is too wide makes the browser widen its window to fit, which hides the
// very problem being looked for.

/** Finds sideways scrolling of the page, and of anything inside it. */
export function findSidewaysScrolling({ width }) {
  const problems = [];
  const pageWidth = document.documentElement.scrollWidth;
  if (pageWidth > width + 1) problems.push(`the page is ${pageWidth - width} px wider than the screen`);
  for (const element of document.querySelectorAll('body *')) {
    const style = getComputedStyle(element);
    if (!['auto', 'scroll'].includes(style.overflowX)) continue;
    if (element.closest('.garden-scene')) continue;
    if (element.scrollWidth > element.clientWidth + 1 && element.clientWidth > 0) {
      const name = element.getAttribute('aria-label') || [...element.classList].find((className) => !className.startsWith('m_')) || element.tagName;
      problems.push(`"${name}" scrolls sideways by ${element.scrollWidth - element.clientWidth} px`);
    }
  }
  return problems;
}

/**
 * Finds text that goes past the edge of the screen, text that a box cuts off without an ellipsis,
 * and hints in empty fields that are longer than the field.
 * Text hidden on purpose, for screen readers only, is left out.
 */
export function findCutOffText({ width }) {
  const problems = new Set();
  const isHiddenOnPurpose = (element) => {
    for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
      const style = getComputedStyle(ancestor);
      if (style.clip !== 'auto' || style.clipPath !== 'none' || style.visibility === 'hidden' || style.opacity === '0') return true;
      if (ancestor.matches('[aria-hidden=true], .garden-scene, style, script')) return true;
    }
    return false;
  };
  const range = document.createRange();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent.trim();
    if (!text) continue;
    range.selectNodeContents(walker.currentNode);
    const textBox = range.getBoundingClientRect();
    if (textBox.width < 1 || textBox.height < 1) continue;
    const element = walker.currentNode.parentElement;
    if (isHiddenOnPurpose(element)) continue;
    if (textBox.right > width + 1 || textBox.left < -1) {
      problems.add(`"${text.slice(0, 40)}" goes past the edge of the screen`);
      continue;
    }
    for (let ancestor = element; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
      const style = getComputedStyle(ancestor);
      if (style.overflowX === 'visible') continue;
      // A box that scrolls is the sideways check's business.
      if (['auto', 'scroll'].includes(style.overflowX)) break;
      const clipBox = ancestor.getBoundingClientRect();
      const isCut = textBox.right > clipBox.right + 1 || textBox.left < clipBox.left - 1;
      if (isCut && style.textOverflow !== 'ellipsis') problems.add(`"${text.slice(0, 40)}" is cut off`);
      break;
    }
  }
  const measuringContext = document.createElement('canvas').getContext('2d');
  for (const field of document.querySelectorAll('input[placeholder]')) {
    if (field.value || field.getBoundingClientRect().width < 2 || isHiddenOnPurpose(field)) continue;
    const style = getComputedStyle(field);
    measuringContext.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const roomForText = field.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    if (measuringContext.measureText(field.placeholder).width > roomForText + 1) problems.add(`the hint "${field.placeholder}" is cut off`);
  }
  return [...problems];
}

/**
 * Finds controls in the top dialog, menu or page that are smaller than 44 px to a finger.
 * A control passes when a 44 px square centred on it, kept inside the screen, still reaches the
 * control, its label, its field, or the larger clickable area around it, such as a plant's card.
 * That area is the outermost element whose pointer cursor the control inherits.
 */
export function findSmallTouchTargets({ width }) {
  const layers = [...document.querySelectorAll('[role=dialog], [role=menu]')]
    .filter((layer) => layer.getBoundingClientRect().height > 5);
  const topLayer = layers.at(-1) ?? document;
  const selector = 'button, a[href], [role=button], [role=menuitem], [role=tab], [role=option], input:not([type=hidden]):not([type=file]), label.mantine-SegmentedControl-label';
  const problems = new Set();
  for (const control of topLayer.querySelectorAll(selector)) {
    const style = getComputedStyle(control);
    if (style.visibility === 'hidden' || style.opacity === '0' || style.pointerEvents === 'none' || control.disabled) continue;
    if (control.closest('.garden-scene')) continue;
    if (control.matches('input[type=radio], input[type=checkbox]') && control.closest('.mantine-SegmentedControl-root, .mantine-Switch-root')) continue;
    const isLinkInSentence = control.tagName === 'A' && style.display === 'inline'
      && control.parentElement.textContent.trim().length > control.textContent.trim().length + 3;
    if (isLinkInSentence) continue;
    control.scrollIntoView({ block: 'center' });
    const box = control.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) continue;
    if (box.width >= 43.5 && box.height >= 43.5) continue;
    let clickableArea = control;
    while (clickableArea.parentElement && getComputedStyle(clickableArea.parentElement).cursor === 'pointer') {
      clickableArea = clickableArea.parentElement;
    }
    const centreX = box.left + box.width / 2;
    const centreY = box.top + box.height / 2;
    const isReachedFromEverySide = [[0, -21], [0, 21], [-21, 0], [21, 0]].every(([offsetX, offsetY]) => {
      const x = Math.min(width - 1, Math.max(0, centreX + offsetX));
      const hit = document.elementFromPoint(x, centreY + offsetY);
      if (!hit) return false;
      if (clickableArea.contains(hit)) return true;
      if (control.labels && [...control.labels].some((label) => label.contains(hit))) return true;
      return control.matches('input') && Boolean(hit.closest('.mantine-Input-wrapper')?.contains(control));
    });
    if (!isReachedFromEverySide) {
      const name = (control.getAttribute('aria-label') || control.textContent || control.className || control.type).trim().slice(0, 30);
      problems.add(`"${name}" is ${Math.round(box.width)} by ${Math.round(box.height)} px`);
    }
  }
  scrollTo(0, 0);
  return [...problems];
}

/**
 * Finds visible text that is not one of the six sizes, or not in the app's two typefaces.
 * Pictures made of characters, such as an emoji with role="img", are not text. Codes to copy may
 * use a monospace typeface.
 */
export function findTextOffTheScale() {
  const sizes = [14, 16, 18, 21, 28, 40];
  const problems = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent.trim();
    const element = walker.currentNode.parentElement;
    if (!text || element.closest('style, script, [role=img], [aria-hidden=true], .garden-scene, .mantine-Avatar-placeholder')) continue;
    const box = element.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    const style = getComputedStyle(element);
    const size = parseFloat(style.fontSize);
    if (!sizes.some((allowed) => Math.abs(allowed - size) < 0.3)) {
      problems.add(`"${text.slice(0, 24)}" is ${size} px`);
    }
    if (!/Aleo|Atkinson/.test(style.fontFamily.split(',')[0]) && !element.closest('code, pre, kbd, samp')) {
      problems.add(`"${text.slice(0, 24)}" uses ${style.fontFamily.split(',')[0]}`);
    }
  }
  return [...problems];
}

/** Finds the end of the page hidden behind the bottom bar, and bar labels that wrap. */
export function findContentBehindBottomBar() {
  const bar = document.querySelector('.main-navigation');
  if (!bar || getComputedStyle(bar).position !== 'fixed') return [];
  const problems = [];
  for (const label of bar.querySelectorAll('span')) {
    if (label.getClientRects().length > 1 || label.offsetHeight > 34) problems.push(`the bar label "${label.textContent}" wraps`);
  }
  scrollTo(0, document.documentElement.scrollHeight);
  const barTop = bar.getBoundingClientRect().top;
  const main = document.querySelector('.app-main');
  const lowestBottom = Math.max(...[...(main?.querySelectorAll('*') ?? [])].map((element) => element.getBoundingClientRect().bottom));
  if (lowestBottom > barTop + 1) problems.push(`the bottom bar hides the last ${Math.round(lowestBottom - barTop)} px of the page`);
  scrollTo(0, 0);
  return problems;
}

/**
 * Finds a dialog whose title, close button or main button leaves the screen while it scrolls.
 * The main button is the last filled button. The dialog is checked scrolled to the top and to the end.
 */
export function findDialogPartsOutOfView({ height }) {
  const dialogs = [...document.querySelectorAll('[role=dialog]')].filter((dialog) => dialog.getBoundingClientRect().height > 5);
  const dialog = dialogs.at(-1);
  if (!dialog) return [];
  const scroller = [dialog, ...dialog.querySelectorAll('*'), dialog.parentElement]
    .find((element) => element && ['auto', 'scroll'].includes(getComputedStyle(element).overflowY) && element.scrollHeight > element.clientHeight + 1);
  const parts = {
    title: dialog.querySelector('.mantine-Modal-title, h2'),
    'close button': dialog.querySelector('.mantine-Modal-close, .mantine-CloseButton-root'),
    'main button': [...dialog.querySelectorAll('button[data-variant=filled]')].at(-1),
  };
  const problems = [];
  const positions = scroller ? [['at the top', 0], ['at the end', scroller.scrollHeight]] : [['', 0]];
  for (const [position, scrollTop] of positions) {
    if (scroller) scroller.scrollTop = scrollTop;
    for (const [name, part] of Object.entries(parts)) {
      if (!part) continue;
      const box = part.getBoundingClientRect();
      if (box.top < -1 || box.bottom > height + 1) problems.push(`the ${name} is out of view ${position}`.trim());
    }
  }
  if (scroller) scroller.scrollTop = 0;
  return problems;
}

/** Finds menus, lists and pop-ups that open partly outside the screen. */
export function findPopupsOutsideScreen({ width, height }) {
  const problems = [];
  for (const popup of document.querySelectorAll('[role=menu], [role=listbox], [role=tooltip], .mantine-Popover-dropdown')) {
    const box = popup.getBoundingClientRect();
    if (box.width < 2 || box.height < 2 || getComputedStyle(popup).visibility === 'hidden') continue;
    if (box.left < -1 || box.right > width + 1 || box.top < -1 || box.bottom > height + 1) {
      const name = popup.getAttribute('aria-label') || popup.getAttribute('role') || 'pop-up';
      problems.push(`the ${name} opens outside the screen (${Math.round(box.left)}, ${Math.round(box.top)}, ${Math.round(box.right)}, ${Math.round(box.bottom)})`);
    }
  }
  return problems;
}

/**
 * Focuses the first text field of the top dialog, as the browser does when the keyboard opens, and
 * finds whether the field or the main button is out of view. The height given is what the keyboard
 * leaves of the screen.
 */
export function findPartsUnderKeyboard({ height }) {
  const dialogs = [...document.querySelectorAll('[role=dialog]')].filter((dialog) => dialog.getBoundingClientRect().height > 5);
  const dialog = dialogs.at(-1);
  const field = dialog?.querySelector('input[type=text], input[type=email], input[type=password], input[type=search], input:not([type]), textarea');
  if (!field) return [];
  field.focus();
  field.scrollIntoView({ block: 'nearest' });
  const problems = [];
  const fieldBox = field.getBoundingClientRect();
  if (fieldBox.top < -1 || fieldBox.bottom > height + 1) problems.push('the keyboard covers the field being typed in');
  const mainButton = [...dialog.querySelectorAll('button[data-variant=filled]')].at(-1);
  if (mainButton) {
    const buttonBox = mainButton.getBoundingClientRect();
    if (buttonBox.top < -1 || buttonBox.bottom > height + 1) problems.push(`the keyboard covers "${mainButton.textContent.trim()}"`);
  }
  return problems;
}
