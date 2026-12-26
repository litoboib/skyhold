// The game's pages beside the Town: which part of the page each one fills, which of the top bar's
// buttons lights for it, and who fills it. Each page's own file says so as it loads:
// `page('lodge', 'lodge', 'tt', el => ...)`; js/ui.js (tabs) only looks up the page that is open
// (UI.tab). So a new page is one file, its own. This file imports nothing, so any file may add its
// page while it loads.

/** @type {Record<string, { id: string, top: string, show: (el: HTMLElement) => void }>} */
export const PAGES = {};
/**
 * The page shown while UI.tab is `tab`.
 * @param {string} tab @param {string} id the element it fills (hidden while another page is open)
 * @param {'tt' | 'tu' | 'ts' | ''} top the top bar's button that is lit with it: Town, Champions, Store
 * @param {(el: HTMLElement) => void} show fills the element and binds its buttons
 */
export function page(tab, id, top, show) {
  if (PAGES[tab]) throw new Error(tab + ' twice');
  PAGES[tab] = { id, top, show };
}
