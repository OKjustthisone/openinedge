/**
 * Open in Microsoft Edge - Chrome Extension (Manifest V3)
 * Service Worker (background.js)
 */

const NATIVE_HOST_NAME = 'com.openinedge.nativehost';

// Default settings
const DEFAULT_SETTINGS = {
  closeTab: false,
  closeAllTabs: false,
  showContextMenu: true,
  useNativeHost: false,
  openAllInNewWindow: true
};

// Get current settings
async function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(DEFAULT_SETTINGS, (settings) => {
      resolve(settings);
    });
  });
}

// Show a temporary badge on extension icon for visual feedback
function showBadge(text, color, tabId) {
  const hasTab = tabId !== undefined && tabId !== null;
  try {
    chrome.action.setBadgeText(hasTab ? { text: text, tabId: tabId } : { text: text });
    chrome.action.setBadgeBackgroundColor(hasTab ? { color: color, tabId: tabId } : { color: color });
    setTimeout(() => {
      const clearOptions = hasTab ? { text: '', tabId: tabId } : { text: '' };
      chrome.action.setBadgeText(clearOptions).catch(() => {});
    }, 2000);
  } catch (e) {
    // Ignore badge errors on closed tabs
  }
}

// Validate if URL can be opened in Edge
function isValidWebUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const lower = url.toLowerCase().trim();
  // Support http, https, ftp, file
  if (lower.startsWith('http://') || lower.startsWith('https://') || lower.startsWith('ftp://') || lower.startsWith('file:///')) {
    return true;
  }
  return false;
}

// Get a tab's target URL, falling back to pendingUrl while the tab is still loading
function getTabUrl(tab) {
  if (!tab) return null;
  if (isValidWebUrl(tab.url)) return tab.url;
  if (isValidWebUrl(tab.pendingUrl)) return tab.pendingUrl;
  return null;
}

// Promise wrapper around chrome.runtime.sendNativeMessage
function sendNativeMessage(message) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendNativeMessage(NATIVE_HOST_NAME, message, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      resolve(response);
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Core function: Open a single URL in Microsoft Edge
async function openInEdge(rawUrl, tabId, shouldCloseTab = false) {
  if (!isValidWebUrl(rawUrl)) {
    console.warn('[Open in Edge] Unsupported URL scheme:', rawUrl);
    if (tabId) {
      showBadge('ERR', '#d9383a', tabId);
    }
    return false;
  }

  const settings = await getSettings();
  const closeCurrent = shouldCloseTab !== undefined ? shouldCloseTab : settings.closeTab;

  if (settings.useNativeHost) {
    // Try Native Messaging Host first
    try {
      const response = await sendNativeMessage({ urls: [rawUrl], newWindow: false });
      if (response && response.status === 'ok') {
        if (tabId) showBadge('OK', '#107c41', tabId);
        if (closeCurrent && tabId) {
          chrome.tabs.remove(tabId).catch(() => {});
        }
        return true;
      }
      throw new Error(response && response.message ? response.message : 'Native host returned an error');
    } catch (err) {
      console.warn('[Open in Edge] Native host unavailable, falling back to URI protocol:', err.message);
    }
  }

  // Standard Windows URI scheme launcher: microsoft-edge:URL
  await launchViaProtocol(rawUrl, tabId, closeCurrent);
  return true;
}

// Core function: Open every openable tab of a window in Microsoft Edge
async function openAllTabsInEdge(windowId, sourceTabId = null) {
  let targetWindowId = windowId;

  if (targetWindowId === undefined || targetWindowId === null) {
    const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (activeTab) targetWindowId = activeTab.windowId;
  }

  const allTabs = targetWindowId === undefined || targetWindowId === null
    ? []
    : await chrome.tabs.query({ windowId: targetWindowId });

  const openableTabs = allTabs
    .map((tab) => ({ tab: tab, url: getTabUrl(tab) }))
    .filter((entry) => !!entry.url)
    .sort((a, b) => a.tab.index - b.tab.index);
  const urls = openableTabs.map((entry) => entry.url);

  if (urls.length === 0) {
    if (sourceTabId) showBadge('ERR', '#d9383a', sourceTabId);
    console.warn('[Open in Edge] No openable tabs in the current window');
    return { opened: 0, total: allTabs.length, mode: 'none' };
  }

  const settings = await getSettings();
  const closeAfter = !!settings.closeAllTabs;
  const newWindow = settings.openAllInNewWindow !== false;

  let launchedViaNative = false;

  if (settings.useNativeHost) {
    try {
      const response = await sendNativeMessage({ urls: urls, newWindow: newWindow });
      if (response && response.status === 'ok') {
        launchedViaNative = true;
      } else {
        throw new Error(response && response.message ? response.message : 'Native host returned an error');
      }
    } catch (err) {
      console.warn('[Open in Edge] Native host batch failed, falling back to URI protocol:', err.message);
    }
  }

  let launchDelay = 0;
  if (!launchedViaNative) {
    launchDelay = await launchManyViaProtocol(urls, sourceTabId);
  }

  if (sourceTabId) {
    showBadge(urls.length > 99 ? '99+' : String(urls.length), '#0078d4', sourceTabId);
  }

  if (closeAfter) {
    const tabIds = openableTabs
      .map((entry) => entry.tab.id)
      .filter((id) => typeof id === 'number');
    // In protocol mode the injected timers live in the page, so wait until
    // every microsoft-edge: activation has fired before closing the tabs.
    if (tabIds.length > 0) {
      setTimeout(() => {
        // Remove individually so one already-closed tab cannot block the rest.
        tabIds.forEach((id) => {
          chrome.tabs.remove(id).catch(() => {});
        });
      }, launchDelay + 800);
    }
  }

  return {
    opened: urls.length,
    total: allTabs.length,
    skipped: allTabs.length - urls.length,
    mode: launchedViaNative ? 'native' : 'protocol'
  };
}

// Launch using OS registered protocol microsoft-edge:
async function launchViaProtocol(url, tabId, closeCurrent) {
  const edgeProtocolUrl = `microsoft-edge:${url}`;

  if (tabId) {
    showBadge('GO', '#0078d4', tabId);
  }

  let injected = false;

  if (tabId) {
    try {
      // Injects a click in the current page context so the OS permission dialog is bound to the current tab
      // and won't be closed prematurely
      await chrome.scripting.executeScript({
        target: { tabId: tabId },
        func: (protocolUrl) => {
          const a = document.createElement('a');
          a.href = protocolUrl;
          a.style.display = 'none';
          document.body.appendChild(a);
          a.click();
          setTimeout(() => a.remove(), 1000);
        },
        args: [edgeProtocolUrl]
      });
      injected = true;
    } catch (err) {
      // Scripting not allowed on certain system/blank tabs
      injected = false;
    }
  }

  if (!injected) {
    if (tabId) {
      // Direct navigation fallback on current tab
      chrome.tabs.update(tabId, { url: edgeProtocolUrl }).catch(() => {});
    }
  }

  if (closeCurrent && tabId) {
    setTimeout(() => {
      chrome.tabs.remove(tabId).catch(() => {});
    }, 2000);
  }
}

// Launch many URLs through microsoft-edge: protocol (fallback without native host)
// Returns the approximate time needed for all launches to be fired.
async function launchManyViaProtocol(urls, tabId) {
  const protocolUrls = urls.map((url) => `microsoft-edge:${url}`);
  const stepMs = 600;

  if (tabId) {
    try {
      // One injected page fires the launches one by one, which keeps the
      // user-gesture/allow-dialog handling in a single page context.
      await chrome.scripting.executeScript({
        target: { tabId: tabId },
        func: (list, delay) => {
          list.forEach((href, index) => {
            setTimeout(() => {
              const a = document.createElement('a');
              a.href = href;
              a.style.display = 'none';
              document.body.appendChild(a);
              a.click();
              setTimeout(() => a.remove(), 1000);
            }, index * delay);
          });
        },
        args: [protocolUrls, stepMs]
      });
      return (urls.length - 1) * stepMs;
    } catch (err) {
      console.warn('[Open in Edge] Batch injection failed, falling back to temporary tabs:', err.message);
    }
  }

  // Fallback: use temporary tabs for each protocol activation.
  for (let i = 0; i < protocolUrls.length; i++) {
    try {
      const tempTab = await chrome.tabs.create({ url: protocolUrls[i], active: false });
      setTimeout(() => {
        if (tempTab && typeof tempTab.id === 'number') {
          chrome.tabs.remove(tempTab.id).catch(() => {});
        }
      }, 3000);
    } catch (err) {
      console.warn('[Open in Edge] Could not launch protocol URL:', err.message);
    }
    if (i < protocolUrls.length - 1) {
      await sleep(stepMs);
    }
  }
  return (urls.length - 1) * stepMs;
}

// Setup context menus
async function setupContextMenus() {
  const settings = await getSettings();
  chrome.contextMenus.removeAll(() => {
    if (!settings.showContextMenu) return;

    // Menu: Open page in Edge (page + extension icon)
    chrome.contextMenus.create({
      id: 'open-page-in-edge',
      title: '在 Edge 中打开此页面',
      contexts: ['page', 'action']
    });

    // Menu: Open all tabs of the current window in Edge
    chrome.contextMenus.create({
      id: 'open-all-tabs-in-edge',
      title: '在 Edge 中打开当前窗口所有标签页',
      contexts: ['page', 'tab', 'action']
    });

    // Menu: Open link in Edge
    chrome.contextMenus.create({
      id: 'open-link-in-edge',
      title: '在 Edge 中打开此链接',
      contexts: ['link']
    });
  });
}

// Listener: Extension icon clicked (keeps the original single-tab behavior)
chrome.action.onClicked.addListener(async (tab) => {
  const url = getTabUrl(tab);
  if (!url) return;
  const settings = await getSettings();
  openInEdge(url, tab.id, settings.closeTab);
});

// Listener: Context menu clicked
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'open-all-tabs-in-edge') {
    openAllTabsInEdge(tab ? tab.windowId : undefined, tab ? tab.id : undefined);
    return;
  }

  const settings = await getSettings();
  if (info.menuItemId === 'open-link-in-edge' && info.linkUrl) {
    // Never close current tab when opening a specific link
    openInEdge(info.linkUrl, tab?.id, false);
  } else if (info.menuItemId === 'open-page-in-edge') {
    const pageUrl = info.pageUrl || getTabUrl(tab);
    if (pageUrl) {
      openInEdge(pageUrl, tab?.id, settings.closeTab);
    }
  }
});

// Listener: Keyboard shortcuts
chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'open-all-tabs-in-edge') return;

  let targetTab = tab;
  if (!targetTab) {
    [targetTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  }
  if (targetTab) {
    openAllTabsInEdge(targetTab.windowId, targetTab.id);
  }
});

// Listener: Messages from the options page
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== 'open-all-tabs-in-edge') return false;

  const sourceTabId = sender.tab ? sender.tab.id : null;
  openAllTabsInEdge(message.windowId, sourceTabId)
    .then((result) => sendResponse(Object.assign({ ok: true }, result)))
    .catch((err) => sendResponse({ ok: false, error: err.message }));
  return true;
});

// Listener: Installation & update
chrome.runtime.onInstalled.addListener(() => {
  setupContextMenus();
});

// Listener: Storage changes (e.g. settings updated from options page)
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes.showContextMenu !== undefined) {
    setupContextMenus();
  }
});
