/**
 * Modern Kanban Board - Core Logic
 */

import { db } from './firebase-config.js';
import { doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/11.2.0/firebase-firestore.js";
import { requireAuth, logout } from './auth.js';

// --- Auth Check ---
const currentUser = requireAuth();
const USER_ID = currentUser.userId;

// --- Constants & Config ---
const TIMER_DURATION_MS = 20 * 60 * 1000; // 20 minutes
const TEMPLATES = {
    custom: ['To Do', 'In Progress', 'Done'],
    restaurant: ['Ordered', 'Cooking', 'Served', 'Paid', 'All Done'],
    software: ['Backlog', 'Ready', 'In Progress', 'Code Review', 'All Done'],
    todo: ['To Do', 'Doing', 'Done'],
    project: ['Concept', 'Planning', 'Development', 'Testing', 'Launch'],
    content: ['Ideas', 'Drafting', 'Review', 'Graphics', 'Published'],
    sales: ['New Lead', 'Contacted', 'Proposal', 'Negotiation', 'Closed'],
    event: ['Planning', 'Logistics', 'Marketing', 'Execution', 'Post-Event']
};

// --- State Management ---
// New Structure: { activeTemplate: 'string', savedBoards: { 'templateKey': [columns...] } }
let appData = {
    activeTemplate: 'custom',
    savedBoards: {}
};

let editingTaskInfo = null;

// --- Initialization ---
document.addEventListener('DOMContentLoaded', async () => {
    setupUI();
    await loadBoard();
    setupEventListeners();
    setInterval(checkTimers, 1000);
});

function setupUI() {
    // Logout button is now static in HTML
    const logoutBtn = document.getElementById('logout-btn-main');
    if (logoutBtn) {
        logoutBtn.onclick = logout;
    }
}

function setupEventListeners() {
    const templateSelector = document.getElementById('board-template');
    if (templateSelector) {
        templateSelector.addEventListener('change', (e) => {
            const newTemplate = e.target.value;
            switchTemplate(newTemplate);
        });
    }

    const modal = document.getElementById('task-modal');
    const addBtn = document.getElementById('add-task-btn');
    const closeBtn = document.querySelector('.close-modal');
    const form = document.getElementById('create-task-form');
    const modalTitle = modal.querySelector('h2');
    const modalSubmitBtn = modal.querySelector('button[type="submit"]');

    addBtn.onclick = () => {
        editingTaskInfo = null;
        modalTitle.textContent = "Create New Task";
        modalSubmitBtn.textContent = "Add to First Column";
        document.getElementById('task-content').value = '';
        modal.classList.remove('hidden');
        document.getElementById('task-content').focus();
    };

    closeBtn.onclick = () => modal.classList.add('hidden');

    window.onclick = (event) => {
        if (event.target === modal) modal.classList.add('hidden');
    };

    form.onsubmit = (e) => {
        e.preventDefault();
        const content = document.getElementById('task-content').value;
        if (content.trim()) {
            if (editingTaskInfo) {
                updateTaskContent(editingTaskInfo.taskId, content);
            } else {
                addTask(content);
            }
            document.getElementById('task-content').value = '';
            modal.classList.add('hidden');
        }
    };
}

// --- Persistence (Firebase) ---
async function saveBoard() {
    try {
        const boardRef = doc(db, "boards", USER_ID);
        await setDoc(boardRef, appData);
        // UI update not strictly needed here as local state is already updated, but good for sync?
        // Actually, renderBoard covers local state. 
        console.log("Board saved.");
    } catch (error) {
        console.error("Error saving board:", error);
    }
}

async function loadBoard() {
    try {
        const boardRef = doc(db, "boards", USER_ID);
        const docSnap = await getDoc(boardRef);

        if (docSnap.exists()) {
            const data = docSnap.data();
            // Migration check: if old structure (no savedBoards), convert it
            if (!data.savedBoards && data.columns) {
                appData = {
                    activeTemplate: data.template || 'custom',
                    savedBoards: {
                        [data.template || 'custom']: data.columns
                    }
                };
            } else {
                appData = data;
            }
        } else {
            // New user defaults
            appData = {
                activeTemplate: 'restaurant',
                savedBoards: {}
            };
            // Initialize default board
            appData.savedBoards['restaurant'] = createDefaultColumns('restaurant');
        }

        // Update UI
        const templateSelector = document.getElementById('board-template');
        if (templateSelector) templateSelector.value = appData.activeTemplate;

        // Ensure current board exists (if corrupted or something)
        if (!getCurrentColumns()) {
            appData.savedBoards[appData.activeTemplate] = createDefaultColumns(appData.activeTemplate);
        }

        renderBoard();

    } catch (error) {
        console.error("Error loading board:", error);
        alert("Failed to load your board.");
    }
}

// --- Core Logic ---

function getCurrentColumns() {
    return appData.savedBoards[appData.activeTemplate];
}

function createDefaultColumns(templateKey) {
    const titles = TEMPLATES[templateKey] || TEMPLATES['custom'];
    return titles.map((title, index) => ({
        id: `col-${Date.now()}-${index}`,
        title: title,
        tasks: []
    }));
}

function switchTemplate(newTemplate) {
    appData.activeTemplate = newTemplate;

    // Check if we have data for this template
    if (!appData.savedBoards[newTemplate]) {
        appData.savedBoards[newTemplate] = createDefaultColumns(newTemplate);
    }

    renderBoard();
    saveBoard();
}

function addTask(content) {
    const columns = getCurrentColumns();
    if (!columns || columns.length === 0) return;

    const newTask = {
        id: `task-${Date.now()}`,
        content: content,
        timestamp: Date.now(),
        enteredFinalColumnAt: null
    };

    columns[0].tasks.push(newTask);
    renderBoard(); // Update UI immediately
    saveBoard();
}

function updateTaskContent(taskId, newContent) {
    const columns = getCurrentColumns();
    for (const col of columns) {
        const task = col.tasks.find(t => t.id === taskId);
        if (task) {
            task.content = newContent;
            renderBoard();
            saveBoard();
            return;
        }
    }
}

// --- Render Logic ---
function renderBoard() {
    const container = document.getElementById('board-container');
    container.innerHTML = '';

    const columns = getCurrentColumns();

    // Render existing columns
    columns.forEach((col, colIndex) => {
        const colEl = document.createElement('div');
        colEl.className = 'column';
        colEl.innerHTML = `
            <div class="column-header">
                <div class="column-header-top">
                    <input type="text" class="column-title-input" value="${col.title}" data-col-index="${colIndex}">
                    <div class="column-header-controls">
                        <span class="count">${col.tasks.length}</span>
                        <button class="control-btn delete-btn" onclick="deleteColumn(${colIndex})" title="Delete Column">🗑</button>
                    </div>
                </div>
            </div>
            <div class="task-list" id="${col.id}" data-col-index="${colIndex}">
                <!-- Tasks go here -->
            </div>
        `;

        // Listener for title change
        const input = colEl.querySelector('.column-title-input');
        input.addEventListener('change', (e) => {
            columns[colIndex].title = e.target.value;
            // If we are in a preset, renaming theoretically makes it "custom" 
            // BUT, user wants to save state per board. 
            // Let's keep it under the current template key for now to avoid complexity of "renaming the board key".
            saveBoard();
        });

        setupColumnDragListeners(colEl, colIndex);

        const taskList = colEl.querySelector('.task-list');
        col.tasks.forEach(task => {
            const taskEl = createTaskElement(task, colIndex);
            taskList.appendChild(taskEl);
        });

        container.appendChild(colEl);
    });

    // Render "Add Column" button
    const addColContainer = document.createElement('div');
    addColContainer.className = 'add-column-container';
    addColContainer.onclick = addNewColumn;
    addColContainer.innerHTML = `
        <div class="add-column-btn-text">
            <span class="plus-icon">+</span>
            <span>Add Column</span>
        </div>
    `;
    container.appendChild(addColContainer);
}

function createTaskElement(task, colIndex) {
    const el = document.createElement('div');
    el.className = 'task-card';
    el.draggable = true;
    el.id = task.id;

    let timerHtml = '';
    const columns = getCurrentColumns();
    const isFirstColumn = colIndex === 0;
    const isFinalColumn = colIndex === columns.length - 1;

    // Timer logic visual
    if (isFinalColumn && task.enteredFinalColumnAt) {
        timerHtml = `<div class="timer-badge" id="timer-${task.id}">⏳ <span class="time-left">...</span></div>`;
    }

    let leftBtn = '';
    let middleBtn = '';
    let rightBtn = '';

    if (colIndex > 0) {
        leftBtn = `<button class="control-btn" onclick="moveTask('${task.id}', -1)" title="Move Back">←</button>`;
    }

    if (colIndex < columns.length - 1) {
        rightBtn = `<button class="control-btn" onclick="moveTask('${task.id}', 1)" title="Move Forward">→</button>`;
    }

    if (isFirstColumn) {
        middleBtn = `<button class="control-btn edit-btn" onclick="openEditTaskModal('${task.id}')" title="Edit">✎</button>`;
    } else if (isFinalColumn) {
        middleBtn = `<button class="control-btn delete-btn" onclick="deleteTask('${task.id}')" title="Delete">🗑</button>`;
    }

    el.innerHTML = `
        <div class="task-content">${task.content}</div>
        <div class="task-meta">
            <span>#${task.id.slice(-4)}</span>
            ${timerHtml}
        </div>
        <div class="task-controls">
            ${leftBtn}
            ${middleBtn}
            ${rightBtn}
        </div>
    `;

    el.addEventListener('dragstart', (e) => {
        el.classList.add('dragging');
        e.dataTransfer.setData('text/plain', JSON.stringify({
            taskId: task.id,
            originColIndex: colIndex
        }));
        e.dataTransfer.effectAllowed = 'move';
    });

    el.addEventListener('dragend', () => {
        el.classList.remove('dragging');
        document.querySelectorAll('.column').forEach(c => c.classList.remove('drag-over'));
    });

    return el;
}

// --- Column Management ---

window.addNewColumn = function () {
    const columns = getCurrentColumns();
    columns.push({
        id: `col-${Date.now()}`,
        title: 'New Column',
        tasks: []
    });
    renderBoard();
    saveBoard();
};

window.deleteColumn = function (colIndex) {
    const columns = getCurrentColumns();
    if (columns[colIndex].tasks.length > 0) {
        if (!confirm("This column has tasks. Are you sure you want to delete it and all its tasks?")) {
            return;
        }
    }
    columns.splice(colIndex, 1);
    renderBoard();
    saveBoard();
};

// --- Task Actions ---

window.openEditTaskModal = function (taskId) {
    let task = null;
    let colIndex = -1;
    const columns = getCurrentColumns();

    columns.forEach((col, idx) => {
        const found = col.tasks.find(t => t.id === taskId);
        if (found) {
            task = found;
            colIndex = idx;
        }
    });

    if (!task) return;

    editingTaskInfo = { taskId, colIndex };
    const modal = document.getElementById('task-modal');
    const modalTitle = modal.querySelector('h2');
    const modalSubmitBtn = modal.querySelector('button[type="submit"]');

    modalTitle.textContent = "Edit Task";
    modalSubmitBtn.textContent = "Save Changes";
    document.getElementById('task-content').value = task.content;

    modal.classList.remove('hidden');
    document.getElementById('task-content').focus();
};

window.moveTask = function (taskId, direction) {
    let currentColIndex = -1;
    let taskIndex = -1;
    let task = null;
    const columns = getCurrentColumns();

    columns.forEach((col, cIndex) => {
        const tIndex = col.tasks.findIndex(t => t.id === taskId);
        if (tIndex !== -1) {
            currentColIndex = cIndex;
            taskIndex = tIndex;
            task = col.tasks[tIndex];
        }
    });

    if (!task) return;

    const newColIndex = currentColIndex + direction;

    if (newColIndex < 0 || newColIndex >= columns.length) return;

    columns[currentColIndex].tasks.splice(taskIndex, 1);

    const isFinalColumn = newColIndex === columns.length - 1;
    if (isFinalColumn) {
        task.enteredFinalColumnAt = Date.now();
    } else {
        task.enteredFinalColumnAt = null;
    }

    columns[newColIndex].tasks.push(task);
    renderBoard();
    saveBoard();
};

window.deleteTask = function (taskId) {
    if (!confirm("Are you sure you want to delete this task?")) return;
    performDelete(taskId);
};

function performDelete(taskId) {
    let found = false;
    const columns = getCurrentColumns();
    columns.forEach(col => {
        const tIndex = col.tasks.findIndex(t => t.id === taskId);
        if (tIndex !== -1) {
            col.tasks.splice(tIndex, 1);
            found = true;
        }
    });

    if (found) {
        renderBoard();
        saveBoard();
    } else {
        console.error("Task not found for deletion:", taskId);
    }
}

function checkTimers() {
    const columns = getCurrentColumns();
    if (!columns || columns.length === 0) return;
    const finalCol = columns[columns.length - 1];
    let changed = false;

    const now = Date.now();

    for (let i = finalCol.tasks.length - 1; i >= 0; i--) {
        const task = finalCol.tasks[i];
        if (task.enteredFinalColumnAt) {
            const elapsed = now - task.enteredFinalColumnAt;
            const remaining = TIMER_DURATION_MS - elapsed;

            if (remaining <= 0) {
                finalCol.tasks.splice(i, 1);
                changed = true;
            } else {
                const timerEl = document.querySelector(`#timer-${task.id} .time-left`);
                if (timerEl) {
                    const mins = Math.floor(remaining / 60000);
                    const secs = Math.floor((remaining % 60000) / 1000);
                    timerEl.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
                }
            }
        }
    }

    if (changed) {
        saveBoard();
    }
}

function setupColumnDragListeners(colEl, colIndex) {
    colEl.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        colEl.classList.add('drag-over');
    });

    colEl.addEventListener('dragleave', () => {
        colEl.classList.remove('drag-over');
    });

    colEl.addEventListener('drop', (e) => {
        e.preventDefault();
        colEl.classList.remove('drag-over');

        try {
            const data = JSON.parse(e.dataTransfer.getData('text/plain'));
            const taskId = data.taskId;
            const originColIndex = data.originColIndex;

            if (Math.abs(colIndex - originColIndex) === 1) {
                const direction = colIndex - originColIndex;
                window.moveTask(taskId, direction);
            }
        } catch (err) {
            console.error("Drop parsing error", err);
        }
    });
}
