// server.js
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

// Import the AI/OCR function and Mongoose models (from Role 4)
const { extractTextFromImage } = require('./orcServer');
const Pharmacy = require('./models/pharmacyModel');
const Medicine = require('./models/medicineModel');

const app = express();
app.use(helmet());
app.use(express.json());

// CORS: tighten in production
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*'
}));

// Basic rate limiting
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60, // max 60 requests per window per IP
});
app.use('/api/', apiLimiter);

// --- ensure uploads dir exists ---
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

// --- Multer setup for file uploads (images only) ---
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
  limits: { fileSize: 5 * 1024 * 1024 } // 5 MB
});

// --- DB Connection ---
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
  const R = 6371; // Earth radius km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

/* Normalize score components to 0-100 then weighted sum (lower = better) */
function computeScore({ price, distanceKm, stock }) {
  const priceNorm = Math.min(100, (price / 200) * 100);
  const distNorm = Math.min(100, (distanceKm / 10) * 100);
  const stockNorm = Math.max(0, 100 - (stock || 0));
  const wPrice = 0.5, wDist = 0.3, wStock = 0.2;
  return (priceNorm * wPrice) + (distNorm * wDist) + (stockNorm * wStock);
}

/* --- Health & readiness endpoints --- */
app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.get('/ready', (req, res) => {
  const ready = mongoose.connection.readyState === 1; // 1 == connected
  res.json({ ready });
});

/* Main endpoint with validation & pagination */
app.post(
  '/api/search-by-image',
  upload.single('prescription'),
  // validators: latitude & longitude must be present and valid floats
  body('latitude').exists().withMessage('latitude is required').bail().isFloat({ min: -90, max: 90 }),
  body('longitude').exists().withMessage('longitude is required').bail().isFloat({ min: -180, max: 180 }),
  async (req, res, next) => {
    let uploadedPath;
    try {
      // multer already handled file; express-validator checks body
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        // If file was uploaded, clean it up
        if (req.file && req.file.path) await fs.unlink(req.file.path).catch(() => {});
        return res.status(400).json({ errors: errors.array() });
      }

      if (!req.file) return res.status(400).json({ message: 'No image uploaded.' });
      uploadedPath = req.file.path;

      const lat = parseFloat(req.body.latitude);
      const lon = parseFloat(req.body.longitude);
      if (Number.isNaN(lat) || Number.isNaN(lon)) {
        return res.status(400).json({ message: 'Invalid latitude or longitude.' });
      }

      // OCR
      const extractedText = await extractTextFromImage(uploadedPath);
      if (process.env.NODE_ENV !== 'production') console.log('🧾 Full OCR text:', extractedText);

      if (!extractedText || !extractedText.trim()) {
        return res.status(422).json({ message: 'Unable to extract text from image.' });
      }

      // Basic medicine name extraction (fallback)
      const tokens = extractedText.split(/\s+/).filter(t => t.length > 2);
      const medicineName = tokens[0] || extractedText.split(/\s+/)[0];

      // Find nearby pharmacies (within 10km)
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

      // Get pharmacy IDs
      const pharmacyIds = nearbyPharmacies.map(p => p._id);

      // --- Better medicine matching block (loads meds from those pharmacies) ---
      const cleanedText = extractedText.toLowerCase();

      const medsInPharmacies = await Medicine.find({
        pharmacy: { $in: pharmacyIds }
      }).populate('pharmacy').lean().limit(500);

      // first attempt: whole-word or substring match on medicine name
      let matchedMedicines = medsInPharmacies.filter(m => {
        if (!m.name) return false;
        const name = m.name.toLowerCase();
        const wholeWordRegex = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        return wholeWordRegex.test(cleanedText) || cleanedText.includes(name);
      });

      // fallback: token scanning using med name map
      if (!matchedMedicines.length) {
        const tokenList = extractedText.split(/\s+/).map(t => t.replace(/[^\w]/g,'')).filter(t => t.length > 2);
        const medNameMap = new Map();
        for (const m of medsInPharmacies) medNameMap.set((m.name || '').toLowerCase(), m);
        for (const tok of tokenList) {
          const t = tok.toLowerCase();
          if (medNameMap.has(t)) matchedMedicines.push(medNameMap.get(t));
        }
      }

      if (!matchedMedicines.length) {
        return res.json({
          results: [],
          message: `No medicines matching "${extractedText.split(/\s+/).slice(0,6).join(' ')}" found in nearby pharmacies.`
        });
      }

      const medicines = matchedMedicines;

      // Build results (distance, score)
      const results = medicines.map(med => {
        const ph = med.pharmacy || {};
        const phCoords = (ph.location && ph.location.coordinates) ? ph.location.coordinates : [0, 0];
        const distanceKm = haversineDistance(userCoords, phCoords);
        const score = computeScore({ price: med.price || 0, distanceKm, stock: med.stock || 0 });

        return {
          medicineId: med._id,
          medicineName: med.name,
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

      // Sort by score (lower is better)
      const sorted = results.sort((a, b) => a.score - b.score);

      // Pagination: ?limit=10&page=1  (default limit 10, max 50)
      const limit = Math.max(1, Math.min(50, parseInt(req.query.limit) || 10));
      const page = Math.max(1, parseInt(req.query.page) || 1);
      const start = (page - 1) * limit;
      const paged = sorted.slice(start, start + limit);

      const bestOption = sorted.length ? sorted[0] : null;

      return res.json({
        query: { medicineName, userLocation: { lat, lon } },
        count: sorted.length,
        page, limit,
        bestOption,
        results: paged
      });

    } catch (err) {
      return next(err);
    } finally {
      // Clean up uploaded file
      if (uploadedPath) {
        fs.unlink(uploadedPath).catch(e => {
          if (process.env.NODE_ENV !== 'production') console.warn('Failed to delete upload:', e.message);
        });
      }
    }
  }
);

/* Single medicine details (useful for product page) */
app.get('/api/medicine/:id', async (req, res, next) => {
  try {
    const med = await Medicine.findById(req.params.id).populate('pharmacy').lean();
    if (!med) return res.status(404).json({ message: 'Medicine not found' });
    res.json(med);
  } catch (err) {
    next(err);
  }
});

/* Nearby pharmacies endpoint (simple) */
app.get('/api/pharmacies/nearby', async (req, res, next) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lon = parseFloat(req.query.lon);
    const radius = parseInt(req.query.radius) || 10000; // meters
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

/* Generic error handler (last middleware) */
app.use((err, req, res, next) => {
  // log full error server-side
  console.error('Unhandled error:', err && err.stack ? err.stack : err);
  // friendly message to client
  res.status(500).json({ message: 'Internal Server Error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server listening on ${PORT}`));

