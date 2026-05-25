require('dotenv').config();
const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// ── DATABASE ──
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// ── MIDDLEWARE ──
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, '../public')));

// ── DB INIT ──
async function initDB() {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS shows (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        date TEXT,
        city TEXT,
        contact TEXT,
        time_start TEXT,
        note TEXT,
        created_by TEXT,
        monitors INTEGER DEFAULT 4,
        iems INTEGER DEFAULT 0,
        sidefills INTEGER DEFAULT 0,
        general_notes TEXT DEFAULT '',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS channels (
        id TEXT PRIMARY KEY,
        show_id TEXT REFERENCES shows(id) ON DELETE CASCADE,
        channel_order INTEGER DEFAULT 0,
        musician TEXT DEFAULT '',
        instrument TEXT DEFAULT '',
        signal_type TEXT DEFAULT 'mic',
        source TEXT DEFAULT '',
        mic_ownership TEXT DEFAULT 'own',
        phantom BOOLEAN DEFAULT false,
        monitors TEXT[] DEFAULT '{}',
        note TEXT DEFAULT '',
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS stage_elements (
        id TEXT PRIMARY KEY,
        show_id TEXT REFERENCES shows(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        name TEXT,
        label TEXT,
        icon TEXT,
        color TEXT,
        x FLOAT DEFAULT 50,
        y FLOAT DEFAULT 50
      );
    `);
    console.log('✅ Database ready');
  } finally {
    client.release();
  }
}

// ── ROUTES ──

// GET all shows
app.get('/api/shows', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM shows ORDER BY date DESC NULLS LAST, created_at DESC'
    );
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// GET single show with channels + stage elements
app.get('/api/shows/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const showRes = await pool.query('SELECT * FROM shows WHERE id=$1', [id]);
    if (!showRes.rows.length) return res.status(404).json({ error: 'Not found' });

    const channelsRes = await pool.query(
      'SELECT * FROM channels WHERE show_id=$1 ORDER BY channel_order ASC',
      [id]
    );
    const stageRes = await pool.query(
      'SELECT * FROM stage_elements WHERE show_id=$1',
      [id]
    );

    const show = showRes.rows[0];
    show.channels = channelsRes.rows;
    show.stage_elements = stageRes.rows;
    res.json(show);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// POST create show
app.post('/api/shows', async (req, res) => {
  try {
    const { id, name, date, city, contact, time_start, note, created_by } = req.body;
    const { rows } = await pool.query(
      `INSERT INTO shows (id, name, date, city, contact, time_start, note, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [id, name, date||null, city||'', contact||'', time_start||'', note||'', created_by||'']
    );
    res.json(rows[0]);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// PUT update show info
app.put('/api/shows/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, date, city, contact, time_start, note, monitors, iems, sidefills, general_notes } = req.body;
    const { rows } = await pool.query(
      `UPDATE shows SET name=$1,date=$2,city=$3,contact=$4,time_start=$5,note=$6,
       monitors=$7,iems=$8,sidefills=$9,general_notes=$10,updated_at=NOW()
       WHERE id=$11 RETURNING *`,
      [name, date||null, city||'', contact||'', time_start||'', note||'',
       monitors||4, iems||0, sidefills||0, general_notes||'', id]
    );
    res.json(rows[0]);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// DELETE show
app.delete('/api/shows/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM shows WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST save all channels for a show (replace)
app.post('/api/shows/:id/channels', async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const channels = req.body.channels || [];
    await client.query('BEGIN');
    await client.query('DELETE FROM channels WHERE show_id=$1', [id]);
    for (let i = 0; i < channels.length; i++) {
      const ch = channels[i];
      await client.query(
        `INSERT INTO channels (id,show_id,channel_order,musician,instrument,signal_type,source,mic_ownership,phantom,monitors,note)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [ch.id || (id+'_ch_'+i), id, i,
         ch.musician||'', ch.instrument||'', ch.signal_type||ch.sig||'mic',
         ch.source||ch.src||'', ch.mic_ownership||ch.own||'own',
         ch.phantom||ch.p48||false,
         ch.monitors||[], ch.note||'']
      );
    }
    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (e) {
    await client.query('ROLLBACK');
    console.error(e);
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

// POST save all stage elements for a show (replace)
app.post('/api/shows/:id/stage', async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const elements = req.body.elements || [];
    await client.query('BEGIN');
    await client.query('DELETE FROM stage_elements WHERE show_id=$1', [id]);
    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      await client.query(
        `INSERT INTO stage_elements (id,show_id,type,name,label,icon,color,x,y)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [el.id || (id+'_el_'+i), id, el.type,
         el.name||null, el.label||null, el.icon||null,
         el.color||null, el.x||50, el.y||50]
      );
    }
    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (e) {
    await client.query('ROLLBACK');
    console.error(e);
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

// Serve frontend for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// ── START ──
initDB().then(() => {
  app.listen(PORT, () => console.log(`🎸 Copperline running on port ${PORT}`));
}).catch(err => {
  console.error('DB init failed:', err);
  process.exit(1);
});
