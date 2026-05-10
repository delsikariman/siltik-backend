const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT k.*,
        (SELECT SUM(CASE WHEN jenis_mutasi='Kematian' THEN jumlah WHEN jenis_mutasi='Afkir' THEN jumlah ELSE jumlah END)
         FROM mutasi_populasi WHERE kelompok_id = k.id) as total_mutasi
      FROM kelompok_itik k ORDER BY k.kandang
    `).all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM kelompok_itik WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Data tidak ditemukan' });
    res.json(row);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  const { nama, jenis, jumlah, tanggal_masuk, kandang, status, keterangan } = req.body;
  if (!nama || !jenis || !jumlah || !tanggal_masuk || !kandang) {
    return res.status(400).json({ error: 'Field wajib: nama, jenis, jumlah, tanggal_masuk, kandang' });
  }
  try {
    const result = db.prepare(`
      INSERT INTO kelompok_itik (nama, jenis, jumlah, tanggal_masuk, kandang, status, keterangan)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(nama, jenis, parseInt(jumlah), tanggal_masuk, kandang, status || 'Aktif', keterangan || '');
    res.json({ id: result.lastInsertRowid, message: 'Kelompok itik berhasil ditambahkan' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  const { nama, jenis, jumlah, tanggal_masuk, kandang, status, keterangan } = req.body;
  try {
    db.prepare(`
      UPDATE kelompok_itik SET nama=?, jenis=?, jumlah=?, tanggal_masuk=?, kandang=?, status=?, keterangan=?
      WHERE id=?
    `).run(nama, jenis, parseInt(jumlah), tanggal_masuk, kandang, status, keterangan || '', req.params.id);
    res.json({ message: 'Kelompok itik berhasil diperbarui' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM kelompok_itik WHERE id = ?').run(req.params.id);
    res.json({ message: 'Kelompok itik berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mutasi populasi
router.get('/:id/mutasi', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT * FROM mutasi_populasi WHERE kelompok_id = ? ORDER BY tanggal DESC
    `).all(req.params.id);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/mutasi', (req, res) => {
  const { tanggal, jenis_mutasi, jumlah, keterangan } = req.body;
  if (!tanggal || !jenis_mutasi || !jumlah) {
    return res.status(400).json({ error: 'Field wajib: tanggal, jenis_mutasi, jumlah' });
  }
  try {
    db.prepare(`
      INSERT INTO mutasi_populasi (kelompok_id, tanggal, jenis_mutasi, jumlah, keterangan)
      VALUES (?, ?, ?, ?, ?)
    `).run(req.params.id, tanggal, jenis_mutasi, parseInt(jumlah), keterangan || '');

    // Update jumlah di kelompok
    const kelompok = db.prepare('SELECT jumlah FROM kelompok_itik WHERE id = ?').get(req.params.id);
    let newJumlah = kelompok.jumlah;
    if (jenis_mutasi === 'Penambahan') newJumlah += parseInt(jumlah);
    else newJumlah = Math.max(0, newJumlah - Math.abs(parseInt(jumlah)));
    db.prepare('UPDATE kelompok_itik SET jumlah = ? WHERE id = ?').run(newJumlah, req.params.id);

    res.json({ message: 'Mutasi berhasil dicatat' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
