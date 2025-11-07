// backend/models/medicineModel.js
const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema({
  name: { type: String, index: true, required: true }, // e.g., "Crocin"
  genericName: { type: String, index: true, required: true }, // e.g., "Paracetamol"
  
  // --- NEW FIELDS ---
  drugClass: { type: String, index: true }, // e.g., "Analgesic" or "NSAID"
  ailments: [{ type: String, index: true }], // e.g., ["Pain Relief", "Fever"]
  description: { type: String, default: '' }, // This will explain "how it's different"
  // --- END NEW FIELDS ---
  
  pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: 'Pharmacy', required: true },
  price: { type: Number, required: true },
  stock: { type: Number, default: 0 }
}, { timestamps: true });

medicineSchema.index({ name: 'text', genericName: 'text' });
module.exports = mongoose.model('Medicine', medicineSchema);