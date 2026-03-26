/**
 * 浏览器 UI API 类型声明（由 browser-ui-preload 通过 contextBridge 暴露）
 */
interface Window {
  browserAPI: {
    newTab: (url?: string) => Promise<string>;
    closeTab: (tabId: string) => Promise<void>;
    switchTab: (tabId: string) => Promise<void>;
    navigate: (tabId: string, url: string) => Promise<void>;
    goBack: (tabId: string) => Promise<void>;
    goForward: (tabId: string) => Promise<void>;
    reload: (tabId: string) => Promise<void>;
    stop: (tabId: string) => Promise<void>;
    openDevTools: (tabId: string) => Promise<void>;
    getTabInfo: (tabId: string) => Promise<{ title: string; url: string; canGoBack: boolean; canGoForward: boolean }>;

    onTabCreated: (cb: (tabId: string, url: string) => void) => void;
    onTabTitleUpdated: (cb: (tabId: string, title: string) => void) => void;
    onTabUrlUpdated: (cb: (tabId: string, url: string) => void) => void;
    onTabLoadingChanged: (cb: (tabId: string, loading: boolean) => void) => void;
    onTabNavigationState: (cb: (tabId: string, canGoBack: boolean, canGoForward: boolean) => void) => void;
    onTabClosed: (cb: (tabId: string) => void) => void;
    onActiveTabChanged: (cb: (tabId: string) => void) => void;
    onTabFaviconUpdated: (cb: (tabId: string, faviconUrl: string) => void) => void;
  };
}
