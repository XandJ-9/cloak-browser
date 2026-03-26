/**
 * browser-ui-preload.ts
 *
 * 浏览器 UI 壳的 preload 脚本。
 * 通过 contextBridge 暴露安全的 API 给浏览器 UI 页面。
 */
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('browserAPI', {
  newTab: (url?: string) => ipcRenderer.invoke('browser:new-tab', url),
  closeTab: (tabId: string) => ipcRenderer.invoke('browser:close-tab', tabId),
  switchTab: (tabId: string) => ipcRenderer.invoke('browser:switch-tab', tabId),
  navigate: (tabId: string, url: string) => ipcRenderer.invoke('browser:navigate', tabId, url),
  goBack: (tabId: string) => ipcRenderer.invoke('browser:go-back', tabId),
  goForward: (tabId: string) => ipcRenderer.invoke('browser:go-forward', tabId),
  reload: (tabId: string) => ipcRenderer.invoke('browser:reload', tabId),
  stop: (tabId: string) => ipcRenderer.invoke('browser:stop', tabId),
  openDevTools: (tabId: string) => ipcRenderer.invoke('browser:open-devtools', tabId),
  getTabInfo: (tabId: string) => ipcRenderer.invoke('browser:get-tab-info', tabId),

  // 主进程 → 渲染进程 事件
  onTabCreated: (cb: (tabId: string, url: string) => void) => {
    ipcRenderer.on('tab:created', (_e, tabId, url) => cb(tabId, url));
  },
  onTabTitleUpdated: (cb: (tabId: string, title: string) => void) => {
    ipcRenderer.on('tab:title-updated', (_e, tabId, title) => cb(tabId, title));
  },
  onTabUrlUpdated: (cb: (tabId: string, url: string) => void) => {
    ipcRenderer.on('tab:url-updated', (_e, tabId, url) => cb(tabId, url));
  },
  onTabLoadingChanged: (cb: (tabId: string, loading: boolean) => void) => {
    ipcRenderer.on('tab:loading-changed', (_e, tabId, loading) => cb(tabId, loading));
  },
  onTabNavigationState: (cb: (tabId: string, canGoBack: boolean, canGoForward: boolean) => void) => {
    ipcRenderer.on('tab:navigation-state', (_e, tabId, canGoBack, canGoForward) => cb(tabId, canGoBack, canGoForward));
  },
  onTabClosed: (cb: (tabId: string) => void) => {
    ipcRenderer.on('tab:closed', (_e, tabId) => cb(tabId));
  },
  onActiveTabChanged: (cb: (tabId: string) => void) => {
    ipcRenderer.on('tab:activated', (_e, tabId) => cb(tabId));
  },
  onTabFaviconUpdated: (cb: (tabId: string, faviconUrl: string) => void) => {
    ipcRenderer.on('tab:favicon-updated', (_e, tabId, faviconUrl) => cb(tabId, faviconUrl));
  },
});
