// popup.js

let currentTab = null;
let allMaps = {};

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Get Current Tab Info
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTab = tab;

    if (currentTab) {
        document.getElementById('pageTitle').textContent = currentTab.title;
        document.getElementById('pageUrl').textContent = currentTab.url;
        document.getElementById('nodeText').value = currentTab.title; // Default text
    }

    // 2. Load Maps
    loadMaps();

    // 3. Listeners
    document.getElementById('openDashboard').addEventListener('click', () => {
        chrome.runtime.sendMessage({ action: "openDashboard" });
        window.close();
    });

    document.getElementById('mapSelect').addEventListener('change', (e) => {
        populateParentSelect(e.target.value);
    });

    document.getElementById('addChildBtn').addEventListener('click', () => addNode('child'));
    document.getElementById('addSiblingBtn').addEventListener('click', () => addNode('sibling'));
});

function loadMaps() {
    chrome.storage.local.get(['mindMaps'], (result) => {
        allMaps = result.mindMaps || {};
        const select = document.getElementById('mapSelect');
        const mapIds = Object.keys(allMaps);

        if (mapIds.length === 0) {
            document.getElementById('noMapsWarning').classList.remove('hidden');
            document.getElementById('addChildBtn').disabled = true;
            document.getElementById('addSiblingBtn').disabled = true;
            return;
        }

        mapIds.forEach(id => {
            const opt = document.createElement('option');
            opt.value = id;
            opt.textContent = allMaps[id].name;
            select.appendChild(opt);
        });

        // Auto-select most recent? Or last used?
        // simple logic: select first
        if (mapIds.length > 0) {
            select.value = mapIds[0];
            populateParentSelect(mapIds[0]);
        }
    });
}

function populateParentSelect(mapId) {
    const parentSelect = document.getElementById('parentSelect');
    parentSelect.innerHTML = '<option value="">No Parent (Root Node)</option>';
    parentSelect.disabled = false;

    const map = allMaps[mapId];
    if (!map || !map.nodes) return;

    // Simple flat list for now. Could be indented in future.
    map.nodes.forEach((node, index) => {
        const opt = document.createElement('option');
        opt.value = node.id;
        // Truncate text if too long, include number [i+1]
        const cleanText = node.text.length > 35 ? node.text.substring(0, 32) + '...' : node.text;
        opt.textContent = `[${index + 1}] ${cleanText}`;
        parentSelect.appendChild(opt);
    });
}

function addNode(type) {
    const mapId = document.getElementById('mapSelect').value;
    const selectedParentId = document.getElementById('parentSelect').value || null;
    const text = document.getElementById('nodeText').value.trim();

    if (!mapId || !text) {
        showStatus('Please select a map and enter text.', 'text-red-400');
        return;
    }

    let finalParentId = selectedParentId;

    // Logic for Sibling:
    // If user selected Node A, and clicks "Add Sibling", we want the new node to have the SAME parent as Node A.
    // If selectedParentId is null (Root), "Add Sibling" also means Root (null).
    if (type === 'sibling' && selectedParentId) {
        const map = allMaps[mapId];
        const selectedNode = map.nodes.find(n => n.id === selectedParentId);
        if (selectedNode) {
            finalParentId = selectedNode.parentId;
        } else {
            // Should not happen, but fallback
            finalParentId = null;
        }
    }

    const newNode = {
        id: crypto.randomUUID(),
        text: text,
        parentId: finalParentId,
        timestamp: Date.now(),
        sourceUrl: currentTab.url,
        sourceTitle: currentTab.title
    };

    // Update local state
    if (!allMaps[mapId].nodes) allMaps[mapId].nodes = [];
    allMaps[mapId].nodes.push(newNode);

    // Save to storage
    chrome.storage.local.set({ mindMaps: allMaps }, () => {
        showStatus('Node added successfully!', 'text-green-400');
        setTimeout(() => window.close(), 1000);
    });
}

function showStatus(msg, className) {
    const el = document.getElementById('statusMsg');
    el.textContent = msg;
    el.className = `mt-3 text-center text-xs h-4 ${className}`;
}
