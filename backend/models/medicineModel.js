// medicineModel.js
const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema({
  name: { type: String, index: true, required: true },
  pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: 'Pharmacy', required: true },
  price: { type: Number, required: true },
  stock: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Medicine', medicineSchema);