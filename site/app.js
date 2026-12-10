import { startBackdrop } from './backdrop.js';

const base = new URL('./', location.href);
const home = document.querySelector('#home');
const detail = document.querySelector('#detail');
const missing = document.querySelector('#not-found');
const list = document.querySelector('#tool-list');
const catalogStatus = document.querySelector('#catalog-status');
const retryCatalog = document.querySelector('#retry-catalog');
const region = document.querySelector('#frame-region');
const frameStatus = document.querySelector('#frame-status');
const retryTool = document.querySelector('#retry-tool');
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// 侧边栏分类。工具在 tool.json 里用可选的 category 归类，未填写时归入“工具”。
const views = { all: 'All', tool: 'Tools', inspiration: 'Inspiration', idea: 'Ideas' };
// 文件缩略图的形状按目录顺序循环，让网格有横、竖、方的错落；封面居中裁切
const narrow = matchMedia('(max-width: 760px)');
let catalog = [];
// 页眉下的小说明：指到或聚焦邮票时展开对应工具的名称与说明，离开后收起。
// 高度由脚本按内容量出再交给样式过渡，所以展开、收起、换一枚邮票时标题组都是平滑地重新居中；
// 收起稍等一下再执行，鼠标从一枚邮票移到相邻一枚时不会先收起再展开
const hint = document.querySelector('#tool-hint');
const hintBody = hint.querySelector('.tool-hint-body');
let hintTool = null, hintTimer = 0;
function showHint(event) {
  const card = event.target.closest?.('.tool-card');
  const tool = card && catalog.find(item => item.id === card.dataset.tool);
  if (!tool) return;
  clearTimeout(hintTimer);
  if (hintTool !== tool.id) {
    hintTool = tool.id;
    hint.querySelector('#tool-hint-name').textContent = tool.name;
    hint.querySelector('#tool-hint-text').textContent = tool.description;
    // 换了内容：文字从下方轻轻浮上来
    if (!calm.matches) hintBody.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }
  hint.style.height = `${hintBody.offsetHeight}px`;
  hint.classList.add('is-open');
}
function hideHint(event) {
  const card = event.target.closest?.('.tool-card');
  if (!card || card.contains(event.relatedTarget)) return;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => { hint.classList.remove('is-open'); hint.style.height = '0px'; hintTool = null; }, 140);
}
list.addEventListener('pointerover', showHint); list.addEventListener('focusin', showHint);
list.addEventListener('pointerout', hideHint); list.addEventListener('focusout', hideHint);
let catalogReady = false;
let activeTool = null;
let controller = null;
let frameTimer;
let lastOpened = null;
let currentView = 'all';
let closeAnimation = null;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

function textElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = text;
  return element;
}
function viewURL(view) { const url = new URL(base); if (view !== 'all') url.searchParams.set('view', view); return url.href; }
function detailURL(id) { const url = new URL(base); url.searchParams.set('tool', id); return url.href; }
function toolURL(tool) { return new URL(`tools/${tool.id}/index.html`, base).href; }
function categoryOf(tool) { return tool.category ?? 'tool'; }
function itemsIn(view) { return view === 'all' ? catalog : catalog.filter(tool => categoryOf(tool) === view); }

function renderSidebar() {
  for (const link of document.querySelectorAll('[data-view]')) {
    const view = link.dataset.view;
    link.href = viewURL(view);
    if (view === currentView) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    link.querySelector('.sidebar-count').textContent = catalogReady ? String(itemsIn(view).length) : '';
  }
  document.querySelector('#home-title').textContent = views[currentView];
  // 压印大字换了内容才重新浮现一次：先清掉动画并强制回流，再交还给样式表
  const press = document.querySelector('#home-press');
  if (press.textContent !== views[currentView] || !press.dataset.pressed) {
    press.textContent = views[currentView]; press.dataset.pressed = '1';
    press.style.animation = 'none'; void press.offsetWidth; press.style.animation = '';
  }
}
// 切换分类：旧邮票先依次揭起、淡出，新邮票再以揭起的姿态依次出现、贴回纸面；每枚之间只差几十毫秒。
// 首次进入只有贴上的一段。减少动态效果时直接替换
let listRun = 0;
function renderList() {
  const run = ++listRun;
  const leaving = [...list.querySelectorAll('.tool-card, .empty')];
  if (!leaving.length || matchMedia('(prefers-reduced-motion: reduce)').matches) { buildList(); return; }
  leaving.forEach((item, index) => { item.style.setProperty('--i', String(Math.min(index, 7))); item.classList.remove('is-entering'); item.classList.add('is-leaving'); });
  setTimeout(() => { if (run === listRun) buildList(); }, 170 + Math.min(leaving.length - 1, 7) * 22);
}
function buildList() {
  const items = itemsIn(currentView);
  list.replaceChildren();
  const scroller = list.closest('.pane-scroll'); if (scroller) scroller.scrollTop = 0;
  if (!items.length) {
    const empty = document.createElement('div'); empty.className = 'empty';
    empty.append(textElement('strong', '', 'Nothing here yet'), textElement('span', '', `New ${views[currentView].toLowerCase()} ${currentView === 'inspiration' ? 'is' : 'are'} on the way.`));
    empty.classList.add('is-entering'); empty.addEventListener('animationend', () => empty.classList.remove('is-entering'), { once: true });
    list.append(empty); list.classList.add('is-empty');
    return;
  }
  list.classList.remove('is-empty');
  for (const tool of items) {
    const card = document.createElement('a');
    card.className = 'tool-card'; card.href = detailURL(tool.id); card.dataset.tool = tool.id;
    const art = document.createElement('span'); art.className = 'tool-art'; art.setAttribute('aria-hidden', 'true');
    const fallback = () => art.replaceChildren(document.createTextNode(tool.name.slice(0, 1).toUpperCase()));
    fallback();
    if (tool.cover) {
      const image = document.createElement('img');
      image.alt = ''; image.decoding = 'async'; image.draggable = false;
      image.addEventListener('error', fallback, { once: true });
      // 画面按图片自身的比例排版（限制在竖 4:5 到横 8:5 之间，超出的才居中裁切）；带透明底的图直接落在邮票纸上
      image.addEventListener('load', () => {
        if (!image.naturalWidth || !image.naturalHeight) return;
        card.style.setProperty('--ratio', String(Math.min(1.6, Math.max(.8, image.naturalWidth / image.naturalHeight))));
        art.classList.add('has-cover');
      }, { once: true });
      image.src = new URL(`tools/${tool.id}/${tool.cover}`, base).href;
      art.replaceChildren(image);
    }
    // 邮票：齿孔纸片里依次是画面、名称和一行说明；外层链接负责角度与投影（齿孔用蒙版裁出，投影不能画在被裁的那层上）
    const stamp = document.createElement('span'); stamp.className = 'stamp';
    stamp.append(art, textElement('span', 'tool-name', tool.name), textElement('span', 'tool-note', tool.description));
    card.append(stamp);
    card.style.setProperty('--i', String(list.childElementCount));
    card.classList.add('is-entering');
    card.addEventListener('animationend', event => { if (event.target === card && event.animationName === 'stamp-on') card.classList.remove('is-entering'); });
    list.append(card);
  }
}
function disposeFrame() {
  controller?.abort(); controller = null;
  clearTimeout(frameTimer);
  region.querySelector('iframe')?.remove();
}
async function loadTool(tool) {
  disposeFrame();
  const request = new AbortController(); controller = request;
  frameStatus.hidden = false; retryTool.hidden = true;
  document.querySelector('#frame-message').textContent = 'Opening…';
  const fail = () => {
    if (request.signal.aborted) return;
    clearTimeout(frameTimer);
    region.querySelector('iframe')?.remove();
    frameStatus.hidden = false; retryTool.hidden = false;
    document.querySelector('#frame-message').textContent = 'This one couldn’t load. Please try again.';
  };
  frameTimer = setTimeout(() => { fail(); request.abort(); }, 15000);
  try {
    const response = await fetch(toolURL(tool), { method: 'HEAD', signal: request.signal });
    if (!response.ok) throw new Error('tool unavailable');
    if (request.signal.aborted) return;
    const frame = document.createElement('iframe');
    frame.className = 'tool-frame'; frame.title = tool.name; frame.src = toolURL(tool);
    frame.addEventListener('load', () => {
      if (request.signal.aborted) return;
      clearTimeout(frameTimer); frameStatus.hidden = true;
    }, { once: true });
    frame.addEventListener('error', fail, { once: true });
    region.append(frame);
  } catch { if (!request.signal.aborted) fail(); }
}
// 窗口开合：从被点开的那张缩略图放大成窗口，关闭时缩回原处（缩略图不在当前列表里时退化为原地缩放）。
// 返回“缩略图状态”的 transform；窗口须已显示且未带 transform
// 开合动效：工具页在被点开的邮票画面与全屏之间缩放。
// 返回起点的变换，以及让缩小后的圆角看起来仍是邮票画面那样小圆角所需的半径
function tileGeometry(id) {
  const art = [...list.querySelectorAll('a')].find(item => item.dataset.tool === id)?.querySelector('.tool-art');
  const from = art?.getBoundingClientRect();
  const to = detail.getBoundingClientRect();
  if (!from?.width || !to.width) return { transform: 'scale(.94)', radius: '18px' };
  const scale = Math.max(from.width / to.width, from.height / to.height);
  const x = from.left + from.width / 2 - (to.left + to.width / 2);
  const y = from.top + from.height / 2 - (to.top + to.height / 2);
  return { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(4)})`, radius: `${Math.min(400, 6 / scale).toFixed(0)}px` };
}
// 动效期间把全屏毛玻璃换成一层不透明的同色底：对一整屏做实时模糊再缩放非常吃力，是卡顿的主要来源；
// 结束后换回毛玻璃，那层实色底再淡出，看不出切换
function motionStart() { detail.classList.add('is-moving'); }
function motionEnd() { detail.classList.remove('is-moving'); }
const SLIDE = 'cubic-bezier(.6, 0, .2, 1)';
function playOpen(id) {
  if (calm.matches) return;
  const { transform, radius } = tileGeometry(id);
  motionStart();
  const animation = detail.animate([{ opacity: 0, transform, borderRadius: radius }, { opacity: 1, offset: .3 }, { opacity: 1, transform: 'none', borderRadius: '0px' }],
    { duration: 720, easing: SLIDE });
  animation.finished.then(motionEnd, motionEnd);
}
// 收起期间窗口仍在画面上但不可操作；动效结束（或被新的导航打断）后才真正隐藏并卸载工具
function settleClose() {
  if (!closeAnimation) return;
  const animation = closeAnimation; closeAnimation = null;
  animation.cancel();
  detail.hidden = true; detail.inert = false; motionEnd();
  disposeFrame();
}
function playClose(id) {
  const { transform, radius } = tileGeometry(id);
  motionStart();
  const animation = detail.animate([{ opacity: 1, transform: 'none', borderRadius: '0px' }, { opacity: 1, offset: .7 }, { opacity: 0, transform, borderRadius: radius }],
    { duration: 620, easing: SLIDE, fill: 'forwards' });
  closeAnimation = animation; detail.inert = true;
  animation.finished.then(() => { if (closeAnimation === animation) settleClose(); }, () => {});
}
function renderRoute({ focus = false } = {}) {
  if (!catalogReady) return;
  const params = new URL(location.href).searchParams;
  const id = params.get('tool');
  const tool = catalog.find(item => item.id === id);
  settleClose();
  const wasOpen = !detail.hidden;
  const closing = id === null && wasOpen && activeTool && !calm.matches ? activeTool : null;
  if (!closing) disposeFrame();
  activeTool = null;
  const view = params.get('view');
  const next = id !== null ? currentView : view !== null && Object.hasOwn(views, view) ? view : 'all';
  if (next !== currentView || !list.childElementCount) { currentView = next; renderList(); }
  renderSidebar();
  // Finder 始终留在后方；打开工具窗口或提示框时它失去焦点且不可操作
  const floating = id !== null;
  home.inert = floating;
  if (floating) setTilt(0, 0);
  document.body.classList.toggle('has-window', floating);
  detail.hidden = !tool && !closing;
  missing.hidden = id === null || Boolean(tool);
  for (const link of document.querySelectorAll('[data-home]')) link.href = viewURL(currentView);
  if (id === null) {
    if (closing) playClose(closing.id);
    document.title = currentView === 'all' ? 'DPG — Design Playground' : `${views[currentView]} · DPG`;
    if (focus) {
      const card = [...list.querySelectorAll('a')].find(item => item.dataset.tool === lastOpened);
      (card || document.querySelector('#main')).focus({ preventScroll: true });
    }
    return;
  }
  if (!tool) {
    document.title = 'Not found · DPG';
    if (focus) document.querySelector('#error-title').focus();
    return;
  }
  activeTool = tool; lastOpened = tool.id;
  document.title = `${tool.name} · DPG`;
  document.querySelector('#detail-title').textContent = tool.name;
  if (focus) document.querySelector('#detail-title').focus();
  if (!wasOpen) playOpen(tool.id);
  loadTool(tool);
}
async function loadCatalog() {
  catalogReady = false; retryCatalog.hidden = true;
  catalogStatus.hidden = false; catalogStatus.textContent = 'Loading…';
  try {
    const response = await fetch(new URL('catalog.json', base), { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('catalog unavailable');
    const data = await response.json();
    if (!Array.isArray(data.tools)) throw new Error('catalog invalid');
    const ids = new Set();
    for (const tool of data.tools) {
      if (typeof tool.id !== 'string' || !slugPattern.test(tool.id) || ids.has(tool.id) || tool.entry !== 'index.html' ||
          !['name', 'description', 'version'].every(key => typeof tool[key] === 'string') ||
          !Array.isArray(tool.tags) || !tool.tags.every(tag => typeof tag === 'string')) throw new Error('catalog invalid');
      if (tool.cover !== undefined && (typeof tool.cover !== 'string' || !/^(?:[a-z0-9_-]+\/)*[a-z0-9_.-]+\.(png|jpe?g|webp|svg|avif)$/i.test(tool.cover) || tool.cover.includes('..'))) throw new Error('cover invalid');
      if (tool.category !== undefined && (tool.category === 'all' || !Object.hasOwn(views, tool.category))) throw new Error('category invalid');
      ids.add(tool.id);
    }
    catalog = data.tools; catalogReady = true;
    list.replaceChildren();
    catalogStatus.hidden = catalog.length > 0;
    catalogStatus.textContent = 'Nothing here yet. Check back soon.';
    list.hidden = catalog.length === 0;
    renderRoute();
  } catch {
    home.inert = false; document.body.classList.remove('has-window');
    detail.hidden = true; missing.hidden = true;
    list.replaceChildren();
    catalogStatus.hidden = false; catalogStatus.textContent = 'Couldn’t load the list. Please try again.'; retryCatalog.hidden = false;
  }
}
function navigate(href) {
  if (href === location.href) return;
  history.pushState({}, '', href);
  renderRoute({ focus: true });
}
// 窗口打开时，在窗口之外的空白处按下并松开即返回首页（从窗口里拖出来松手不算）
let pressedOutside = false;
document.addEventListener('pointerdown', event => { pressedOutside = !event.target.closest('a, button, #detail, #not-found'); });
document.addEventListener('click', event => {
  const link = event.target.closest('a[data-home], a[data-tool], a[data-view]');
  if (!link && event.button === 0 && pressedOutside && document.body.classList.contains('has-window') && !event.target.closest('a, button, #detail, #not-found')) {
    navigate(viewURL(currentView)); return;
  }
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (link.dataset.view !== undefined) {
    // 切换分类不移动焦点，保持在侧边栏上
    if (link.href !== location.href) { history.pushState({}, '', link.href); renderRoute(); }
    return;
  }
  navigate(link.href);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && document.body.classList.contains('has-window')) navigate(viewURL(currentView));
});
// 鼠标在窗口之外（画布上）移动时，Finder 朝指针方向轻微倾斜（最多约 3°）；指针进入窗口即回正，保证操作时面板是平的。
// 倾斜量随指针离开窗口边缘的距离从 0 连续增大，进出窗口时不会跳变
const shadow = document.querySelector('.finder-shadow');
const pointerFine = matchMedia('(hover: hover) and (pointer: fine)');
const maxTilt = 3;
let tiltFrame = 0; let tiltX = 0; let tiltY = 0;
function applyTilt() {
  tiltFrame = 0;
  for (const element of [home, shadow]) {
    element.style.setProperty('--tilt-x', `${tiltX.toFixed(2)}deg`);
    element.style.setProperty('--tilt-y', `${tiltY.toFixed(2)}deg`);
  }
}
function setTilt(x, y) { if (x === tiltX && y === tiltY) return; tiltX = x; tiltY = y; if (!tiltFrame) tiltFrame = requestAnimationFrame(applyTilt); }
document.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || !pointerFine.matches || calm.matches || home.inert) return;
  // 用未倾斜时的布局尺寸换算，避免倾斜后的包围盒反过来影响角度
  const width = home.offsetWidth; const height = home.offsetHeight;
  const frame = shadow.getBoundingClientRect();
  const centerX = frame.left + frame.width / 2; const centerY = frame.top + frame.height / 2;
  const outside = (offset, half, room) => Math.sign(offset) * Math.min(1, Math.max(0, Math.abs(offset) - half) / Math.max(room, 1));
  const x = outside(event.clientX - centerX, width / 2, Math.max(centerX, innerWidth - centerX) - width / 2);
  const y = outside(event.clientY - centerY, height / 2, Math.max(centerY, innerHeight - centerY) - height / 2);
  setTilt(-y * maxTilt, x * maxTilt);
});
document.documentElement.addEventListener('pointerleave', () => setTilt(0, 0));
window.addEventListener('popstate', () => renderRoute({ focus: true }));
retryCatalog.addEventListener('click', loadCatalog);
retryTool.addEventListener('click', () => { if (activeTool) loadTool(activeTool); });
// 工具窗口盖满视口时画布不可见，暂停绘制
startBackdrop(document.querySelector('#backdrop'), {
  isPaused: () => !detail.hidden && !closeAnimation,
});
loadCatalog();

// 署名彩蛋：按住首页窗口的黄色圆点 5 秒（过程中没有任何反馈），简介换成署名，3 秒后恢复
{
  const dot = document.querySelector('#home .light-min'), tagline = document.querySelector('.tagline');
  if (dot && tagline) {
    const original = tagline.textContent;
    let holdTimer = 0, restoreTimer = 0;
    const cancel = () => clearTimeout(holdTimer);
    dot.addEventListener('pointerdown', () => {
      cancel();
      holdTimer = setTimeout(() => {
        tagline.textContent = 'Design by Jiva';
        clearTimeout(restoreTimer);
        restoreTimer = setTimeout(() => { tagline.textContent = original; }, 3000);
      }, 5000);
    });
    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) dot.addEventListener(type, cancel);
    dot.addEventListener('contextmenu', event => event.preventDefault());
  }
}
