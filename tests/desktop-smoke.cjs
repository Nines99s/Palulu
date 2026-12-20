// Run after npm run build. No external requests or access to the user's favorites.
const { app, BrowserWindow } = require('electron');
const { join } = require('node:path');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');

app.setPath('userData', mkdtempSync(join(tmpdir(), 'palulu-smoke-')));
app.disableHardwareAcceleration();
const timeout = setTimeout(() => app.exit(1), 50000);

async function smoke(version) {
  const find = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  async function waitFor(check, title) {
    for (let n = 0; n < 100; n++) {
      if (check()) return;
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
    throw new Error('Not found: ' + title + ' | ' + document.body.innerText.slice(0, 450));
  }
  const choose = async (i, name) => {
    all('.pal-combobox-toggle')[i].click();
    const option = () => all('.pal-combobox-option').find((el) => el.textContent.includes(name));
    await waitFor(option, name);
    option().click();
    await waitFor(() => !find('.pal-combobox-list'), 'selection');
  };
  await waitFor(() => find('.home-card-breeding'), 'home');
  find('.home-card-breeding').click();
  await waitFor(() => find('.pal-combobox-input'), 'breeding');
  await choose(0, '暗巫猫');
  await choose(1, '焰巫狐');
  await waitFor(() => all('.result-card').length === 2, 'both outcomes');
  for (const [sex, child] of [['Male', '幽巫狐'], ['Female', '炽巫猫']]) {
    const select = find('.breed-outcomes select');
    select.value = sex;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await waitFor(() => all('.result-card').length === 1 && find('.result-card').innerText.includes(child), child);
    find('.result-card .favorite-btn').click();
    await waitFor(() => find('.result-card .favorite-btn.active'), 'favorite ' + child);
  }
  find('.favorites-sidebar-btn').click();
  await waitFor(() => all('.restore-query').length === 2, 'recheck favorites');
  find('.restore-query').click();
  await waitFor(() => !find('.drawer-panel') && all('.result-card').length === 1 && find('.breed-outcomes select')?.value === 'Female' && find('.result-card')?.innerText.includes('炽巫猫'), 'restore favorite');
  const tab = (text) => all('.mode-tabs button').find((el) => el.textContent.includes(text)).click();
  tab('链路查询');
  await waitFor(() => find('.chain-owned-section'), 'chain controls');
  await choose(0, '棉悠悠');
  await choose(1, '热浪鸭');
  const addOwned = async (name) => {
    const input = find('.owned-picker input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, name);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const pick = () => all('.owned-picker .pal-combobox-option').find((el) => el.textContent.includes(name));
    await waitFor(pick, name);
    pick().click();
    await waitFor(() => find('.owned-tags')?.textContent.includes(name), 'owned ' + name);
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  };
  await addOwned('新叶猿');
  all('input[name=chain-ownership-filter]')[1].click();
  await waitFor(() => find('.chain-result .no-result')?.textContent.includes('融焰娘'), 'minimum missing');
  find('.chain-result .chain-action').click();
  await waitFor(() => find('.chain-recommendation')?.textContent.includes('需补 1 种'), 'repair route');
  await addOwned('融焰娘');
  all('input[name=chain-ownership-filter]')[1].click();
  await waitFor(() => find('.chain-recommendation')?.textContent.includes('材料物种已齐'), 'inventory update');
  await waitFor(() => all('.chain-card:first-child .chain-step').length === 2, 'two-step route');
  all('input[name=chain-order]')[1].click();
  await waitFor(() => find('.chain-recommendation')?.textContent.includes('最少步骤'), 'order');
  tab('配种树');
  await waitFor(() => find('.tree-build-btn'), 'tree');
  find('.tree-build-btn').click();
  await waitFor(() => find('.breed-tree-viewport') && find('.tree-chain-picker-label')?.textContent.includes('2 条'), 'tree inventory');
  tab('链路查询');
  await waitFor(() => all('.owned-tag').length === 2 && find('.chain-recommendation')?.textContent.includes('最少步骤'), 'chain preferences');
  find('.owned-picker-clear').click();
  await waitFor(() => !find('.owned-tags'), 'clear inventory');
  find('.header-back-btn').click();
  await waitFor(() => find('.home-card-wiki'), 'return');
  find('.home-card-wiki').click();
  await waitFor(() => find('.wiki-work-filter-chips .work-deforest'), 'work filter');
  find('.wiki-work-filter-chips .work-deforest').click();
  await waitFor(() => all('.wiki-work-row').length === 64, '64 loggers');
  tab('配种机制');
  await waitFor(() => find('.wiki-intro')?.textContent.includes(version), 'release version');
  find('.wiki-intro summary').click();
  await waitFor(() => find('.wiki-intro details[open]')?.innerText.includes('PalDB'), 'data sources');
  find('.wiki-article summary').click();
  await waitFor(() => find('.wiki-article details[open]')?.innerText.includes('百合女王'), 'same species only');
  find('.header-back-btn').click();
  await waitFor(() => find('.home-card-map'), 'map link');
  find('.home-card-map').click();
  await waitFor(() => find('.poi-list summary') && find('.tile-retry'), 'offline map fallback');
  find('.tile-retry').click();
  find('.poi-list summary').click();
  await waitFor(() => find('.poi-row input')?.checked, 'migrated marker');
  find('.poi-row input').click();
  await waitFor(() => !find('.poi-row input')?.checked, 'toggle marker');
  find('.coord-jump input[name=x]').value = 111;
  find('.coord-jump input[name=y]').value = 134;
  find('.coord-jump button').click();
  await waitFor(() => find('.map-pin')?.innerText.includes('111, 134'), 'jump to coordinates');
  find('.backup-panel summary').click();
  const picker = find('.backup-panel input[type=file]');
  const files = new DataTransfer();
  files.items.add(new File([JSON.stringify({ schema: 1, favorites: [], collected: ['journal-0','unknown'] })], 'test.json'));
  picker.files = files.files;
  picker.dispatchEvent(new Event('change', { bubbles: true }));
  await waitFor(() => find('.import-preview')?.innerText.includes('未匹配 1'), 'preview unknowns');
  const saved = () => JSON.parse(localStorage.getItem('palu-personal-v2')).profile;
  if (saved().collected.length) throw Error('Wrote data before confirmation');
  find('.import-preview button').click();
  await waitFor(() => saved().collected.length === 1 && saved().pending.length === 1, 'merged');
  const action = (title) => all('.backup-panel button').find((b) => b.innerText === title);
  await waitFor(() => action('恢复快照'), 'snapshot');
  action('恢复快照').click();
  await waitFor(() => action('确认恢复'), 'restore confirmation');
  action('确认恢复').click();
  await waitFor(() => saved().collected.length === 0 && saved().favorites.length === 2, 'restore');
  if (localStorage.getItem('palu-map-collected-v1') !== '["effigy-0"]') throw Error('v1 altered');
  return 'PASS offline desktop: map migration, jump, import, undo, favorite restore, 2 conditional outcomes, both selections, favorites, missing mates, stock, order, tree, 64 loggers, release evidence';
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: {
    partition: 'smoke', contextIsolation: true, nodeIntegration: false, backgroundThrottling: false,
  } });
  win.webContents.session.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] },
    (_details, callback) => callback({ cancel: true }));
  await win.loadFile(join(__dirname, '..', 'dist', 'index.html'));
  await win.webContents.executeJavaScript(`localStorage.setItem("palu-map-collected-v1",'["effigy-0"]')`);
  await win.loadFile(join(__dirname, '..', 'dist', 'index.html'));
  const version = require('../scripts/sources/data-lock.json').dataVersion;
  console.log(await win.webContents.executeJavaScript('(' + smoke.toString() + ')(' + JSON.stringify(version) + ')'));
  clearTimeout(timeout);
  app.exit(0);
}).catch((error) => {
  console.error(error);
  app.exit(1);
});
