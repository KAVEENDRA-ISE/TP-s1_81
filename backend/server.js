// server.js (Complete file with Simulated Report Sending)
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const multer = require('multer');
const fs = require('fs').promises;
const path = require('path');
const { body, validationResult } = require('express-validator');

// --- NEW IMPORTS ---
const nodemailer = require('nodemailer');
const ExcelJS = require('exceljs');
// --- END NEW IMPORTS ---

const symptomDB = require('./symptomDatabase.json');
const { extractTextFromImage } = require('./orcServer');
const Pharmacy = require('./models/pharmacyModel');
const Medicine = require('./models/medicineModel');

const app = express();
app.use(cors());
app.use(helmet());
app.use(express.json());

// --- NodeMailer Transporter Setup ---
const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false, // true for 465, false for other ports
    auth: {
        user: process.env.SENDER_EMAIL,
        pass: process.env.SENDER_PASSWORD
    }
});

/* DEBUG: log all incoming requests */
// ... (All other middleware and utility functions are the same) ...
app.use((req, res, next) => {
  console.log('[REQ]', req.method, req.originalUrl, 'from', req.ip);
  if (req.headers['content-type'] && req.headers['content-type'].startsWith('multipart/')) {
    console.log('  content-type: multipart/form-data (upload)');
  }
  next();
});

/* Basic rate limiting */
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
});
app.use('/api/', apiLimiter);

/* --- ensure uploads dir exists --- */
const uploadDir = path.join(__dirname, 'uploads');
(async () => {
  try {
    await fs.mkdir(uploadDir, { recursive: true });
    if (process.env.NODE_ENV !== 'production') console.log('Uploads dir ready:', uploadDir);
  } catch (e) {
    console.error('Failed to create uploads directory:', e);
    process.exit(1);
  }
})();

/* --- Multer setup for file uploads (images only) --- */
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const imageFileFilter = (req, file, cb) => {
  if (!file.mimetype.startsWith('image/')) {
    return cb(new Error('Only image uploads are allowed'), false);
  }
  cb(null, true);
};
const upload = multer({
  storage,
  fileFilter: imageFileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }
});

/* --- DB Connection --- */
const MONGO = process.env.MONGO_URI;
if (!MONGO) {
  console.error('Missing MONGO_URI in .env');
  process.exit(1);
}
mongoose.connect(MONGO, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => {
    if (process.env.NODE_ENV !== 'production') console.log('Connected to MongoDB');
  })
  .catch(err => {
    console.error('Mongo connection error', err);
    process.exit(1);
  });

/* Utility: Haversine distance (km) */
function haversineDistance([lon1, lat1], [lon2, lat2]) {
  const toRad = deg => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

/* Normalize score components */
function computeScore({ price, distanceKm, stock }) {
  const priceNorm = Math.min(100, (price / 200) * 100);
  const distNorm = Math.min(100, (distanceKm / 10) * 100);
  const stockNorm = Math.max(0, 100 - (stock || 0));
  const wPrice = 0.5, wDist = 0.3, wStock = 0.2;
  return (priceNorm * wPrice) + (distNorm * wDist) + (stockNorm * wStock);
}

/* Helper for Medicine Searching */
async function searchMedicinesAndSubstitutes(query, pharmacyIds, isTextSearch) {
  const cleanedQuery = query.toLowerCase();
  
  const medsInPharmacies = await Medicine.find({
    pharmacy: { $in: pharmacyIds }
  }).populate('pharmacy').lean();

  let matchedMedicines = medsInPharmacies.filter(m => {
    return m.name.toLowerCase() === cleanedQuery || m.genericName.toLowerCase() === cleanedQuery;
  });

  if (matchedMedicines.length > 0) {
    return { results: matchedMedicines, message: `Found ${matchedMedicines.length} result(s) for "${query}".` };
  }

  let targetGeneric = cleanedQuery;
  
  if (isTextSearch) {
    const medData = await Medicine.findOne({ name: { $regex: new RegExp(`^${cleanedQuery}$`, 'i') } }).lean();
    if (medData) {
      targetGeneric = medData.genericName.toLowerCase();
    }
  }

  let substitutes = medsInPharmacies.filter(m => {
    return m.genericName.toLowerCase() === targetGeneric;
  });

  if (substitutes.length > 0) {
    const subResults = substitutes.map(s => ({ ...s, isSubstitute: true }));
    return { 
      results: subResults, 
      message: `No "${query}" found nearby. Showing ${substitutes.length} substitute(s) based on active ingredient "${targetGeneric}".` 
    };
  }

  return { 
    results: [], 
    message: `No medicines or substitutes matching "${query}" were found in nearby pharmacies.` 
  };
}

/* --- Health & readiness endpoints --- */
app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.get('/ready', (req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.json({ ready });
});


/* --- Text-Based Search Endpoint --- */
app.post(
  '/api/search-by-text',
  body('medicineName').exists().withMessage('medicineName is required').bail().isString().notEmpty(),
  body('latitude').exists().withMessage('latitude is required').bail().isFloat({ min: -90, max: 90 }),
  body('longitude').exists().withMessage('longitude is required').bail().isFloat({ min: -180, max: 180 }),
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }
      
      const { medicineName, latitude, longitude } = req.body;
      const lat = parseFloat(latitude);
      const lon = parseFloat(longitude);
      const userCoords = [lon, lat];

      const nearbyPharmacies = await Pharmacy.find({
        location: {
          $nearSphere: {
            $geometry: { type: "Point", coordinates: userCoords },
            $maxDistance: 10000
          }
        }
      }).lean().limit(50);
      
      if (!nearbyPharmacies.length) {
        return res.json({ results: [], message: 'No pharmacies found nearby.' });
      }
      const pharmacyIds = nearbyPharmacies.map(p => p._id);

      const { results: medicineList, message } = await searchMedicinesAndSubstitutes(medicineName, pharmacyIds, true);

      const results = medicineList.map(med => {
        const ph = med.pharmacy || {};
        const phCoords = (ph.location && ph.location.coordinates) ? ph.location.coordinates : [0, 0];
        const distanceKm = haversineDistance(userCoords, phCoords);
        const score = computeScore({ price: med.price || 0, distanceKm, stock: med.stock || 0 });

        return {
          medicineId: med._id,
          medicineName: med.name,
          genericName: med.genericName,
          isSubstitute: med.isSubstitute || false,
          pharmacyId: ph._id,
          pharmacyName: ph.name,
          address: ph.address,
          phone: ph.phone || null,
          price: med.price,
          stock: med.stock,
          distanceKm: Number(distanceKm.toFixed(2)),
          coordinates: phCoords,
          score: Number(score.toFixed(2))
        };
      });

      const sorted = results.sort((a, b) => a.score - b.score);
      
      const limit = Math.max(1, Math.min(50, parseInt(req.query.limit) || 10));
      const page = Math.max(1, parseInt(req.query.page) || 1);
      const start = (page - 1) * limit;
      const paged = sorted.slice(start, start + limit);
      const bestOption = sorted.length ? sorted[0] : null;

      return res.json({
        query: { medicineName, userLocation: { lat, lon } },
        message: message,
        count: sorted.length,
        page, limit,
        bestOption,
        results: paged
      });

    } catch (err) {
      return next(err);
    }
  }
);

/* --- Image Search Endpoint (Unchanged) --- */
app.post(
  '/api/search-by-image',
  upload.single('prescription'),
  body('latitude').exists().withMessage('latitude is required').bail().isFloat({ min: -90, max: 90 }),
  body('longitude').exists().withMessage('longitude is required').bail().isFloat({ min: -180, max: 180 }),
  async (req, res, next) => {
    let uploadedPath;
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        if (req.file && req.file.path) await fs.unlink(req.file.path).catch(() => {});
        return res.status(400).json({ errors: errors.array() });
      }
      if (!req.file) return res.status(400).json({ message: 'No image uploaded.' });
      uploadedPath = req.file.path;

      const lat = parseFloat(req.body.latitude);
      const lon = parseFloat(req.body.longitude);
      const userCoords = [lon, lat];

      const extractedText = await extractTextFromImage(uploadedPath);
      if (!extractedText || !extractedText.trim()) {
        return res.status(422).json({ message: 'Unable to extract text from image.' });
      }

      const tokens = extractedText.split(/\s+/).filter(t => t.length > 2);
      const medicineName = tokens[0] || extractedText.split(/\s+/)[0];

      const nearbyPharmacies = await Pharmacy.find({
        location: {
          $nearSphere: {
            $geometry: { type: "Point", coordinates: userCoords },
            $maxDistance: 10000
          }
        }
      }).lean().limit(50);

      if (!nearbyPharmacies.length) {
        return res.json({ results: [], message: 'No pharmacies found nearby.' });
      }
      const pharmacyIds = nearbyPharmacies.map(p => p._id);

      const { results: medicineList, message } = await searchMedicinesAndSubstitutes(medicineName, pharmacyIds, false);

      const results = medicineList.map(med => {
        const ph = med.pharmacy || {};
        const phCoords = (ph.location && ph.location.coordinates) ? ph.location.coordinates : [0, 0];
        const distanceKm = haversineDistance(userCoords, phCoords);
        const score = computeScore({ price: med.price || 0, distanceKm, stock: med.stock || 0 });

        return {
          medicineId: med._id,
          medicineName: med.name,
          genericName: med.genericName,
          isSubstitute: med.isSubstitute || false,
          pharmacyId: ph._id,
          pharmacyName: ph.name,
          address: ph.address,
          phone: ph.phone || null,
          price: med.price,
          stock: med.stock,
          distanceKm: Number(distanceKm.toFixed(2)),
          coordinates: phCoords,
          score: Number(score.toFixed(2))
        };
      });
      
      const sorted = results.sort((a, b) => a.score - b.score);
      const limit = Math.max(1, Math.min(50, parseInt(req.query.limit) || 10));
      const page = Math.max(1, parseInt(req.query.page) || 1);
      const start = (page - 1) * limit;
      const paged = sorted.slice(start, start + limit);
      const bestOption = sorted.length ? sorted[0] : null;

      return res.json({
        query: { medicineName, userLocation: { lat, lon } },
        message: message,
        count: sorted.length,
        page, limit,
        bestOption,
        results: paged
      });

    } catch (err) {
      return next(err);
    } finally {
      if (uploadedPath) {
        fs.unlink(uploadedPath).catch(e => {});
      }
    }
  }
);

/* Single medicine details (Unchanged) */
app.get('/api/medicine/:id', async (req, res, next) => {
  try {
    const med = await Medicine.findById(req.params.id).populate('pharmacy').lean();
    if (!med) return res.status(404).json({ message: 'Medicine not found' });
    res.json(med);
  } catch (err) {
    next(err);
  }
});

/* Nearby pharmacies endpoint (Unchanged) */
app.get('/api/pharmacies/nearby', async (req, res, next) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lon = parseFloat(req.query.lon);
    const radius = parseInt(req.query.radius) || 10000;
    if (Number.isNaN(lat) || Number.isNaN(lon)) return res.status(400).json({ message: 'lat & lon required' });

    const userCoords = [lon, lat];
    const nearby = await Pharmacy.find({
      location: {
        $nearSphere: {
          $geometry: { type: 'Point', coordinates: userCoords },
          $maxDistance: radius
        }
      }
    }).limit(100).lean();

    res.json({ count: nearby.length, pharmacies: nearby });
  } catch (err) {
    next(err);
  }
});

/* Chatbot Endpoint (Unchanged) */
app.post(
  '/api/chatbot',
  body('query').exists().withMessage('query is required').bail().isString().notEmpty(),
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    const query = req.body.query.toLowerCase();
    let match = null;

    for (const key in symptomDB) {
      if (query.includes(key)) {
        match = symptomDB[key];
        break;
      }
    }

    const disclaimer = "IMPORTANT: I am a helpful AI assistant, not a doctor. This information is not medical advice. Please consult a healthcare professional for a real diagnosis.";

    if (match) {
      res.json({ status: 'found', match: match, disclaimer: disclaimer });
    } else {
      res.json({ status: 'not_found', message: "I'm sorry, I don't have information on those symptoms. I can help with 'headache', 'fever', 'cough', or 'allergies'.", disclaimer: disclaimer });
    }
  }
);


// --- NEW REPORT GENERATION ENDPOINT (Non-UiPath) ---
app.post(
  '/api/generate-report',
  body('email').isEmail().withMessage('A valid email is required'),
  body('results').isArray().withMessage('Results must be an array'),
  async (req, res) => {
    const { email, results } = req.body;
    
    // 1. Create Excel Workbook
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Medicine Report');

    // Define columns
    worksheet.columns = [
      { header: 'Medicine Name', key: 'medicineName', width: 20 },
      { header: 'Generic Name', key: 'genericName', width: 20 },
      { header: 'Pharmacy', key: 'pharmacyName', width: 30 },
      { header: 'Price (₹)', key: 'price', width: 15 },
      { header: 'Stock', key: 'stock', width: 10 },
      { header: 'Distance (km)', key: 'distanceKm', width: 15 },
      { header: 'Address', key: 'address', width: 40 },
    ];

    // Add rows from results
    results.forEach(item => {
      worksheet.addRow({
        medicineName: item.medicineName,
        genericName: item.genericName,
        pharmacyName: item.pharmacyName,
        price: item.price,
        stock: item.stock,
        distanceKm: item.distanceKm,
        address: item.address,
      });
    });

    // Write the workbook to a buffer
    const buffer = await workbook.xlsx.writeBuffer();

    // 2. Send Email
    const mailOptions = {
      from: process.env.SENDER_EMAIL,
      to: email,
      subject: '✅ Smart Medicine Locator: Your Availability Report',
      html: `
        <p>Dear User,</p>
        <p>Your medicine availability report is attached, based on your recent search.</p>
        <p>The report includes pricing, stock, and location details for ${results.length} found options.</p>
        <p>Thank you for using the Smart Medicine Locator!</p>
      `,
      attachments: [{
        filename: 'MedicineReport.xlsx',
        content: buffer,
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      }]
    };

    try {
      await transporter.sendMail(mailOptions);
      console.log(`Email sent successfully to ${email}`);
      // Success response for the frontend
      res.json({ message: 'Report generated and sent successfully to your email!' });
    } catch (error) {
      console.error('Email Sending Error:', error);
      // Detailed error log for the frontend
      res.status(500).json({ message: 'Failed to send email. Check your SENDER_EMAIL and SENDER_PASSWORD settings in the .env file.' });
    }
  }
);


/* Generic error handler (last middleware) */
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err && err.stack ? err.stack : err);
  res.status(500).json({ message: 'Internal Server Error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server listening on ${PORT}`));