// content.js
console.log("MindSync Pro Content Script Active");

// Listen for messages from the popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "getPageDetails") {
        const title = document.title;
        const url = window.location.href;
        const selection = window.getSelection().toString();

        sendResponse({
            title: title,
            url: url,
            selection: selection
        });
    }
});
