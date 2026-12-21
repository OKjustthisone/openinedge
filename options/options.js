/**
 * Open in Microsoft Edge - Options Logic
 */

document.addEventListener('DOMContentLoaded', async () => {
  const closeTabInput = document.getElementById('closeTab');
  const closeAllTabsInput = document.getElementById('closeAllTabs');
  const openAllInNewWindowInput = document.getElementById('openAllInNewWindow');
  const showContextMenuInput = document.getElementById('showContextMenu');
  const modeProtocolInput = document.getElementById('modeProtocol');
  const modeNativeInput = document.getElementById('modeNative');
  const modeProtocolCard = document.getElementById('modeProtocolCard');
  const modeNativeCard = document.getElementById('modeNativeCard');
  const nativeInstructions = document.getElementById('nativeInstructions');
  const openShortcutsBtn = document.getElementById('openShortcutsBtn');
  const openAllTabsBtn = document.getElementById('openAllTabsBtn');
  const tabCountDesc = document.getElementById('tabCountDesc');
  const testNativeBtn = document.getElementById('testNativeBtn');
  const nativeStatus = document.getElementById('nativeStatus');
  const toast = document.getElementById('toast');

  let toastTimer = null;

  // Show auto-save toast
  function showToast(msg = '设置已保存') {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2200);
  }

  // Update card selected UI state
  function updateModeCardUI(useNative) {
    if (useNative) {
      modeNativeCard.classList.add('selected');
      modeProtocolCard.classList.remove('selected');
      nativeInstructions.style.display = 'block';
    } else {
      modeProtocolCard.classList.add('selected');
      modeNativeCard.classList.remove('selected');
      nativeInstructions.style.display = 'none';
    }
  }

  // Same URL check as background.js
  function isValidWebUrl(url) {
    if (!url || typeof url !== 'string') return false;
    const lower = url.toLowerCase().trim();
    return lower.startsWith('http://') || lower.startsWith('https://') ||
      lower.startsWith('ftp://') || lower.startsWith('file:///');
  }

  // Resolve the normal browser window that should be used for batch opening
  async function getTargetWindow() {
    const current = await chrome.windows.getCurrent();
    if (current && current.id !== undefined && current.type === 'normal') {
      return current;
    }
    return chrome.windows.getLastFocused({ windowTypes: ['normal'] });
  }

  // Show how many tabs of the current window can be sent to Edge
  async function updateTabCount() {
    try {
      const win = await getTargetWindow();
      if (!win || win.id === undefined) {
        tabCountDesc.textContent = '未找到可用的浏览器窗口。';
        openAllTabsBtn.disabled = true;
        return;
      }
      const tabs = await chrome.tabs.query({ windowId: win.id });
      const openable = tabs.filter((tab) => isValidWebUrl(tab.url) || isValidWebUrl(tab.pendingUrl));
      if (openable.length === 0) {
        tabCountDesc.textContent = `当前窗口共 ${tabs.length} 个标签页，暂无可发送到 Edge 的普通网页。`;
        openAllTabsBtn.disabled = true;
        return;
      }
      const skipped = tabs.length - openable.length;
      tabCountDesc.textContent = `当前窗口共 ${tabs.length} 个标签页，其中 ${openable.length} 个将发送到 Edge` +
        (skipped > 0 ? `（自动跳过 ${skipped} 个内部页面）` : '') + '。';
      openAllTabsBtn.disabled = false;
    } catch (err) {
      tabCountDesc.textContent = '无法读取当前窗口标签页：' + err.message;
      openAllTabsBtn.disabled = true;
    }
  }

  // Load saved settings
  const defaults = {
    closeTab: false,
    closeAllTabs: false,
    openAllInNewWindow: true,
    showContextMenu: true,
    useNativeHost: false
  };

  chrome.storage.sync.get(defaults, (items) => {
    closeTabInput.checked = !!items.closeTab;
    closeAllTabsInput.checked = !!items.closeAllTabs;
    openAllInNewWindowInput.checked = items.openAllInNewWindow !== false;
    showContextMenuInput.checked = items.showContextMenu !== false;

    if (items.useNativeHost) {
      modeNativeInput.checked = true;
      updateModeCardUI(true);
    } else {
      modeProtocolInput.checked = true;
      updateModeCardUI(false);
    }
  });

  // Save changes on toggle
  closeTabInput.addEventListener('change', () => {
    chrome.storage.sync.set({ closeTab: closeTabInput.checked }, () => {
      showToast('设置已更新：' + (closeTabInput.checked ? '打开后将自动关闭标签页' : '打开后保留标签页'));
    });
  });

  closeAllTabsInput.addEventListener('change', () => {
    chrome.storage.sync.set({ closeAllTabs: closeAllTabsInput.checked }, () => {
      showToast('设置已更新：' + (closeAllTabsInput.checked ? '批量打开后将关闭这些标签页' : '批量打开后保留标签页'));
    });
  });

  openAllInNewWindowInput.addEventListener('change', () => {
    chrome.storage.sync.set({ openAllInNewWindow: openAllInNewWindowInput.checked }, () => {
      showToast('设置已更新：' + (openAllInNewWindowInput.checked ? '批量打开时使用新的 Edge 窗口' : '批量打开时使用当前 Edge 窗口'));
    });
  });

  showContextMenuInput.addEventListener('change', () => {
    chrome.storage.sync.set({ showContextMenu: showContextMenuInput.checked }, () => {
      showToast('设置已更新：' + (showContextMenuInput.checked ? '已启用右键菜单' : '已禁用右键菜单'));
    });
  });

  // Mode changes
  function onModeChange() {
    const useNative = modeNativeInput.checked;
    updateModeCardUI(useNative);
    chrome.storage.sync.set({ useNativeHost: useNative }, () => {
      showToast('模式已切换：' + (useNative ? 'Native Messaging 本地宿主模式' : '系统协议模式'));
    });
  }

  modeProtocolInput.addEventListener('change', onModeChange);
  modeNativeInput.addEventListener('change', onModeChange);

  // Shortcut page button
  openShortcutsBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
  });

  // Batch open button
  openAllTabsBtn.addEventListener('click', async () => {
    const originalText = openAllTabsBtn.textContent.trim();
    openAllTabsBtn.disabled = true;
    openAllTabsBtn.textContent = '正在打开…';

    try {
      const win = await getTargetWindow();
      if (!win || win.id === undefined) {
        throw new Error('未找到可用的浏览器窗口');
      }

      chrome.runtime.sendMessage({ type: 'open-all-tabs-in-edge', windowId: win.id }, (response) => {
        openAllTabsBtn.disabled = false;
        openAllTabsBtn.textContent = originalText;

        if (chrome.runtime.lastError) {
          showToast('打开失败：' + chrome.runtime.lastError.message);
          return;
        }
        if (!response || !response.ok) {
          showToast('打开失败：' + ((response && response.error) || '未知错误'));
          return;
        }
        if (!response.opened) {
          showToast('当前窗口没有可发送到 Edge 的普通网页');
          return;
        }

        const skippedText = response.skipped > 0 ? `，跳过 ${response.skipped} 个内部页面` : '';
        const modeText = response.mode === 'native' ? '（Native 模式）' : '（协议模式）';
        showToast(`已在 Edge 中打开 ${response.opened} 个标签页${skippedText}${modeText}`);
        updateTabCount();
      });
    } catch (err) {
      openAllTabsBtn.disabled = false;
      openAllTabsBtn.textContent = originalText;
      showToast('打开失败：' + err.message);
    }
  });

  // Test Native Messaging Host connectivity
  testNativeBtn.addEventListener('click', () => {
    nativeStatus.className = 'status-text';
    nativeStatus.textContent = '正在检测宿主连接...';

    try {
      chrome.runtime.sendNativeMessage(
        'com.openinedge.nativehost',
        { ping: true },
        (response) => {
          if (chrome.runtime.lastError) {
            nativeStatus.className = 'status-text err';
            nativeStatus.textContent = '❌ 未检测到宿主（请先运行 native-host/install.bat）';
          } else if (response && response.status === 'ok') {
            nativeStatus.className = 'status-text ok';
            nativeStatus.textContent = '✅ 宿主连接正常！';
          } else {
            nativeStatus.className = 'status-text err';
            nativeStatus.textContent = '⚠️ 宿主响应异常';
          }
        }
      );
    } catch (e) {
      nativeStatus.className = 'status-text err';
      nativeStatus.textContent = '❌ 调用失败：' + e.message;
    }
  });

  // Keep the tab counter reasonably fresh
  updateTabCount();
  window.addEventListener('focus', updateTabCount);
  chrome.tabs.onCreated.addListener(updateTabCount);
  chrome.tabs.onRemoved.addListener(updateTabCount);
});
