// dashboard.js

let cy = null;
let currentMapId = null;
let maps = {};
let currentTheme = 'default';

const themes = {
    default: {
        nodeBg: '#3b82f6',
        nodeColor: '#cbd5e1', // text color
        edgeColor: '#475569',
        selected: '#a855f7',
        bg: '#111827' // gray-900
    },
    light: {
        nodeBg: '#60a5fa',
        nodeColor: '#1e293b',
        edgeColor: '#94a3b8',
        selected: '#2563eb',
        bg: '#f8fafc' // slate-50
    },
    dark: {
        nodeBg: '#1f2937', // gray-800
        nodeColor: '#e5e7eb',
        edgeColor: '#6b7280',
        selected: '#f59e0b',
        bg: '#000000'
    },
    vibrant: {
        nodeBg: '#ec4899', // pink
        nodeColor: '#ffffff',
        edgeColor: '#fcd34d',
        selected: '#10b981',
        bg: '#1e1b4b' // indigo-950
    }
};

document.addEventListener('DOMContentLoaded', () => {
    loadMaps();
    initListeners();
});

function initCytoscape() {
    cy = cytoscape({
        container: document.getElementById('cy'),
        style: getStylesheet(currentTheme),
        layout: {
            name: 'dagre'
        },
        wheelSensitivity: 0.2
    });

    cy.on('tap', 'node', function (evt) {
        if (evt.originalEvent.ctrlKey || evt.originalEvent.metaKey) {
            const node = evt.target;
            const url = node.data('sourceUrl');
            if (url) {
                window.open(url, '_blank');
            }
        }
    });
}

function getStylesheet(themeName) {
    const t = themes[themeName] || themes.default;
    return [
        {
            selector: 'node',
            style: {
                'background-color': t.nodeBg,
                'label': 'data(label)', // changed from 'text' to 'label' which includes number
                'color': t.nodeColor,
                'text-valign': 'center',
                'text-halign': 'center',
                'text-wrap': 'wrap',
                'text-max-width': '120px',
                'font-size': '12px',
                'shape': 'round-rectangle',
                'width': 'label',
                'height': 'label',
                'padding': '10px'
            }
        },
        {
            selector: 'edge',
            style: {
                'width': 2,
                'line-color': t.edgeColor,
                'target-arrow-color': t.edgeColor,
                'target-arrow-shape': 'triangle',
                'curve-style': 'bezier'
            }
        },
        {
            selector: ':selected',
            style: {
                'background-color': t.selected,
                'line-color': t.selected,
                'target-arrow-color': t.selected,
                'color': t.nodeColor === '#cbd5e1' ? '#white' : t.nodeColor
            }
        }
    ];
}

function initListeners() {
    // Top Bar Actions
    document.getElementById('createMapBtn').addEventListener('click', () => {
        showModal('Create New Map', '', (name) => {
            if (name) createMap(name);
        });
    });

    document.getElementById('renameMapBtn').addEventListener('click', () => {
        if (!currentMapId) return;
        const currentName = maps[currentMapId].name;
        showModal('Rename Map', currentName, (name) => {
            if (name) {
                maps[currentMapId].name = name;
                saveMaps();
                renderMapList();
                document.getElementById('currentMapTitle').textContent = name;
            }
        });
    });

    document.getElementById('deleteMapBtn').addEventListener('click', () => {
        if (!currentMapId) return;
        if (confirm('Are you sure you want to delete this map?')) {
            delete maps[currentMapId];
            saveMaps();
            currentMapId = null;
            renderMapList();
            clearCanvas();
        }
    });

    // Theme Selector
    document.getElementById('themeSelect').addEventListener('change', (e) => {
        currentTheme = e.target.value;
        if (cy) {
            cy.style(getStylesheet(currentTheme));
            // Update background
            document.getElementById('cy').style.backgroundColor = themes[currentTheme].bg;
        }
    });

    // Exports
    document.getElementById('exportPngBtn').addEventListener('click', () => {
        if (!cy) return;
        const png = cy.png({ full: true, scale: 2 });
        downloadFile(png, `mindmap-${Date.now()}.png`);
    });

    document.getElementById('exportJsonBtn').addEventListener('click', () => {
        if (!currentMapId) return;
        const json = JSON.stringify(maps[currentMapId], null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        downloadFile(url, `mindmap-${Date.now()}.json`);
    });

    // Modal
    document.getElementById('modalCancel').addEventListener('click', hideModal);

    // Storage Listener
    chrome.storage.onChanged.addListener((changes, namespace) => {
        if (namespace === 'local' && changes.mindMaps) {
            loadMaps();
        }
    });
}

function downloadFile(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

function loadMaps() {
    chrome.storage.local.get(['mindMaps'], (result) => {
        maps = result.mindMaps || {};
        renderMapList();

        if (!currentMapId) {
            const sortedMaps = Object.values(maps).sort((a, b) => b.created - a.created);
            if (sortedMaps.length > 0) {
                selectMap(sortedMaps[0].id);
            }
        } else if (maps[currentMapId]) {
            // re-render current map to update node numbers if data changed
            renderGraph(maps[currentMapId].nodes);
        }
    });
}

function saveMaps() {
    chrome.storage.local.set({ mindMaps: maps }, () => {
        console.log('Maps saved');
    });
}

function createMap(name) {
    const id = crypto.randomUUID();
    maps[id] = {
        id: id,
        name: name,
        created: Date.now(),
        nodes: []
    };
    saveMaps();
    renderMapList();
    selectMap(id);
}

function renderMapList() {
    const list = document.getElementById('mapList');
    list.innerHTML = '';

    const sortedMaps = Object.values(maps).sort((a, b) => b.created - a.created);

    if (sortedMaps.length === 0) {
        list.innerHTML = `<p class="text-gray-500 text-sm text-center italic mt-4">No maps yet</p>`;
        return;
    }

    sortedMaps.forEach(map => {
        const div = document.createElement('div');
        div.className = `p-3 rounded cursor-pointer transition-colors ${currentMapId === map.id ? 'bg-gray-700 text-white' : 'text-gray-300 hover:bg-gray-700/50'}`;
        div.textContent = map.name;
        div.onclick = () => selectMap(map.id);
        list.appendChild(div);
    });
}

function selectMap(id) {
    currentMapId = id;
    renderMapList();

    const map = maps[id];
    document.getElementById('currentMapTitle').textContent = map.name;
    document.getElementById('renameMapBtn').classList.remove('hidden');
    document.getElementById('deleteMapBtn').classList.remove('hidden');
    document.getElementById('exportControls').classList.remove('hidden');
    document.getElementById('emptyState').classList.add('hidden');

    if (!cy) {
        initCytoscape();
    } else {
        // Force style update in case of theme
        cy.style(getStylesheet(currentTheme));
    }

    // Set background color
    document.getElementById('cy').style.backgroundColor = themes[currentTheme].bg;

    renderGraph(map.nodes);
}

function renderGraph(nodesData) {
    if (!cy) return;

    cy.elements().remove();
    const elements = [];

    // Sort to ensure consistent numbering (e.g. by creation timestamp if available, or just index)
    // We'll use the array index + 1 as the visual identifier
    nodesData.forEach((n, index) => {
        elements.push({
            group: 'nodes',
            data: {
                id: n.id,
                text: n.text || 'Untitled',
                label: `[${index + 1}] ${n.text || 'Untitled'}`, // Add Number
                sourceUrl: n.sourceUrl
            }
        });

        if (n.parentId) {
            elements.push({
                group: 'edges',
                data: {
                    id: `${n.parentId}-${n.id}`,
                    source: n.parentId,
                    target: n.id
                }
            });
        }
    });

    cy.add(elements);
    cy.resize();
    cy.layout({ name: 'dagre', rankDir: 'TB', animate: true, animationDuration: 500, padding: 50 }).run();
    cy.fit();
}

function clearCanvas() {
    if (cy) cy.elements().remove();
    document.getElementById('currentMapTitle').textContent = 'Select a Map';
    document.getElementById('renameMapBtn').classList.add('hidden');
    document.getElementById('deleteMapBtn').classList.add('hidden');
    document.getElementById('exportControls').classList.add('hidden');
    document.getElementById('emptyState').classList.remove('hidden');
}

// Modal Logic
let modalCallback = null;

function showModal(title, defaultValue, callback) {
    document.getElementById('modalTitle').textContent = title;
    const input = document.getElementById('modalInput');
    input.value = defaultValue || '';
    modalCallback = callback;

    document.getElementById('modalOverlay').classList.remove('hidden');
    input.focus();

    input.onkeydown = (e) => {
        if (e.key === 'Enter') handleConfirm();
    };

    const confirmBtn = document.getElementById('modalConfirm');
    const newConfirm = confirmBtn.cloneNode(true);
    confirmBtn.parentNode.replaceChild(newConfirm, confirmBtn);
    newConfirm.addEventListener('click', handleConfirm);
}

function handleConfirm() {
    const val = document.getElementById('modalInput').value.trim();
    if (val && modalCallback) {
        modalCallback(val);
        hideModal();
    }
}

function hideModal() {
    document.getElementById('modalOverlay').classList.add('hidden');
    modalCallback = null;
}
