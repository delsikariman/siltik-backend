const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type'],
}));
app.use(express.json());

// Load DB (initializes + seeds)
require('./database');

// Routes
app.use('/api/kelompok-itik', require('./routes/kelompokItik'));
app.use('/api/produksi-telur', require('./routes/produksiTelur'));
app.use('/api/stok-pakan', require('./routes/stokPakan'));
app.use('/api/pemberian-pakan', require('./routes/pemberianPakan'));
app.use('/api/kesehatan', require('./routes/kesehatan'));
app.use('/api/vaksinasi', require('./routes/vaksinasi'));
app.use('/api/penjualan', require('./routes/penjualan'));
app.use('/api/keuangan', require('./routes/keuangan'));
app.use('/api/pelanggan', require('./routes/pelanggan'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/laporan', require('./routes/laporan'));

// Backup DB endpoint
app.get('/api/backup', (req, res) => {
  const dbPath = path.join(__dirname, 'peternak_itik.db');
  if (!fs.existsSync(dbPath)) {
    return res.status(404).json({ error: 'Database tidak ditemukan' });
  }
  const date = new Date().toISOString().split('T')[0];
  res.download(dbPath, `backup_peternak_itik_${date}.db`);
});

app.listen(PORT, () => {
  console.log(`🦆 Server berjalan di http://localhost:${PORT}`);
});
