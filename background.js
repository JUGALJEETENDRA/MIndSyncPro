// background.js

chrome.action.onClicked.addListener((tab) => {
  // This listener is only valid if default_popup is NOT set in manifest.
  // Since we have a popup, this might not trigger on icon click, 
  // but we keep it for potential context menu or shortcut usage.
});

// Listen for messages from popup or content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "openDashboard") {
    chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") });
  }
});

// Installation/Update handler
chrome.runtime.onInstalled.addListener(() => {
  console.log("MindSync Pro installed.");
  // Initialize storage if needed
  chrome.storage.local.get(['mindMaps'], (result) => {
    if (!result.mindMaps) {
      chrome.storage.local.set({ mindMaps: {} });
    }
  });
});
