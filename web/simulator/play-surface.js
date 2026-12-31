// SPDX-License-Identifier: GPL-3.0-only
// Keep native editing, scrolling, touchend (audio unlock) and clicks intact.
for (const type of ['selectstart', 'contextmenu', 'dragstart']) {
  document.addEventListener(type, event => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    if (!target || target.isContentEditable || target.closest('input:not([type="range"]), textarea, select, a')) return;
    if (target.closest('.instrument, #keys, #pads, #parts, #slots, #stSheet, .scope, button')) event.preventDefault();
  }, true);
}
