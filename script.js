/**
 * Modern Kanban Board - Core Logic
 */

// --- Constants & Config ---
const STORAGE_KEY = 'kanban_board_data_v1';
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
let boardData = {
    template: 'custom',
    columns: [],
    // Example Column Structure:
    // { id: 'col-123', title: 'To Do', tasks: [] }
    // Task Structure:
    // { id: 'task-123', content: 'Example', timestamp: Date.now(), enteredFinalColumnAt: null }
};

let editingTaskInfo = null; // { taskId, colIndex } showing modal is for edit

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    loadBoard();
    setupEventListeners();
    // Start the timer check loop
    setInterval(checkTimers, 1000);
});

function setupEventListeners() {
    // Template Selector
    const templateSelector = document.getElementById('board-template');
    if (templateSelector) {
        templateSelector.addEventListener('change', (e) => {
            const newTemplate = e.target.value;

            // If switching to a predefined template (not custom), warn about data loss
            if (newTemplate !== 'custom' && boardData.columns.length > 0) {
                const hasAnyTasks = boardData.columns.some(col => col.tasks.length > 0);
                const message = hasAnyTasks
                    ? "⚠️ Warning: Changing the template will CHANGE all your current columns and also DELETE all tasks!\n\nAre you sure you want to continue?"
                    : "⚠️ Warning: Changing the template will CHANGE all your current columns!\n\nAre you sure you want to continue?";

                if (!confirm(message)) {
                    // User cancelled, revert the dropdown
                    e.target.value = boardData.template;
                    return;
                }
            }

            applyTemplate(newTemplate);
        });
    }

    // Add Task / Edit Task Global Modal
    const modal = document.getElementById('task-modal');
    const addBtn = document.getElementById('add-task-btn');
    const closeBtn = document.querySelector('.close-modal');
    const form = document.getElementById('create-task-form');
    const modalTitle = modal.querySelector('h2');
    const modalSubmitBtn = modal.querySelector('button[type="submit"]');

    addBtn.onclick = () => {
        editingTaskInfo = null; // Reset edit state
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
                // Update existing task
                updateTaskContent(editingTaskInfo.taskId, content);
            } else {
                // Add new task
                addTask(content);
            }
            document.getElementById('task-content').value = '';
            modal.classList.add('hidden');
        }
    };
}

// --- Persistence ---
function saveBoard() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(boardData));
    renderBoard();
}

function loadBoard() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        boardData = JSON.parse(stored);
        const templateSelector = document.getElementById('board-template');
        if (templateSelector) templateSelector.value = boardData.template;
    } else {
        applyTemplate('restaurant'); 
        const templateSelector = document.getElementById('board-template');
        if (templateSelector) templateSelector.value = 'restaurant';
    }
    renderBoard();
}

// --- Core Logic ---

function applyTemplate(templateKey) {
    if (templateKey === 'custom') return;

    const titles = TEMPLATES[templateKey];
    boardData.template = templateKey;
    boardData.columns = titles.map((title, index) => ({
        id: `col-${Date.now()}-${index}`,
        title: title,
        tasks: []
    }));

    saveBoard();
}

function addTask(content) {
    if (boardData.columns.length === 0) return;

    const newTask = {
        id: `task-${Date.now()}`,
        content: content,
        timestamp: Date.now(),
        enteredFinalColumnAt: null
    };

    boardData.columns[0].tasks.push(newTask);
    saveBoard();
}

function updateTaskContent(taskId, newContent) {
    for (const col of boardData.columns) {
        const task = col.tasks.find(t => t.id === taskId);
        if (task) {
            task.content = newContent;
            saveBoard();
            return;
        }
    }
}

// --- Render Logic ---
function renderBoard() {
    const container = document.getElementById('board-container');
    container.innerHTML = '';

    // Render existing columns
    boardData.columns.forEach((col, colIndex) => {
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

        // Listener for title change -> Custom
        const input = colEl.querySelector('.column-title-input');
        input.addEventListener('change', (e) => {
            boardData.columns[colIndex].title = e.target.value;
            boardData.template = 'custom';
            const templateSelector = document.getElementById('board-template');
            if (templateSelector) templateSelector.value = 'custom';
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
    const isFirstColumn = colIndex === 0;
    const isFinalColumn = colIndex === boardData.columns.length - 1;

    // Timer logic visual
    if (isFinalColumn && task.enteredFinalColumnAt) {
        timerHtml = `<div class="timer-badge" id="timer-${task.id}">⏳ <span class="time-left">...</span></div>`;
    }

    // Button Logic
    // FIRST COLUMN: Show Edit, Hide Delete
    // LAST COLUMN: Show Delete
    // MIDDLE: Show neither (just move)
    let leftBtn = '';
    let middleBtn = '';
    let rightBtn = '';

    if (colIndex > 0) {
        leftBtn = `<button class="control-btn" onclick="moveTask('${task.id}', -1)" title="Move Back">←</button>`;
    }

    if (colIndex < boardData.columns.length - 1) {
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

    // Drag API Handlers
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
    boardData.columns.push({
        id: `col-${Date.now()}`,
        title: 'New Column',
        tasks: []
    });
    boardData.template = 'custom';
    const templateSelector = document.getElementById('board-template');
    if (templateSelector) templateSelector.value = 'custom';
    saveBoard();
};

window.deleteColumn = function (colIndex) {
    if (boardData.columns[colIndex].tasks.length > 0) {
        if (!confirm("This column has tasks. Are you sure you want to delete it and all its tasks?")) {
            return;
        }
    }
    boardData.columns.splice(colIndex, 1);
    boardData.template = 'custom';
    const templateSelector = document.getElementById('board-template');
    if (templateSelector) templateSelector.value = 'custom';
    saveBoard();
};

// --- Task Actions ---

window.openEditTaskModal = function (taskId) {
    // Find task
    let task = null;
    let colIndex = -1;
    boardData.columns.forEach((col, idx) => {
        const found = col.tasks.find(t => t.id === taskId);
        if (found) {
            task = found;
            colIndex = idx;
        }
    });

    if (!task) return;

    // Setup Validation: Can only edit in first column? 
    // User requested: "when the task generated is still in the first columns... show a edit button"
    // So we only show the button there. No extra validation needed here if hidden elsewhere.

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
    // Find task
    let currentColIndex = -1;
    let taskIndex = -1;
    let task = null;

    boardData.columns.forEach((col, cIndex) => {
        const tIndex = col.tasks.findIndex(t => t.id === taskId);
        if (tIndex !== -1) {
            currentColIndex = cIndex;
            taskIndex = tIndex;
            task = col.tasks[tIndex];
        }
    });

    if (!task) return;

    const newColIndex = currentColIndex + direction;

    if (newColIndex < 0 || newColIndex >= boardData.columns.length) return;

    boardData.columns[currentColIndex].tasks.splice(taskIndex, 1);

    const isFinalColumn = newColIndex === boardData.columns.length - 1;
    if (isFinalColumn) {
        task.enteredFinalColumnAt = Date.now();
    } else {
        task.enteredFinalColumnAt = null;
    }

    boardData.columns[newColIndex].tasks.push(task);
    saveBoard();
};

window.deleteTask = function (taskId) {
    // Bug Fix: Check if confirmed, then find and splice.
    // Explicitly iterating to find.
    if (!confirm("Are you sure you want to delete this task?")) return;
    performDelete(taskId);
};

function performDelete(taskId) {
    let found = false;
    boardData.columns.forEach(col => {
        const tIndex = col.tasks.findIndex(t => t.id === taskId);
        if (tIndex !== -1) {
            col.tasks.splice(tIndex, 1);
            found = true;
        }
    });

    if (found) {
        saveBoard();
    } else {
        console.error("Task not found for deletion:", taskId);
    }
}

function checkTimers() {
    if (boardData.columns.length === 0) return;
    const finalCol = boardData.columns[boardData.columns.length - 1];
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
