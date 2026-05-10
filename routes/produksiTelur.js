const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  try {
    const { dari, sampai, kelompok_id, limit = 100, offset = 0 } = req.query;
    let query = `
      SELECT p.*, k.nama as kelompok_nama, k.jumlah as populasi
      FROM produksi_telur p
      JOIN kelompok_itik k ON p.kelompok_id = k.id
      WHERE 1=1
    `;
    const params = [];
    if (dari) { query += ' AND p.tanggal >= ?'; params.push(dari); }
    if (sampai) { query += ' AND p.tanggal <= ?'; params.push(sampai); }
    if (kelompok_id) { query += ' AND p.kelompok_id = ?'; params.push(kelompok_id); }
    query += ' ORDER BY p.tanggal DESC, k.kandang LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const rows = db.prepare(query).all(...params);
    const total = db.prepare(`SELECT COUNT(*) as c FROM produksi_telur p WHERE 1=1
      ${dari ? ' AND p.tanggal >= ?' : ''}
      ${sampai ? ' AND p.tanggal <= ?' : ''}
      ${kelompok_id ? ' AND p.kelompok_id = ?' : ''}
    `).get(...params.slice(0, -2));

    // Hitung HDP per row
    const result = rows.map(r => ({
      ...r,
      hdp: r.populasi > 0 ? ((r.jumlah_telur / r.populasi) * 100).toFixed(1) : '0'
    }));

    res.json({ data: result, total: total.c });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/statistik', (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const thisWeekStart = new Date();
    thisWeekStart.setDate(thisWeekStart.getDate() - 7);
    const thisMonthStart = new Date();
    thisMonthStart.setDate(1);

    const hari = db.prepare(`SELECT SUM(jumlah_telur) as total FROM produksi_telur WHERE tanggal = ?`).get(today);
    const minggu = db.prepare(`SELECT SUM(jumlah_telur) as total FROM produksi_telur WHERE tanggal >= ?`).get(thisWeekStart.toISOString().split('T')[0]);
    const bulan = db.prepare(`SELECT SUM(jumlah_telur) as total FROM produksi_telur WHERE tanggal >= ?`).get(thisMonthStart.toISOString().split('T')[0]);

    const totalPopulasi = db.prepare(`SELECT SUM(jumlah) as total FROM kelompok_itik WHERE status = 'Aktif'`).get();
    const hdpToday = totalPopulasi.total > 0
      ? (((hari.total || 0) / totalPopulasi.total) * 100).toFixed(1)
      : '0';

    res.json({
      hari: hari.total || 0,
      minggu: minggu.total || 0,
      bulan: bulan.total || 0,
      hdp: hdpToday
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/grafik', (req, res) => {
  try {
    const { periode = 'minggu' } = req.query;
    let query, label;
    if (periode === 'bulan') {
      query = `
        SELECT strftime('%Y-%m', tanggal) as periode, SUM(jumlah_telur) as total,
          SUM(grade_a) as grade_a, SUM(grade_b) as grade_b, SUM(grade_c) as grade_c
        FROM produksi_telur
        WHERE tanggal >= date('now', '-6 months')
        GROUP BY strftime('%Y-%m', tanggal)
        ORDER BY periode
      `;
    } else {
      query = `
        SELECT tanggal as periode, SUM(jumlah_telur) as total,
          SUM(grade_a) as grade_a, SUM(grade_b) as grade_b, SUM(grade_c) as grade_c
        FROM produksi_telur
        WHERE tanggal >= date('now', '-30 days')
        GROUP BY tanggal
        ORDER BY tanggal
      `;
    }
    const rows = db.prepare(query).all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  const { kelompok_id, tanggal, jumlah_telur, grade_a, grade_b, grade_c, keterangan } = req.body;
  if (!kelompok_id || !tanggal || jumlah_telur === undefined) {
    return res.status(400).json({ error: 'Field wajib: kelompok_id, tanggal, jumlah_telur' });
  }
  const total = parseInt(grade_a || 0) + parseInt(grade_b || 0) + parseInt(grade_c || 0);
  const jumlahFinal = total > 0 ? total : parseInt(jumlah_telur);
  try {
    const result = db.prepare(`
      INSERT INTO produksi_telur (kelompok_id, tanggal, jumlah_telur, grade_a, grade_b, grade_c, keterangan)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(kelompok_id, tanggal, jumlahFinal, parseInt(grade_a || 0), parseInt(grade_b || 0), parseInt(grade_c || 0), keterangan || '');
    res.json({ id: result.lastInsertRowid, message: 'Produksi berhasil dicatat' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  const { kelompok_id, tanggal, jumlah_telur, grade_a, grade_b, grade_c, keterangan } = req.body;
  const total = parseInt(grade_a || 0) + parseInt(grade_b || 0) + parseInt(grade_c || 0);
  const jumlahFinal = total > 0 ? total : parseInt(jumlah_telur);
  try {
    db.prepare(`
      UPDATE produksi_telur SET kelompok_id=?, tanggal=?, jumlah_telur=?, grade_a=?, grade_b=?, grade_c=?, keterangan=?
      WHERE id=?
    `).run(kelompok_id, tanggal, jumlahFinal, parseInt(grade_a || 0), parseInt(grade_b || 0), parseInt(grade_c || 0), keterangan || '', req.params.id);
    res.json({ message: 'Data produksi berhasil diperbarui' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM produksi_telur WHERE id = ?').run(req.params.id);
    res.json({ message: 'Data produksi berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
