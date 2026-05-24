let applicationsData = [];
let currentSelectedAppId = null;
let currentSelectedSubcatId = null;
const API_BASE = "http://localhost:5000/api";

// Synchronize frontend structural state with backend API data source
async function syncLocalDataState() {
    try {
        const res = await fetch(`${API_BASE}/applications`);
        applicationsData = await res.json();
        initializeTree();
        
        // Keep the active view updated if a panel context is currently open
        if (currentSelectedAppId) {
            if (currentSelectedSubcatId) {
                viewSubcategoryDetails(currentSelectedAppId, currentSelectedSubcatId);
            } else {
                viewAppDetails(currentSelectedAppId, 'all');
            }
        }
    } catch (err) {
        console.error("Database structural state ingestion failure:", err);
    }
}

// Live Clock Sync 
function updateWorldClocks() {
    const timeOptions = { hour: '2-digit', minute: '2-digit', hour12: true };
    document.getElementById('clock-ssf').innerText = new Intl.DateTimeFormat('en-US', { ...timeOptions, timeZone: 'America/Los_Angeles' }).format(new Date());
    document.getElementById('clock-madrid').innerText = new Intl.DateTimeFormat('en-US', { ...timeOptions, timeZone: 'Europe/Madrid' }).format(new Date());
    document.getElementById('clock-india').innerText = new Intl.DateTimeFormat('en-US', { ...timeOptions, timeZone: 'Asia/Kolkata' }).format(new Date());
}

// Time Planner Conversion Tool Logic
function convertTime() {
    const inputTime = document.getElementById('converterTime').value;
    const sourceZone = document.getElementById('converterSource').value;
    if (!inputTime) return;

    const [hours, minutes] = inputTime.split(':');
    const now = new Date();

    const tzDate = new Date(now.toLocaleString('en-US', { timeZone: sourceZone }));
    const utcDate = new Date(now.toLocaleString('en-US', { timeZone: 'UTC' }));
    const diffMs = tzDate.getTime() - utcDate.getTime();

    const baseUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hours, minutes));
    const calculatedDateObject = new Date(baseUtc.getTime() - diffMs);

    const printOptions = { hour: '2-digit', minute: '2-digit', hour12: true };
    document.getElementById('res-ssf').innerText = new Intl.DateTimeFormat('en-US', { ...printOptions, timeZone: 'America/Los_Angeles' }).format(calculatedDateObject);
    document.getElementById('res-madrid').innerText = new Intl.DateTimeFormat('en-US', { ...printOptions, timeZone: 'Europe/Madrid' }).format(calculatedDateObject);
    document.getElementById('res-india').innerText = new Intl.DateTimeFormat('en-US', { ...printOptions, timeZone: 'Asia/Kolkata' }).format(calculatedDateObject);
}

// Build and Render the Sidebar Tree Menu
function initializeTree() {
    const treeRoot = document.getElementById("applicationTree");
    treeRoot.innerHTML = "";
    applicationsData.forEach(app => {
        const li = document.createElement("li");
        li.className = "tree-node";
        li.setAttribute("data-name", app.name.toLowerCase());

        let subcatLeafNodesHtml = "";
        if (app.subcategories && app.subcategories.length > 0) {
            app.subcategories.forEach(sub => {
                subcatLeafNodesHtml += `
                    <li class="leaf-node subcat-leaf" id="leaf-sub-${sub.id}" onclick="viewSubcategoryDetails(${app.id}, ${sub.id}); event.stopPropagation();">
                        📂 ${sub.name}
                    </li>`;
            });
        }

        const isCurrentlySelected = currentSelectedAppId === app.id;

        li.innerHTML = `
            <div class="tree-label ${isCurrentlySelected ? 'active' : ''}" id="label-${app.id}" onclick="toggleTreeNode(this, ${app.id})">
                <span class="arrow ${isCurrentlySelected ? '' : 'collapsed'}">▼</span>
                📁 <strong>${app.name}</strong>
            </div>
            <ul class="tree-children ${isCurrentlySelected ? '' : 'hidden'}">
                <li class="leaf-node core-leaf" id="leaf-core-${app.id}" onclick="viewAppDetails(${app.id}, 'info'); event.stopPropagation();">ℹ️ Core Specifications</li>
                <li class="leaf-node task-leaf" id="leaf-task-${app.id}" onclick="viewAppDetails(${app.id}, 'tasks'); event.stopPropagation();">📋 Operational Tasks</li>
                ${subcatLeafNodesHtml}
            </ul>`;
        treeRoot.appendChild(li);
    });
}

function toggleTreeNode(element, appId) {
    const arrow = element.querySelector(".arrow");
    const childrenContainer = element.nextElementSibling;
    document.querySelectorAll('.tree-label').forEach(el => el.classList.remove('active'));
    element.classList.add('active');

    if (childrenContainer.classList.contains("hidden")) {
        childrenContainer.classList.remove("hidden");
        arrow.classList.remove("collapsed");
    } else {
        childrenContainer.classList.add("hidden");
        arrow.classList.add("collapsed");
    }
    viewAppDetails(appId, 'all');
}

function highlightActiveLeaf(elementId) {
    document.querySelectorAll('.leaf-node').forEach(el => el.classList.remove('active-leaf'));
    const activeLeaf = document.getElementById(elementId);
    if(activeLeaf) activeLeaf.classList.add('active-leaf');
}

// Special Field Formatting Renders (Links and Badges)
function renderValueContent(key, value) {
    if (!value) return "-";
    if (key.toLowerCase().includes('link') || value.startsWith('http://') || value.startsWith('https://')) {
        return `<a href="${value}" target="_blank">Open Remote Link</a>`;
    }
    if (key.toLowerCase().includes('licensing')) {
        let cls = value.toLowerCase() === 'yes' ? 'badge-yes' : 'badge-no';
        return `<span class="badge ${cls}">${value}</span>`;
    }
    return value;
}

// View App Details Dashboard Panel Contexts
function viewAppDetails(appId, focalSection) {
    currentSelectedAppId = appId;
    currentSelectedSubcatId = null;
    const app = applicationsData.find(a => a.id === appId);
    if (!app) return;

    document.getElementById("emptyState").style.display = "none";
    document.getElementById("subcategoryData").style.display = "none";
    document.getElementById("dashboardData").style.display = "flex";

    if (focalSection === 'tasks') highlightActiveLeaf(`leaf-task-${appId}`);
    else highlightActiveLeaf(`leaf-core-${appId}`);

    document.getElementById("appNameTitle").innerText = app.name;
    document.getElementById("appDomainHeader").innerText = app.domain || "Unassigned Domain Context";

    renderCoreSpecsGrid(app);
    renderServerEnvsGrid(app);
    renderTasksTable(app);
}

// Render Core Specifications Grid Card Properties
function renderCoreSpecsGrid(app) {
    const grid = document.getElementById("coreSpecsGrid");
    grid.innerHTML = "";
    if(!app.coreSpecs || app.coreSpecs.length === 0) {
        grid.innerHTML = `<div class="field-value grid-full-width" style="color:var(--text-light)">No custom specification attributes documented.</div>`;
        return;
    }
    app.coreSpecs.forEach((spec) => {
        const isFullWidth = spec.key.toLowerCase().includes('description') || spec.value.length > 50;
        grid.innerHTML += `
            <div class="info-field ${isFullWidth ? 'grid-full-width' : ''}">
                <div class="field-header-row">
                    <span class="field-label">${spec.key}</span>
                </div>
                <div class="field-value">${renderValueContent(spec.key, spec.value)}</div>
            </div>`;
    });
}

// Render Infrastructure Server Nodes Details Layout Grid
function renderServerEnvsGrid(app) {
    const grid = document.getElementById("serverEnvsGrid");
    grid.innerHTML = "";
    if(!app.serverDetails || app.serverDetails.length === 0) {
        grid.innerHTML = `<div class="field-value grid-full-width" style="color:var(--text-light)">No environment parameters logged.</div>`;
        return;
    }
    app.serverDetails.forEach((env) => {
        grid.innerHTML += `
            <div class="info-field">
                <div class="field-header-row">
                    <span class="field-label">${env.key}</span>
                </div>
                <div class="field-value" style="font-family: monospace; color:#0369a1;">${env.value}</div>
            </div>`;
    });
}

// Render Tasks Data Table Matrix
// --- NEW HELPER FUNCTION FOR TASK STATUS DYNAMIC COLORING ---
function getTaskStatusStyle(status) {
    switch (status) {
        case 'Completed':
            return { bg: '#dcfce7', text: '#15803d', border: '#bbf7d0' }; // Soft green theme
        case 'In Progress':
            return { bg: '#fef3c7', text: '#b45309', border: '#fde68a' }; // Soft amber/warning theme
        case 'Pending':
        default:
            return { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' }; // Clean slate/neutral theme
    }
}

function renderTasksTable(app) {
    const tbody = document.getElementById("taskTableBody"); 
    tbody.innerHTML = "";
    if (!app.tasks || app.tasks.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--text-light)">No operational task items tracked.</td></tr>`;
        return;
    }
    
    app.tasks.forEach((task) => {
        let deadlineDisplay = 'N/A';
        
        // Formatted Clean DD-MM-YYYY Date Parser
        if (task.deadline) {
            const dateObj = new Date(task.deadline);
            const day = String(dateObj.getUTCDate()).padStart(2, '0');
            const month = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
            const year = dateObj.getUTCFullYear();
            const formattedDate = `${day}-${month}-${year}`;

            const today = new Date();
            today.setHours(0,0,0,0); 
            
            const targetDate = new Date(task.deadline);
            targetDate.setHours(0,0,0,0);
            
            const timeDiff = targetDate.getTime() - today.getTime();
            const daysLeft = Math.ceil(timeDiff / (1000 * 60 * 60 * 24));
            
            if (task.status === 'Completed') {
                deadlineDisplay = `<span style="font-family: monospace; color: var(--text-light); text-decoration: line-through;">${formattedDate}</span>`;
            } else if (daysLeft < 0) {
                deadlineDisplay = `<span style="color:var(--danger); font-weight:bold; font-family: monospace;">⚠️ OVERDUE (${formattedDate})</span>`;
            } else if (daysLeft <= 2) {
                deadlineDisplay = `<span style="color:var(--warning); font-weight:bold; font-family: monospace;">⏳ DUE SOON (${formattedDate})</span>`;
            } else {
                deadlineDisplay = `<span style="font-family: monospace; color: var(--text-main);">${formattedDate}</span>`;
            }
        }

        // Fetch dynamic status color presets based on the current record state
        const statusColors = getTaskStatusStyle(task.status);

        tbody.innerHTML += `
            <tr id="task-row-${task.id}">
                <td style="${task.status === 'Completed' ? 'text-decoration: line-through; color: var(--text-light);' : ''}">
                    <strong>${task.name}</strong>
                </td>
                <td>
                    <select 
                        class="inline-status-select" 
                        style="background-color: ${statusColors.bg}; color: ${statusColors.text}; border: 1px solid ${statusColors.border}; font-weight: 600; padding: 4px 8px; border-radius: 4px; transition: all 0.2s ease;"
                        onchange="handleLiveStatusChange(${task.id}, this)"
                    >
                        <option value="Pending" ${task.status === 'Pending' ? 'selected' : ''}>Pending</option>
                        <option value="In Progress" ${task.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                        <option value="Completed" ${task.status === 'Completed' ? 'selected' : ''}>Completed</option>
                    </select>
                </td>
                <td>${deadlineDisplay}</td>
                <td style="text-align:center;">
                    <button class="btn-row-del" onclick="deleteTaskItem(${task.id})">❌</button>
                </td>
            </tr>`;
    });
}

// ==========================================
// APPLICATION PROFILE ACTIONS (API-DRIVEN)
// ==========================================
async function handleFormSubmission(event) {
    event.preventDefault();
    const name = document.getElementById("formName").value.trim();
    const domain = document.getElementById("formDomain").value.trim() || "General Infrastructure";

    const res = await fetch(`${API_BASE}/applications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, domain })
    });
    
    if(res.ok) {
        closeModal();
        await syncLocalDataState();
    }
}

async function renameCurrentApplication() {
    if (!currentSelectedAppId) return;
    const app = applicationsData.find(a => a.id === currentSelectedAppId);
    const newName = prompt("Enter a new name for this application profile:", app.name);
    if (!newName || newName.trim() === "") return;

    await fetch(`${API_BASE}/applications/${currentSelectedAppId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim() })
    });
    await syncLocalDataState();
}

async function deleteCurrentApplication() {
    if (!currentSelectedAppId || !confirm("Are you sure you want to delete this profile system entirely?")) return;
    await fetch(`${API_BASE}/applications/${currentSelectedAppId}`, { method: "DELETE" });
    
    currentSelectedAppId = null;
    document.getElementById("dashboardData").style.display = "none";
    document.getElementById("subcategoryData").style.display = "none";
    document.getElementById("emptyState").style.display = "flex";
    await syncLocalDataState();
}

// ==========================================
// SPECIFICATIONS & ENVS ACTIONS (API-DRIVEN)
// ==========================================
async function addCoreSpecificationField() {
    if (!currentSelectedAppId) return;
    const keyInput = document.getElementById("newCoreKey");
    const valInput = document.getElementById("newCoreVal");
    const key = keyInput.value.trim();
    const value = valInput.value.trim();

    if (!key || !value) return alert("Specification Labels and Value entries are required.");

    const res = await fetch(`${API_BASE}/applications/${currentSelectedAppId}/specs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, value })
    });

    if (res.ok) {
        keyInput.value = ""; 
        valInput.value = "";
        await syncLocalDataState();
    }
}

async function addServerEnvironmentField() {
    if (!currentSelectedAppId) return;
    const keyInput = document.getElementById("newEnvKey");
    const valInput = document.getElementById("newEnvVal");
    const key = keyInput.value.trim();
    const value = valInput.value.trim();

    if (!key || !value) return alert("Environment Target Names and Endpoint addresses are required.");

    const res = await fetch(`${API_BASE}/applications/${currentSelectedAppId}/servers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, value })
    });

    if (res.ok) {
        keyInput.value = ""; 
        valInput.value = "";
        await syncLocalDataState();
    }
}

// ==========================================
// OPERATIONAL TASK ACTIONS (API-DRIVEN)
// ==========================================
async function addPendingTask() {
    if (!currentSelectedAppId) return;
    const name = document.getElementById("newTaskName").value.trim();
    const status = document.getElementById("newTaskStatus").value;
    const deadline = document.getElementById("newTaskDeadline").value;
    if (!name) return alert("Task description cannot be empty.");

    await fetch(`${API_BASE}/applications/${currentSelectedAppId}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, status, deadline })
    });
    document.getElementById("newTaskName").value = "";
    document.getElementById("newTaskDeadline").value = "";
    await syncLocalDataState();
}

async function updateTaskStatus(taskId, newStatus) {
    await fetch(`${API_BASE}/tasks/${taskId}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus })
    });
    await syncLocalDataState();
}

async function deleteTaskItem(taskId) {
    if (!confirm("Remove this operational task tracking parameter?")) return;
    await fetch(`${API_BASE}/tasks/${taskId}`, { method: "DELETE" });
    await syncLocalDataState();
}

// ==========================================
// SUBCATEGORY & SCHEMA ACTIONS (API-DRIVEN)
// ==========================================
async function addNewSubcategoryPrompt() {
    if (!currentSelectedAppId) return;
    const subcatName = prompt("Enter a descriptive title for the new functional subcategory structure:");
    if (!subcatName || subcatName.trim() === "") return;

    const res = await fetch(`${API_BASE}/applications/${currentSelectedAppId}/subcategories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: subcatName.trim() })
    });
    
    if (res.ok) {
        const data = await res.json();
        currentSelectedSubcatId = data.id;
        await syncLocalDataState();
    }
}

async function renameCurrentSubcategory() {
    if (!currentSelectedAppId || !currentSelectedSubcatId) return;
    
    const app = applicationsData.find(a => a.id === currentSelectedAppId);
    if (!app) return;
    const subcat = app.subcategories.find(s => s.id === currentSelectedSubcatId);
    if (!subcat) return;

    const newName = prompt("Enter a new name for this subcategory scope folder:", subcat.name);
    if (newName === null) return; 
    if (newName.trim() === "") return alert("Subcategory name metrics cannot be empty.");

    try {
        const res = await fetch(`${API_BASE}/subcategories/${currentSelectedSubcatId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: newName.trim() })
        });

        if (res.ok) {
            await syncLocalDataState();
        }
    } catch (err) {
        console.error("Subcategory rename error:", err);
    }
}

async function deleteCurrentSubcategory() {
    if (!currentSelectedAppId || !currentSelectedSubcatId) return;
    if (!confirm("Are you sure you want to permanently prune this subcategory layer folder system?")) return;

    try {
        const res = await fetch(`${API_BASE}/subcategories/${currentSelectedSubcatId}`, {
            method: "DELETE"
        });

        if (res.ok) {
            const backupAppId = currentSelectedAppId;
            currentSelectedSubcatId = null;
            await syncLocalDataState();
            viewAppDetails(backupAppId, 'info');
        }
    } catch (err) {
        console.error("Subcategory removal error:", err);
    }
}

async function addSubcategorySchemaField() {
    if (!currentSelectedAppId || !currentSelectedSubcatId) return;
    
    const keyInput = document.getElementById("newSchemaKey"); 
    const valInput = document.getElementById("newSchemaValue");
    const key = keyInput.value.trim(); 
    const value = valInput.value.trim();

    if (!key || !value) return alert("Both Key Labels and Value parameters are required.");

    try {
        const res = await fetch(`${API_BASE}/subcategories/${currentSelectedSubcatId}/schema`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ key, value })
        });

        if (res.ok) {
            keyInput.value = ""; 
            valInput.value = "";
            await syncLocalDataState();
        } else {
            alert("Failed to save schema entry to database.");
        }
    } catch (err) {
        console.error("Schema insertion error:", err);
    }
}

// Render Subcategory Workspace Custom Schema Matrix Grid Tables
function viewSubcategoryDetails(appId, subcatId) {
    currentSelectedAppId = appId; 
    currentSelectedSubcatId = subcatId;
    const app = applicationsData.find(a => a.id === appId); if (!app) return;
    const subcat = app.subcategories.find(s => s.id === subcatId); if (!subcat) return;

    document.getElementById("emptyState").style.display = "none";
    document.getElementById("dashboardData").style.display = "none";
    document.getElementById("subcategoryData").style.display = "flex";

    highlightActiveLeaf(`leaf-sub-${subcatId}`);
    document.getElementById("subcatViewTitle").innerText = subcat.name;
    document.getElementById("subcatParentAppNameHeader").innerText = `Parent Application Context: ${app.name}`;

    renderSubcatSchemaTable(subcat);
}

function renderSubcatSchemaTable(subcat) {
    const tbody = document.getElementById("subcatSchemaTableBody"); 
    tbody.innerHTML = "";
    if (!subcat.schemaFields || subcat.schemaFields.length === 0) {
        tbody.innerHTML = `<tr><td colspan="3" style="text-align:center; color:var(--text-light)">No schema entries added inside this subcategory yet.</td></tr>`;
        return;
    }
    subcat.schemaFields.forEach((field) => {
        tbody.innerHTML += `
            <tr>
                <td><strong style="color: var(--text-main); font-weight: 600;">${field.key}</strong></td>
                <td><div style="background:#f8fafc; padding: 4px 8px; border-radius:4px; border:1px solid #e2e8f0; font-family:monospace; color:#0369a1;">${field.value}</div></td>
                <td style="text-align:center;"><button class="btn-row-del">❌</button></td>
            </tr>`;
    });
}

// Intercept select updates to dynamically swap element colors before committing to the database
async function handleLiveStatusChange(taskId, selectElement) {
    const newStatus = selectElement.value;
    
    // 1. Immediately switch styling elements locally for instant UI feedback
    const colors = getTaskStatusStyle(newStatus);
    selectElement.style.backgroundColor = colors.bg;
    selectElement.style.color = colors.text;
    selectElement.style.borderColor = colors.border;

    // 2. Fire database state changes upstream asynchronously
    await updateTaskStatus(taskId, newStatus);
}

// ==========================================
// INTERFACE UTILITIES & LIFECYCLE SEEDS
// ==========================================
function filterTree() {
    const query = document.getElementById("treeSearch").value.toLowerCase();
    document.querySelectorAll("#applicationTree > .tree-node").forEach(item => {
        item.style.display = item.getAttribute("data-name").includes(query) ? "" : "none";
    });
}

function openModal() { document.getElementById("appFormModal").style.display = "flex"; }
function closeModal() { document.getElementById("appFormModal").style.display = "none"; document.getElementById("appProfileForm").reset(); }

window.onload = function() {
    syncLocalDataState();
    updateWorldClocks();
    convertTime();
    setInterval(updateWorldClocks, 1000);
};