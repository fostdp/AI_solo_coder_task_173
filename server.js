const express = require('express');
const cors = require('cors');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const WaterQualityDiagnostics = require('./diagnostics');

const app = express();
const INSTANCE_ID = process.env.INSTANCE_ID || 'node-1';
const PORT = parseInt(process.env.PORT) || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use((req, res, next) => {
    res.setHeader('X-Instance-ID', INSTANCE_ID);
    next();
});

const db = new sqlite3.Database('./data/simulation.db');

db.serialize(() => {
    db.run(`
        CREATE TABLE IF NOT EXISTS parameters (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            reflux_ratio REAL NOT NULL,
            aeration_rate REAL NOT NULL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS water_quality (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            influent_cod REAL NOT NULL,
            effluent_cod REAL NOT NULL,
            influent_nh3 REAL NOT NULL,
            effluent_nh3 REAL NOT NULL,
            cod_removal REAL NOT NULL,
            nh3_removal REAL NOT NULL,
            mlss REAL NOT NULL,
            srt REAL,
            svi REAL,
            x_h REAL,
            x_a REAL,
            x_f REAL,
            do_concentration REAL,
            temperature REAL,
            settling_efficiency REAL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    const columns = ['srt', 'svi', 'x_h', 'x_a', 'x_f', 'do_concentration', 'temperature', 'settling_efficiency'];
    columns.forEach(col => {
        db.all(`PRAGMA table_info(water_quality)`, (err, rows) => {
            const colExists = rows.some(row => row.name === col);
            if (!colExists) {
                db.run(`ALTER TABLE water_quality ADD COLUMN ${col} REAL`);
            }
        });
    });
});

const diagnostics = new WaterQualityDiagnostics();

app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        instanceId: INSTANCE_ID,
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

app.post('/api/parameters', (req, res) => {
    const { reflux_ratio, aeration_rate } = req.body;
    db.run(
        'INSERT INTO parameters (reflux_ratio, aeration_rate) VALUES (?, ?)',
        [reflux_ratio, aeration_rate],
        function(err) {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            res.json({ id: this.lastID, reflux_ratio, aeration_rate, instanceId: INSTANCE_ID });
        }
    );
});

app.get('/api/parameters/latest', (req, res) => {
    db.get('SELECT * FROM parameters ORDER BY id DESC LIMIT 1', (err, row) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(row || { reflux_ratio: 0.5, aeration_rate: 2.0 });
    });
});

app.post('/api/water-quality', (req, res) => {
    const {
        influent_cod, effluent_cod, influent_nh3,
        effluent_nh3, cod_removal, nh3_removal, mlss,
        srt, svi, x_h, x_a, x_f, do_concentration,
        temperature, settling_efficiency
    } = req.body;
    
    db.run(
        `INSERT INTO water_quality 
        (influent_cod, effluent_cod, influent_nh3, effluent_nh3, cod_removal, nh3_removal, mlss,
         srt, svi, x_h, x_a, x_f, do_concentration, temperature, settling_efficiency) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [influent_cod, effluent_cod, influent_nh3, effluent_nh3, cod_removal, nh3_removal, mlss,
         srt, svi, x_h, x_a, x_f, do_concentration, temperature, settling_efficiency],
        function(err) {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            res.json({ id: this.lastID, timestamp: new Date().toISOString(), instanceId: INSTANCE_ID });
        }
    );
});

app.get('/api/water-quality/history', (req, res) => {
    const limit = parseInt(req.query.limit) || 50;
    db.all('SELECT * FROM water_quality ORDER BY id DESC LIMIT ?', [limit], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(rows.reverse());
    });
});

app.get('/api/parameters/history', (req, res) => {
    const limit = parseInt(req.query.limit) || 50;
    db.all('SELECT * FROM parameters ORDER BY id DESC LIMIT ?', [limit], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(rows.reverse());
    });
});

app.post('/api/diagnose', (req, res) => {
    const state = req.body;
    const diagnosis = diagnostics.diagnose(state);
    res.json(diagnosis);
});

app.get('/api/diagnose/auto', (req, res) => {
    db.get('SELECT * FROM water_quality ORDER BY id DESC LIMIT 1', (err, row) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        
        if (!row) {
            res.json({ message: '暂无水质数据，请先运行模拟' });
            return;
        }

        const state = {
            codRemoval: row.cod_removal,
            nh3Removal: row.nh3_removal,
            S_O: row.do_concentration,
            MLSS: row.mlss,
            SVI: row.svi,
            SRT: row.srt,
            X_H: row.x_h,
            X_A: row.x_a,
            X_F: row.x_f,
            temperature: row.temperature,
            settlingEfficiency: row.settling_efficiency
        };

        const diagnosis = diagnostics.diagnose(state);
        
        db.all('SELECT * FROM water_quality ORDER BY id DESC LIMIT 10', (err, history) => {
            if (!err && history) {
                diagnosis.trendAnalysis = diagnostics.getTrendAnalysis(history);
            }
            diagnosis.instanceId = INSTANCE_ID;
            res.json(diagnosis);
        });
    });
});

app.get('/api/stats/summary', (req, res) => {
    db.get(`
        SELECT 
            COUNT(*) as total_records,
            AVG(cod_removal) as avg_cod_removal,
            AVG(nh3_removal) as avg_nh3_removal,
            AVG(mlss) as avg_mlss,
            AVG(srt) as avg_srt,
            AVG(do_concentration) as avg_do,
            AVG(temperature) as avg_temp,
            MIN(timestamp) as first_record,
            MAX(timestamp) as last_record
        FROM water_quality
    `, (err, stats) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json({ ...stats, instanceId: INSTANCE_ID });
    });
});

app.listen(PORT, () => {
    console.log(`[${INSTANCE_ID}] Server running at http://localhost:${PORT}`);
});
