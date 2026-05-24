// Load environment configurations from your .env file into process.env right away
require('dotenv').config();

const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');

const app = express();
// Dynamic Port Allocation with Local Failback
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// PostgreSQL Connection Setup reading directly from your active .env mappings
const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: parseInt(process.env.DB_PORT || '5432'),
});

// Test Database Connection Strings on Engine Boot
pool.connect((err, client, release) => {
    if (err) {
        return console.error('Error acquiring client from pool. Check your .env file details:', err.stack);
    }
    console.log(`Successfully connected to PostgreSQL database: "${process.env.DB_NAME}"`);
    release();
});

// ==========================================
// 1. APPLICATION PROFILE ENDPOINTS
// ==========================================

// Get all applications along with nested subcategories, specs, servers, and tasks
app.get('/api/applications', async (req, res) => {
    try {
        const appsResult = await pool.query('SELECT * FROM applications ORDER BY id DESC');
        const applications = appsResult.rows;

        for (let app of applications) {
            // Updated to use app_id instead of application_id to match your schema
            const specsRes = await pool.query('SELECT id, key, value FROM core_specs WHERE app_id = $1', [app.id]);
            app.coreSpecs = specsRes.rows;

            // Updated to use app_id instead of application_id to match your schema
            const serversRes = await pool.query('SELECT id, key, value FROM server_details WHERE app_id = $1', [app.id]);
            app.serverDetails = serversRes.rows;

            // Updated to use app_id instead of application_id to match your schema
            const tasksRes = await pool.query('SELECT id, name, status, deadline FROM tasks WHERE app_id = $1', [app.id]);
            app.tasks = tasksRes.rows;

            // Updated to use app_id instead of application_id to match your schema
            const subcatRes = await pool.query('SELECT id, name FROM subcategories WHERE app_id = $1', [app.id]);
            app.subcategories = subcatRes.rows;

            // Fetch schema fields inside each subcategory
            for (let subcat of app.subcategories) {
                const schemaRes = await pool.query('SELECT id, key, value FROM subcategory_schemas WHERE subcategory_id = $1', [subcat.id]);
                subcat.schemaFields = schemaRes.rows;
            }
        }

        res.json(applications);
    } catch (err) {
        console.error("Fetch application payload mapping error:", err);
        res.status(500).json({ error: err.message });
    }
});

// Create a new application profile
app.post('/api/applications', async (req, res) => {
    const { name, domain } = req.body;
    try {
        const result = await pool.query(
            'INSERT INTO applications (name, domain) VALUES ($1, $2) RETURNING *',
            [name, domain]
        );
        const newApp = result.rows[0];

        // Seed with baseline specs default layout definitions using app_id
        await pool.query(
            'INSERT INTO core_specs (app_id, key, value) VALUES ($1, $2, $3), ($1, $4, $5)',
            [newApp.id, 'Description', 'New baseline architectural matrix logged.', 'Application Domain', domain]
        );

        res.status(201).json(newApp);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Rename an existing application profile
app.put('/api/applications/:id', async (req, res) => {
    const { name } = req.body;
    try {
        await pool.query('UPDATE applications SET name = $1 WHERE id = $2', [name, req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Delete an application profile completely
app.delete('/api/applications/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM applications WHERE id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 2. CORE SPECIFICATIONS & ENVIRONMENT ENDPOINTS
// ==========================================

app.post('/api/applications/:id/specs', async (req, res) => {
    const { key, value } = req.body;
    try {
        await pool.query('INSERT INTO core_specs (app_id, key, value) VALUES ($1, $2, $3)', [req.params.id, key, value]);
        res.status(201).json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/specs/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM core_specs WHERE id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/applications/:id/servers', async (req, res) => {
    const { key, value } = req.body;
    try {
        await pool.query('INSERT INTO server_details (app_id, key, value) VALUES ($1, $2, $3)', [req.params.id, key, value]);
        res.status(201).json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/servers/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM server_details WHERE id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 3. OPERATIONAL TASKS ENDPOINTS
// ==========================================

app.post('/api/applications/:id/tasks', async (req, res) => {
    const { name, status, deadline } = req.body;
    try {
        await pool.query(
            'INSERT INTO tasks (app_id, name, status, deadline) VALUES ($1, $2, $3, $4)',
            [req.params.id, name, status, deadline || null]
        );
        res.status(201).json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/tasks/:id/status', async (req, res) => {
    const { status } = req.body;
    try {
        await pool.query('UPDATE tasks SET status = $1 WHERE id = $2', [status, req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/tasks/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM tasks WHERE id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 4. SUBCATEGORY & CUSTOM SCHEMA FIELD ENDPOINTS
// ==========================================

// Create a new subcategory folder
app.post('/api/applications/:id/subcategories', async (req, res) => {
    const { name } = req.body;
    try {
        const result = await pool.query(
            'INSERT INTO subcategories (app_id, name) VALUES ($1, $2) RETURNING *',
            [req.params.id, name]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// A. Append custom information schema row into a subcategory
app.post('/api/subcategories/:id/schema', async (req, res) => {
    const { key, value } = req.body;
    try {
        await pool.query(
            'INSERT INTO subcategory_schemas (subcategory_id, key, value) VALUES ($1, $2, $3)',
            [req.params.id, key, value]
        );
        res.status(201).json({ success: true });
    } catch (err) {
        console.error("Database schema entry validation server crash error:", err);
        res.status(500).json({ error: err.message });
    }
});

// B. Rename an existing subcategory folder scope
app.put('/api/subcategories/:id', async (req, res) => {
    const { name } = req.body;
    try {
        await pool.query('UPDATE subcategories SET name = $1 WHERE id = $2', [name, req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// C. Delete a subcategory completely (and cascaded schemas)
app.delete('/api/subcategories/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM subcategories WHERE id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Delete a single schema record row item
app.delete('/api/subcategory-schemas/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM subcategory_schemas WHERE id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Start listening
app.listen(PORT, () => {
    console.log(`Server environment active running at http://localhost:${PORT}`);
});