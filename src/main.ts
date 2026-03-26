import { app, BrowserWindow, WebContentsView, ipcMain, session } from 'electron';
import * as path from 'path';
import * as crypto from 'crypto';
import { FingerprintSyncService } from './fingerprint-sync';
import { ProxyManager } from './proxy-manager';
import type { FingerprintConfig } from './types';

// ============================================================
// 全局服务实例
// ============================================================
const syncService = new FingerprintSyncService(/* syncUrl 可在此传入 */);
const proxyManager = new ProxyManager();

let fingerprintConfig: FingerprintConfig;
let mainWindow: BrowserWindow | null = null;

// ============================================================
// 标签页管理
// ============================================================
interface Tab {
  id: string;
  view: WebContentsView;
  partition: string;
}

const tabsMap = new Map<string, Tab>();
let activeTabId: string | null = null;

const TOOLBAR_HEIGHT = 76; // tabbar(36) + toolbar(40)

// ============================================================
// 安全强化
// ============================================================
function hardenSession(ses: Electron.Session): void {
  ses.setPermissionRequestHandler((_webContents, permission, callback) => {
    const blockedPermissions = ['media', 'geolocation', 'notifications'];
    if (blockedPermissions.includes(permission)) {
      callback(false);
    } else {
      callback(true);
    }
  });
}

// ============================================================
// 布局：调整所有 view 的尺寸
// ============================================================
function layoutViews(): void {
  if (!mainWindow) return;
  const { width, height } = mainWindow.getContentBounds();

  // 活动标签页占据工具栏以下的空间
  if (activeTabId) {
    const tab = tabsMap.get(activeTabId);
    if (tab) {
      tab.view.setBounds({
        x: 0,
        y: TOOLBAR_HEIGHT,
        width,
        height: height - TOOLBAR_HEIGHT,
      });
    }
  }
}

// ============================================================
// 向 UI 壳发送消息的辅助函数
// ============================================================
function sendToShell(channel: string, ...args: unknown[]): void {
  mainWindow?.webContents.send(channel, ...args);
}

// ============================================================
// 创建新标签页
// ============================================================
function createTab(url: string): string {
  if (!mainWindow) throw new Error('主窗口未初始化');

  const tabId = crypto.randomUUID();
  const partition = `persist:tab_${tabId}`;

  const view = new WebContentsView({
    webPreferences: {
      partition,
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
    },
  });

  // 安全强化 & User-Agent
  const ses = session.fromPartition(partition);
  hardenSession(ses);
  ses.setUserAgent(fingerprintConfig.userAgent);

  const tab: Tab = { id: tabId, view, partition };
  tabsMap.set(tabId, tab);

  // 通知 UI 壳
  sendToShell('tab:created', tabId, url);

  // 监听 webContents 事件
  const wc = view.webContents;

  wc.on('page-title-updated', (_e, title) => {
    sendToShell('tab:title-updated', tabId, title);
  });

  wc.on('did-navigate', (_e, navUrl) => {
    sendToShell('tab:url-updated', tabId, navUrl);
    sendNavigationState(tabId);
  });

  wc.on('did-navigate-in-page', (_e, navUrl) => {
    sendToShell('tab:url-updated', tabId, navUrl);
    sendNavigationState(tabId);
  });

  wc.on('did-start-loading', () => {
    sendToShell('tab:loading-changed', tabId, true);
  });

  wc.on('did-stop-loading', () => {
    sendToShell('tab:loading-changed', tabId, false);
    sendNavigationState(tabId);
  });

  wc.on('page-favicon-updated', (_e, favicons) => {
    if (favicons.length > 0) {
      sendToShell('tab:favicon-updated', tabId, favicons[0]);
    }
  });

  // 新窗口请求 → 在新标签页打开
  wc.setWindowOpenHandler(({ url: openUrl }) => {
    const newId = createTab(openUrl);
    switchTab(newId);
    return { action: 'deny' };
  });

  // 加载 URL
  wc.loadURL(url);

  // 自动切换到新标签
  switchTab(tabId);

  return tabId;
}

// ============================================================
// 切换标签页
// ============================================================
function switchTab(tabId: string): void {
  if (!mainWindow) return;
  const tab = tabsMap.get(tabId);
  if (!tab) return;

  // 隐藏旧的活动标签 view
  if (activeTabId && activeTabId !== tabId) {
    const oldTab = tabsMap.get(activeTabId);
    if (oldTab) {
      mainWindow.contentView.removeChildView(oldTab.view);
    }
  }

  activeTabId = tabId;

  // 添加新 view（如果还没有添加）
  if (!mainWindow.contentView.children.includes(tab.view)) {
    mainWindow.contentView.addChildView(tab.view);
  }

  layoutViews();

  sendToShell('tab:activated', tabId);
  sendNavigationState(tabId);
}

// ============================================================
// 关闭标签页
// ============================================================
function closeTab(tabId: string): void {
  if (!mainWindow) return;
  const tab = tabsMap.get(tabId);
  if (!tab) return;

  mainWindow.contentView.removeChildView(tab.view);
  tab.view.webContents.close();
  tabsMap.delete(tabId);

  sendToShell('tab:closed', tabId);

  if (activeTabId === tabId) {
    activeTabId = null;
    const remaining = Array.from(tabsMap.keys());
    if (remaining.length > 0) {
      switchTab(remaining[remaining.length - 1]!);
    } else {
      mainWindow.close();
    }
  }
}

// ============================================================
// 发送导航状态
// ============================================================
function sendNavigationState(tabId: string): void {
  const tab = tabsMap.get(tabId);
  if (!tab) return;
  const wc = tab.view.webContents;
  sendToShell('tab:navigation-state', tabId, wc.canGoBack(), wc.canGoForward());
}

// ============================================================
// 创建主窗口（浏览器壳）
// ============================================================
function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#1e1e2e',
      symbolColor: '#e0e0e0',
      height: 36,
    },
    webPreferences: {
      preload: path.join(__dirname, 'browser-ui-preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });

  // BrowserWindow 自身的 webContents 加载浏览器 UI 壳
  win.loadFile(path.join(__dirname, '..', 'src', 'ui', 'browser.html'));

  win.on('resize', () => layoutViews());

  win.on('closed', () => {
    mainWindow = null;
    for (const [, tab] of tabsMap) {
      tab.view.webContents.close();
    }
    tabsMap.clear();
  });

  // 初始布局
  layoutViews();

  return win;
}

// ============================================================
// IPC 处理器
// ============================================================
function registerIpcHandlers(): void {
  // 指纹配置（给内容页 preload 用）
  ipcMain.handle('get-fingerprint-config', () => fingerprintConfig);

  // 标签管理
  ipcMain.handle('browser:new-tab', (_e, url?: string) => {
    return createTab(url ?? 'https://www.bing.com');
  });

  ipcMain.handle('browser:close-tab', (_e, tabId: string) => {
    closeTab(tabId);
  });

  ipcMain.handle('browser:switch-tab', (_e, tabId: string) => {
    switchTab(tabId);
  });

  ipcMain.handle('browser:navigate', (_e, tabId: string, url: string) => {
    const tab = tabsMap.get(tabId);
    if (tab) tab.view.webContents.loadURL(url);
  });

  ipcMain.handle('browser:go-back', (_e, tabId: string) => {
    const tab = tabsMap.get(tabId);
    if (tab && tab.view.webContents.canGoBack()) {
      tab.view.webContents.goBack();
    }
  });

  ipcMain.handle('browser:go-forward', (_e, tabId: string) => {
    const tab = tabsMap.get(tabId);
    if (tab && tab.view.webContents.canGoForward()) {
      tab.view.webContents.goForward();
    }
  });

  ipcMain.handle('browser:reload', (_e, tabId: string) => {
    const tab = tabsMap.get(tabId);
    if (tab) tab.view.webContents.reload();
  });

  ipcMain.handle('browser:stop', (_e, tabId: string) => {
    const tab = tabsMap.get(tabId);
    if (tab) tab.view.webContents.stop();
  });

  ipcMain.handle('browser:open-devtools', (_e, tabId: string) => {
    const tab = tabsMap.get(tabId);
    if (tab) tab.view.webContents.openDevTools({ mode: 'detach' });
  });

  ipcMain.handle('browser:get-tab-info', (_e, tabId: string) => {
    const tab = tabsMap.get(tabId);
    if (!tab) return null;
    const wc = tab.view.webContents;
    return {
      title: wc.getTitle(),
      url: wc.getURL(),
      canGoBack: wc.canGoBack(),
      canGoForward: wc.canGoForward(),
    };
  });
}

// ============================================================
// 应用生命周期
// ============================================================
app.whenReady().then(async () => {
  // 1. 初始化指纹配置
  fingerprintConfig = await syncService.initialize();

  // 2. 注册 IPC
  registerIpcHandlers();

  // 3. 创建主窗口
  mainWindow = createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

export { createTab, proxyManager };
