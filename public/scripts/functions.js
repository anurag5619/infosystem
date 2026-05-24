let applicationsData = [];
let currentSelectedAppId = null;
let currentSelectedSubcatId = null;
const API_BASE = "http://localhost:5000/api";

async function syncLocalDataState() {
    try {
        const res = await fetch(`${API_BASE}/applications`);
        applicationsData = await res.json();
        initializeTree();
        
        if (currentSelectedAppId) {
            if (currentSelectedSubcatId) {
                viewSubcategoryDetails(currentSelectedAppId, currentSelectedSubcatId);
            } else {
                viewAppDetails(currentSelectedAppId, 'all');
            }
        }
    } catch (err) {
        console.error("Database status sync exception:", err);
    }
}

function updateWorldClocks() {
    const timeOptions = { hour: '2-digit', minute: '2-digit', hour12: true };
    document.getElementById('clock-ssf').innerText = new Intl.DateTimeFormat('en-US', { ...timeOptions, timeZone: 'America/Los_Angeles' }).format(new Date());
    document.getElementById('clock-madrid').innerText = new Intl.DateTimeFormat('en-US', { ...timeOptions, timeZone: 'Europe/Madrid' }).format(new Date());
    document.getElementById('clock-india').innerText = new Intl.DateTimeFormat('en-US', { ...timeOptions, timeZone: 'Asia/Kolkata' }).format(new Date());
}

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

function initializeTree() {
    const treeRoot = document.getElementById("applicationTree");
    if (!treeRoot) return;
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

function viewAppDetails(appId, focalSection) {
    currentSelectedAppId = appId;
    currentSelectedSubcatId = null;
    const app = applicationsData.find(a => a.id === appId);
    if (!app) return;

    document.getElementById("emptyState").style.display = "none";
    document.getElementById("subcategoryData").style.display = "none";
    document.getElementById("dashboardData").style.display = "flex";

    highlightActiveLeaf(`leaf-core-${appId}`);
    document.getElementById("appNameTitle").innerText = app.name;
    document.getElementById("appDomainHeader").innerText = app.domain || "Unassigned Domain Category";

    renderTasksTable(app);
}

function getTaskStatusStyle(status) {
    switch (status) {
        case 'Completed': return { bg: '#dcfce7', text: '#15803d', border: '#bbf7d0' }; 
        case 'In Progress': return { bg: '#fef3c7', text: '#b45309', border: '#fde68a' }; 
        default: return { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' }; 
    }
}

function renderTasksTable(app) {
    const tbody = document.getElementById("taskTableBody"); 
    if (!tbody) return;
    tbody.innerHTML = "";
    if (!app.tasks || app.tasks.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--text-light)">No operational task items tracked.</td></tr>`;
        return;
    }
    
    app.tasks.forEach((task) => {
        let deadlineDisplay = 'N/A';
        if (task.deadline) {
            const dateObj = new Date(task.deadline);
            const formattedDate = `${String(dateObj.getUTCDate()).padStart(2, '0')}-${String(dateObj.getUTCMonth() + 1).padStart(2, '0')}-${dateObj.getUTCFullYear()}`;
            deadlineDisplay = `<span style="font-family: monospace;">${formattedDate}</span>`;
        }

        const statusColors = getTaskStatusStyle(task.status);
        tbody.innerHTML += `
            <tr id="task-row-${task.id}">
                <td><strong>${task.name}</strong></td>
                <td>
                    <select class="inline-status-select" 
                        style="background-color: ${statusColors.bg}; color: ${statusColors.text}; border: 1px solid ${statusColors.border}; font-weight: 600; padding: 4px 8px; border-radius: 4px;"
                        onchange="handleLiveStatusChange(${task.id}, this)">
                        <option value="Pending" ${task.status === 'Pending' ? 'selected' : ''}>Pending</option>
                        <option value="In Progress" ${task.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                        <option value="Completed" ${task.status === 'Completed' ? 'selected' : ''}>Completed</option>
                    </select>
                </td>
                <td>${deadlineDisplay}</td>
                <td style="text-align:center;"><button class="btn-row-del" onclick="deleteTaskItem(${task.id})">❌</button></td>
            </tr>`;
    });
}

async function handleFormSubmission(event) {
    event.preventDefault();
    const name = document.getElementById("formName").value.trim();
    const domain = document.getElementById("formDomain").value.trim() || "General Infrastructure";

    const res = await fetch(`${API_BASE}/applications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, domain })
    });
    if(res.ok) { closeModal(); await syncLocalDataState(); }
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
    if (!currentSelectedAppId || !confirm("Delete this profile profile system entirely?")) return;
    await fetch(`${API_BASE}/applications/${currentSelectedAppId}`, { method: "DELETE" });
    currentSelectedAppId = null;
    document.getElementById("dashboardData").style.display = "none";
    document.getElementById("subcategoryData").style.display = "none";
    document.getElementById("emptyState").style.display = "flex";
    await syncLocalDataState();
}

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
    if (!confirm("Remove this operational task item?")) return;
    await fetch(`${API_BASE}/tasks/${taskId}`, { method: "DELETE" });
    await syncLocalDataState();
}

// ==========================================
// SUBCATEGORY ROUTING MODULES
// ==========================================
function addNewSubcategoryPrompt() {
    if (!currentSelectedAppId) return;
    document.getElementById("modalSubcatName").value = "";
    document.getElementById("modalSubcatTemplate").value = "custom";
    document.getElementById("subcatFormModal").style.display = "flex";
}

function closeSubcatModal() {
    document.getElementById("subcatFormModal").style.display = "none";
}

async function submitNewSubcategoryWithTemplate() {
    const name = document.getElementById("modalSubcatName").value.trim();
    const template = document.getElementById("modalSubcatTemplate").value;
    if (!name) return alert("Subcategory Title field is required.");

    const computedName = template === 'email' ? `📧 ${name}` : name;

    const res = await fetch(`${API_BASE}/applications/${currentSelectedAppId}/subcategories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: computedName })
    });
    
    if (res.ok) {
        const subcat = await res.json();
        currentSelectedSubcatId = subcat.id;
        closeSubcatModal();
        await syncLocalDataState();
    }
}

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

// ===================================================
// RENDER MODULE: IMPROVED AUTO-DETECTION TABLE FORMAT
// ===================================================
function renderSubcatSchemaTable(subcat) {
    const thead = document.getElementById("subcatSchemaTableHeader");
    const tbody = document.getElementById("subcatSchemaTableBody");
    const formContainer = document.getElementById("subcatInlineFormContainer");
    
    thead.innerHTML = "";
    tbody.innerHTML = "";
    formContainer.innerHTML = "";

    // FIXED DETECTION: Looks for emoji OR the word "email" anywhere in the folder title name
    const subcatLowerName = subcat.name.toLowerCase();
    const isEmailTemplate = subcat.name.startsWith("📧") || subcatLowerName.includes("email");

    if (isEmailTemplate) {
        // --- MULTI-COLUMN ACCOUNT ROW LAYOUT GRID ---
        thead.innerHTML = `
            <tr>
                <th>Account</th>
                <th>Email Address</th>
                <th>Password</th>
                <th style="width:100px; text-align:center;">Action</th>
            </tr>`;

        const accountGroups = {};
        if (subcat.schemaFields) {
            subcat.schemaFields.forEach(f => {
                let groupId = "legacy";
                let keyName = f.key;
                
                if (f.key.includes("::")) {
                    const parts = f.key.split("::");
                    groupId = parts[0];
                    keyName = parts[1];
                } else {
                    // Adapt standalone fields that were already entered before
                    groupId = "row_" + f.id;
                    keyName = f.key;
                }
                
                if (!accountGroups[groupId]) accountGroups[groupId] = { id: groupId, recordIds: [] };
                accountGroups[groupId][keyName] = f.value;
                accountGroups[groupId].recordIds.push(f.id);
            });
        }

        const groupsArray = Object.keys(accountGroups);
        if (groupsArray.length === 0) {
            tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--text-light)">No account entries found. Add your first record below!</td></tr>`;
        } else {
            groupsArray.forEach(gKey => {
                const grp = accountGroups[gKey];
                
                // Fallbacks to handle fields cleanly matching user's exact capitalization variants
                const accName = grp["Account"] || grp["account"] || "-";
                const emailAddr = grp["Email"] || grp["email"] || grp["Email Address"] || grp["email address"] || "-";
                const passVal = grp["Password"] || grp["password"] || "";
                
                tbody.innerHTML += `
                    <tr>
                        <td><strong style="color:var(--text-main); font-weight:600;">${accName}</strong></td>
                        <td><span class="credential-plain-text">${emailAddr}</span></td>
                        <td>
                            <div class="credential-field-container" style="border:none; padding:0; background:none; min-height:auto;">
                                <span id="pass-val-${grp.id}" data-raw-text="${passVal}" data-hidden="true" class="credential-masked-text">••••••••</span>
                                <div class="credential-action-buttons">
                                    <button title="Toggle Visibility" onclick="togglePasswordDisplay('${grp.id}')" class="btn-cred-utility">👁️</button>
                                    <button title="Copy to Clipboard" onclick="copyCredentialToClipboard('${passVal}', this)" class="btn-cred-utility">📋</button>
                                </div>
                            </div>
                        </td>
                        <td style="text-align:center;">
                            <button class="btn-row-del" title="Delete Row" onclick="deleteBulkAccountGroup('${grp.recordIds.join(',')}')">❌</button>
                        </td>
                    </tr>`;
            });
        }

        // Updated Submission Form layout to collect details simultaneously in matching single row columns
        formContainer.innerHTML = `
            <input type="text" id="addEmailAcc" placeholder="Account Name (e.g. Gmail)" style="flex:1;">
            <input type="text" id="addEmailAddr" placeholder="Email Address" style="flex:1;">
            <input type="text" id="addEmailPass" placeholder="Password" style="flex:1;">
            <button class="btn-submit-inline" onclick="submitNewAccountRowRecords()">Add Account Row</button>
        `;

    } else {
        // --- LEGACY INDEPENDENT GENERIC DATA SHEET LIST ---
        thead.innerHTML = `
            <tr>
                <th style="width:250px;">Heading Option Label</th>
                <th>Entry Value Details</th>
                <th style="width:80px; text-align:center;">Action</th>
            </tr>`;

        if (!subcat.schemaFields || subcat.schemaFields.length === 0) {
            tbody.innerHTML = `<tr><td colspan="3" style="text-align:center; color:var(--text-light)">No entries added inside this subcategory yet.</td></tr>`;
        } else {
            subcat.schemaFields.forEach((field) => {
                const isPassword = field.key.toLowerCase().includes('password') || field.key.toLowerCase().includes('secret');
                let valueColumnHTML = "";
                if (isPassword) {
                    valueColumnHTML = `
                        <div class="credential-field-container">
                            <span id="pass-val-${field.id}" data-raw-text="${field.value}" data-hidden="true" class="credential-masked-text">••••••••</span>
                            <div class="credential-action-buttons">
                                <button title="Toggle Visibility" onclick="togglePasswordDisplay('${field.id}')" class="btn-cred-utility">👁️</button>
                                <button title="Copy to Clipboard" onclick="copyCredentialToClipboard('${field.value}', this)" class="btn-cred-utility">📋</button>
                            </div>
                        </div>`;
                } else {
                    valueColumnHTML = `
                        <div class="credential-field-container">
                            <span class="credential-plain-text">${field.value}</span>
                            <div class="credential-action-buttons">
                                <button title="Copy to Clipboard" onclick="copyCredentialToClipboard('${field.value}', this)" class="btn-cred-utility">📋</button>
                            </div>
                        </div>`;
                }

                tbody.innerHTML += `
                    <tr>
                        <td><strong style="color: var(--text-main); font-weight: 600;">${field.key}</strong></td>
                        <td>${valueColumnHTML}</td>
                        <td style="text-align:center;">
                            <button class="btn-row-del" title="Delete Entry" onclick="deleteSubcategorySchemaRow(${field.id})">❌</button>
                        </td>
                    </tr>`;
            });
        }

        formContainer.innerHTML = `
            <input type="text" id="newSchemaKey" placeholder="Heading Option">
            <input type="text" id="newSchemaValue" placeholder="Entry Value Context Details">
            <button class="btn-submit-inline" onclick="addSubcategorySchemaField()">Add Entry</button>
        `;
    }
}

// Loops and dispatches multi-column row records to the database sequentially
async function submitNewAccountRowRecords() {
    const account = document.getElementById("addEmailAcc").value.trim();
    const email = document.getElementById("addEmailAddr").value.trim();
    const password = document.getElementById("addEmailPass").value.trim();

    if (!account || !email || !password) return alert("Please fill in Account, Email, and Password fields to create a row.");

    const rowGroupId = "ACC" + Date.now();
    const payloads = [
        { key: `${rowGroupId}::Account`, value: account },
        { key: `${rowGroupId}::Email`, value: email },
        { key: `${rowGroupId}::Password`, value: password }
    ];

    for (const item of payloads) {
        await fetch(`${API_BASE}/subcategories/${currentSelectedSubcatId}/schema`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ key: item.key, value: item.value })
        });
    }

    await syncLocalDataState();
}

async function deleteBulkAccountGroup(idsCsvString) {
    if (!confirm("Permanently remove this account row?")) return;
    const ids = idsCsvString.split(",");
    for (const id of ids) {
        if(id && id.trim() !== "" && !id.startsWith("row_")) {
            await fetch(`${API_BASE}/subcategory-schemas/${id}`, { method: "DELETE" });
        } else if (id.startsWith("row_")) {
            const rawId = id.replace("row_", "");
            await fetch(`${API_BASE}/subcategory-schemas/${rawId}`, { method: "DELETE" });
        }
    }
    await syncLocalDataState();
}

async function addSubcategorySchemaField() {
    const key = document.getElementById("newSchemaKey").value.trim(); 
    const value = document.getElementById("newSchemaValue").value.trim();
    if (!key || !value) return alert("Both Labels and Value fields are required.");

    await fetch(`${API_BASE}/subcategories/${currentSelectedSubcatId}/schema`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, value })
    });
    await syncLocalDataState();
}

async function deleteSubcategorySchemaRow(schemaId) {
    if (!confirm("Are you sure you want to permanently delete this entry?")) return;
    await fetch(`${API_BASE}/subcategory-schemas/${schemaId}`, { method: "DELETE" });
    await syncLocalDataState();
}

function togglePasswordDisplay(fieldId) {
    const element = document.getElementById(`pass-val-${fieldId}`);
    if (!element) return;
    const isHidden = element.getAttribute("data-hidden") === "true";
    if (isHidden) {
        element.innerText = element.getAttribute("data-raw-text");
        element.setAttribute("data-hidden", "false");
    } else {
        element.innerText = "••••••••";
        element.setAttribute("data-hidden", "true");
    }
}

function copyCredentialToClipboard(text, buttonElement) {
    navigator.clipboard.writeText(text).then(() => {
        const nativeIcon = buttonElement.innerText;
        buttonElement.innerText = "✅";
        setTimeout(() => { buttonElement.innerText = nativeIcon; }, 1000);
    });
}

async function renameCurrentSubcategory() {
    if (!currentSelectedSubcatId) return;
    const app = applicationsData.find(a => a.id === currentSelectedAppId);
    const subcat = app.subcategories.find(s => s.id === currentSelectedSubcatId);
    const cleanName = subcat.name.replace("📧 ", "");
    const newName = prompt("Enter a new title for this subcategory folder:", cleanName);
    if (!newName || newName.trim() === "") return;

    const computedName = subcat.name.startsWith("📧") ? `📧 ${newName.trim()}` : newName.trim();

    await fetch(`${API_BASE}/subcategories/${currentSelectedSubcatId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: computedName })
    });
    await syncLocalDataState();
}

async function deleteCurrentSubcategory() {
    if (!confirm("Prune this functional subcategory structure entirely?")) return;
    await fetch(`${API_BASE}/subcategories/${currentSelectedSubcatId}`, { method: "DELETE" });
    const backId = currentSelectedAppId;
    currentSelectedSubcatId = null;
    await syncLocalDataState();
    viewAppDetails(backId, 'all');
}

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
    setInterval(updateWorldClocks, 1000); 
};