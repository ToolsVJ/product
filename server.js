const express = require('express');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Database (simple JSON file)
const DB_PATH = path.join(__dirname, 'db.json');
if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify([]));
}

// File Uploads with Multer
const uploadPath = path.join(__dirname, 'public/uploads');
if (!fs.existsSync(uploadPath)){
    fs.mkdirSync(uploadPath, { recursive: true });
}
const upload = multer({ dest: uploadPath });

// API Endpoint to SAVE a new product
app.post('/api/products', upload.fields([
    { name: 'photos', maxCount: 10 },
    { name: 'video', maxCount: 1 },
    { name: 'detailVideo', maxCount: 1 }
]), (req, res) => {
    console.log('Received submission...');
    const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
    const newProduct = { id: Date.now(), ...req.body };

    if (req.files.photos) {
        newProduct.photo_files = req.files.photos.map(f => `uploads/${f.filename}`);
    }
    if (req.files.video) {
        newProduct.product_video_file = `uploads/${req.files.video[0].filename}`;
    }
    if (req.files.detailVideo) {
        newProduct.detail_video_file = `uploads/${req.files.detailVideo[0].filename}`;
    }

    db.push(newProduct);
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
    res.status(201).json({ message: 'Product saved successfully!' });
});

// API Endpoint to EXPORT all products to Excel
app.get('/api/products/export', (req, res) => {
    try {
        const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
        if (db.length === 0) {
            return res.status(404).send('No products to export.');
        }
        
        const productsForSheet = db.map(p => ({
            'Product ID': p.product_id, 'Product Name': p.product_name, 'Brand': p.brand,
            'Keywords': p.keywords, 'Place of Origin': p.origin, 'MOQ 1': p.moq1,
            'FOB 1': p.fob1, 'Uploaded Photos': p.photo_files ? p.photo_files.join(', ') : 'N/A',
        }));

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(productsForSheet);
        XLSX.utils.book_append_sheet(wb, ws, 'Products');

        const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

        res.setHeader('Content-Disposition', 'attachment; filename="products_export.xlsx"');
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.send(buffer);
    } catch (error) {
        console.error('Failed to export Excel:', error);
        res.status(500).send('Could not generate Excel file.');
    }
});

// Start Server
app.listen(PORT, () => {
    console.log(`✅ Server is running at http://localhost:${PORT}`);
});