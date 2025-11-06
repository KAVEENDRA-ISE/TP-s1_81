// seed.js
require('dotenv').config();
const mongoose = require('mongoose');
const Pharmacy = require('./models/pharmacyModel');
const Medicine = require('./models/medicineModel');


const DB_URL = process.env.MONGO_URI;
if (!DB_URL) {
  console.error('Missing MONGO_URI in .env');
  process.exit(1);
}

function jitterDeg(coord, meters) {
  const deg = meters / 111000;
  return coord + ((Math.random() * 2 - 1) * deg);
}

async function seed() {
  await mongoose.connect(DB_URL, { useNewUrlParser: true, useUnifiedTopology: true });
  console.log('Connected to DB');

  await Pharmacy.deleteMany({});
  await Medicine.deleteMany({});

  const baseLng = 77.50;
  const baseLat = 12.92;

  const pharmacyNames = [
    'Apollo Pharmacy', 'MedPlus', 'HealthHub', 'CarePoint Pharmacy',
    'CityMeds', 'Greenway Pharmacy', 'LifeCare Pharmacy',
    'QuickMeds', 'Wellness Pharmacy', 'TrustPharma'
  ];

  const created = [];
  for (let i = 0; i < pharmacyNames.length; i++) {
    const lng = jitterDeg(baseLng, 2000);
    const lat = jitterDeg(baseLat, 2000);
    const p = await Pharmacy.create({
      name: pharmacyNames[i],
      address: `Demo Address, Block ${i+1}`,
      phone: `+91${Math.floor(900000000 + Math.random() * 99999999)}`,
      location: { type: 'Point', coordinates: [lng, lat] }
    });
    created.push(p);
  }

  const medicineNames = ['Paracetamol', 'Aspirin', 'Amoxicillin', 'Cough Syrup', 'Cetirizine', 'Ibuprofen', 'Azithromycin'];

  for (const ph of created) {
    const count = 3 + Math.floor(Math.random() * 3);
    for (let j = 0; j < count; j++) {
      const medName = medicineNames[Math.floor(Math.random() * medicineNames.length)];
      const price = Math.floor(20 + Math.random() * 200);
      const stock = Math.floor(Math.random() * 100);
      await Medicine.create({
        name: medName,
        pharmacy: ph._id,
        price,
        stock
      });
    }
  }

  console.log('Seeding complete — created', created.length, 'pharmacies.');
  await mongoose.connection.close();
  process.exit(0);
}

seed().catch(err => {
  console.error('Seeding error:', err);
  process.exit(1);
});