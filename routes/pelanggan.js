const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT p.*,
        (SELECT COUNT(*) FROM transaksi_penjualan WHERE pelanggan_id = p.id) as jumlah_transaksi,
        (SELECT MAX(tanggal) FROM transaksi_penjualan WHERE pelanggan_id = p.id) as transaksi_terakhir
      FROM pelanggan p ORDER BY p.total_pembelian DESC
    `).all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  const { nama, telepon, alamat } = req.body;
  if (!nama) return res.status(400).json({ error: 'Nama pelanggan wajib diisi' });
  try {
    const result = db.prepare(`
      INSERT INTO pelanggan (nama, telepon, alamat, total_pembelian)
      VALUES (?, ?, ?, 0)
    `).run(nama, telepon || '', alamat || '');
    res.json({ id: result.lastInsertRowid, message: 'Pelanggan berhasil ditambahkan' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  const { nama, telepon, alamat } = req.body;
  try {
    db.prepare('UPDATE pelanggan SET nama=?, telepon=?, alamat=? WHERE id=?').run(nama, telepon || '', alamat || '', req.params.id);
    res.json({ message: 'Data pelanggan berhasil diperbarui' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM pelanggan WHERE id = ?').run(req.params.id);
    res.json({ message: 'Data pelanggan berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
