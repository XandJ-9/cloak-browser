/**
 * browser-ui.ts
 *
 * 浏览器 UI 前端逻辑：标签管理、地址栏、导航按钮
 * 运行在浏览器壳的渲染进程中
 *
 * 注意：此文件通过 <script> 标签加载，不能使用 export/import
 * Window.browserAPI 类型定义见 browser-api.d.ts
 */

const HOME_URL = 'https://www.bing.com';

// ============================================================
// DOM 引用
// ============================================================
const tabsContainer = document.getElementById('tabs-container')!;
const btnNewTab = document.getElementById('btn-new-tab')!;
const btnBack = document.getElementById('btn-back') as HTMLButtonElement;
const btnForward = document.getElementById('btn-forward') as HTMLButtonElement;
const btnReload = document.getElementById('btn-reload') as HTMLButtonElement;
const btnHome = document.getElementById('btn-home') as HTMLButtonElement;
const btnDevTools = document.getElementById('btn-devtools') as HTMLButtonElement;
const urlInput = document.getElementById('url-input') as HTMLInputElement;
const loadingIndicator = document.getElementById('loading-indicator')!;
const securityIndicator = document.getElementById('security-indicator')!;

// ============================================================
// 标签状态
// ============================================================
interface TabState {
  id: string;
  title: string;
  url: string;
  loading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  tabEl: HTMLElement;
  favicon?: string;
}

const tabs = new Map<string, TabState>();
let activeTabId: string | null = null;

// ============================================================
// 标签 UI 操作
// ============================================================
function createTabElement(tabId: string, url: string): HTMLElement {
  const tab = document.createElement('div');
  tab.className = 'tab';
  tab.dataset.tabId = tabId;

  const favicon = document.createElement('img');
  favicon.className = 'tab-favicon';
  favicon.src = '';
  favicon.style.display = 'none';
  favicon.onerror = () => { favicon.style.display = 'none'; };

  const title = document.createElement('span');
  title.className = 'tab-title';
  title.textContent = '新标签页';

  const closeBtn = document.createElement('button');
  closeBtn.className = 'tab-close';
  closeBtn.textContent = '×';
  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    window.browserAPI.closeTab(tabId);
  });

  tab.appendChild(favicon);
  tab.appendChild(title);
  tab.appendChild(closeBtn);

  tab.addEventListener('click', () => {
    window.browserAPI.switchTab(tabId);
  });

  tabsContainer.appendChild(tab);

  tabs.set(tabId, {
    id: tabId,
    title: '新标签页',
    url,
    loading: false,
    canGoBack: false,
    canGoForward: false,
    tabEl: tab,
  });

  return tab;
}

function activateTab(tabId: string): void {
  // 取消所有 tab 的 active 状态
  for (const [, state] of tabs) {
    state.tabEl.classList.remove('active');
  }

  const state = tabs.get(tabId);
  if (!state) return;

  state.tabEl.classList.add('active');
  activeTabId = tabId;

  // 更新工具栏
  updateToolbar(state);
}

function updateToolbar(state: TabState): void {
  urlInput.value = state.url;
  btnBack.disabled = !state.canGoBack;
  btnForward.disabled = !state.canGoForward;

  if (state.loading) {
    loadingIndicator.classList.remove('hidden');
    btnReload.innerHTML = '&#10005;'; // ✕ 停止
    btnReload.title = '停止';
  } else {
    loadingIndicator.classList.add('hidden');
    btnReload.innerHTML = '&#8635;'; // ↻ 刷新
    btnReload.title = '刷新';
  }

  // 安全指示器
  if (state.url.startsWith('https://')) {
    securityIndicator.innerHTML = '&#128274;'; // 🔒
    securityIndicator.style.color = '#00ff88';
  } else if (state.url.startsWith('http://')) {
    securityIndicator.innerHTML = '&#9888;'; // ⚠
    securityIndicator.style.color = '#ffd700';
  } else {
    securityIndicator.innerHTML = '&#128274;';
    securityIndicator.style.color = '#a0a0b0';
  }

  document.title = state.title ? `${state.title} - CloakBrowser` : 'CloakBrowser';
}

function removeTab(tabId: string): void {
  const state = tabs.get(tabId);
  if (!state) return;

  state.tabEl.remove();
  tabs.delete(tabId);

  // 如果关闭的是当前标签，切换到最近的标签
  if (activeTabId === tabId) {
    const remaining = Array.from(tabs.keys());
    if (remaining.length > 0) {
      window.browserAPI.switchTab(remaining[remaining.length - 1]!);
    }
  }
}

// ============================================================
// 导航辅助
// ============================================================
function normalizeUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return HOME_URL;

  // 已经是完整 URL
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^file:\/\//i.test(trimmed)) return trimmed;

  // 看起来像域名
  if (/^[\w-]+(\.[\w-]+)+/.test(trimmed)) {
    return 'https://' + trimmed;
  }

  // 当作搜索词
  return `https://www.bing.com/search?q=${encodeURIComponent(trimmed)}`;
}

// ============================================================
// 事件绑定：工具栏按钮
// ============================================================
btnNewTab.addEventListener('click', () => {
  window.browserAPI.newTab(HOME_URL);
});

btnBack.addEventListener('click', () => {
  if (activeTabId) window.browserAPI.goBack(activeTabId);
});

btnForward.addEventListener('click', () => {
  if (activeTabId) window.browserAPI.goForward(activeTabId);
});

btnReload.addEventListener('click', () => {
  if (!activeTabId) return;
  const state = tabs.get(activeTabId);
  if (state?.loading) {
    window.browserAPI.stop(activeTabId);
  } else {
    window.browserAPI.reload(activeTabId);
  }
});

btnHome.addEventListener('click', () => {
  if (activeTabId) {
    window.browserAPI.navigate(activeTabId, HOME_URL);
  }
});

btnDevTools.addEventListener('click', () => {
  if (activeTabId) window.browserAPI.openDevTools(activeTabId);
});

// 地址栏回车导航
urlInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && activeTabId) {
    const url = normalizeUrl(urlInput.value);
    window.browserAPI.navigate(activeTabId, url);
    urlInput.blur();
  }
});

// 地址栏获得焦点时全选
urlInput.addEventListener('focus', () => {
  setTimeout(() => urlInput.select(), 0);
});

// 键盘快捷键
document.addEventListener('keydown', (e) => {
  // Ctrl+T 新建标签
  if (e.ctrlKey && e.key === 't') {
    e.preventDefault();
    window.browserAPI.newTab(HOME_URL);
  }
  // Ctrl+W 关闭当前标签
  if (e.ctrlKey && e.key === 'w') {
    e.preventDefault();
    if (activeTabId) window.browserAPI.closeTab(activeTabId);
  }
  // Ctrl+L 聚焦地址栏
  if (e.ctrlKey && e.key === 'l') {
    e.preventDefault();
    urlInput.focus();
  }
  // F5 刷新
  if (e.key === 'F5') {
    e.preventDefault();
    if (activeTabId) window.browserAPI.reload(activeTabId);
  }
  // Alt+Left 后退
  if (e.altKey && e.key === 'ArrowLeft') {
    e.preventDefault();
    if (activeTabId) window.browserAPI.goBack(activeTabId);
  }
  // Alt+Right 前进
  if (e.altKey && e.key === 'ArrowRight') {
    e.preventDefault();
    if (activeTabId) window.browserAPI.goForward(activeTabId);
  }
});

// ============================================================
// 监听主进程事件
// ============================================================
window.browserAPI.onTabCreated((tabId, url) => {
  createTabElement(tabId, url);
});

window.browserAPI.onActiveTabChanged((tabId) => {
  activateTab(tabId);
});

window.browserAPI.onTabTitleUpdated((tabId, title) => {
  const state = tabs.get(tabId);
  if (!state) return;
  state.title = title;
  const titleEl = state.tabEl.querySelector('.tab-title') as HTMLElement;
  if (titleEl) titleEl.textContent = title;
  if (tabId === activeTabId) updateToolbar(state);
});

window.browserAPI.onTabUrlUpdated((tabId, url) => {
  const state = tabs.get(tabId);
  if (!state) return;
  state.url = url;
  if (tabId === activeTabId) updateToolbar(state);
});

window.browserAPI.onTabLoadingChanged((tabId, loading) => {
  const state = tabs.get(tabId);
  if (!state) return;
  state.loading = loading;
  if (tabId === activeTabId) updateToolbar(state);
});

window.browserAPI.onTabNavigationState((tabId, canGoBack, canGoForward) => {
  const state = tabs.get(tabId);
  if (!state) return;
  state.canGoBack = canGoBack;
  state.canGoForward = canGoForward;
  if (tabId === activeTabId) updateToolbar(state);
});

window.browserAPI.onTabClosed((tabId) => {
  removeTab(tabId);
});

window.browserAPI.onTabFaviconUpdated((tabId, faviconUrl) => {
  const state = tabs.get(tabId);
  if (!state) return;
  state.favicon = faviconUrl;
  const imgEl = state.tabEl.querySelector('.tab-favicon') as HTMLImageElement;
  if (imgEl && faviconUrl) {
    imgEl.src = faviconUrl;
    imgEl.style.display = 'block';
  }
});

// ============================================================
// 初始化：打开第一个标签页
// ============================================================
window.browserAPI.newTab(HOME_URL);
