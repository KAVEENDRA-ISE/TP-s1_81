// backend/seed.js (Finalized with 50 Pharmacies)
require('dotenv').config();
const mongoose = require('mongoose');
const Pharmacy = require('./models/pharmacyModel');
const Medicine = require('./models/medicineModel');

const DB_URL = process.env.MONGO_URI;
if (!DB_URL) {
  console.error('Missing MONGO_URI in .env');
  process.exit(1);
}

// Helper to generate a random Indian phone number
function generatePhoneNumber() {
  return `+91${Math.floor(900000000 + Math.random() * 99999999)}`;
}

// Helper to slightly adjust coordinates for duplicates (in meters)
function jitterCoords(coord, meters) {
  const deg = meters / 111000;
  return coord + ((Math.random() * 2 - 1) * deg * 0.5); // Jitter by max 500 meters
}

async function seed() {
  await mongoose.connect(DB_URL, { useNewUrlParser: true, useUnifiedTopology: true });
  console.log('Connected to DB');

  await Pharmacy.deleteMany({});
  await Medicine.deleteMany({});
  console.log('Cleared old data.');

  // --- 1. BASE PHARMACY DATA ---
  // We keep the original 10 locations but will duplicate them.
  const basePharmacies = [
    { name: 'Apollo Pharmacy', address: '47, Jayanagar 4th Block', lat: 12.9288, lng: 77.5818 },
    { name: 'MedPlus', address: '22, CMH Road, Indiranagar', lat: 12.9772, lng: 77.6406 },
    { name: 'HealthHub', address: '15, Koramangala 5th Block', lat: 12.9345, lng: 77.6244 },
    { name: 'CarePoint Pharmacy', address: '80 Ft Rd, RMV 2nd Stage', lat: 13.0334, lng: 77.5804 },
    { name: 'CityMeds', address: '112, Brigade Road', lat: 12.9710, lng: 77.6078 },
    { name: 'Greenway Pharmacy', address: '11th Main, Malleshwaram', lat: 13.0020, lng: 77.5705 },
    { name: 'LifeCare Pharmacy', address: '6, 100 Ft Rd, HSR Layout', lat: 12.9123, lng: 77.6446 },
    { name: 'QuickMeds', address: '9th Main Rd, Vijayanagar', lat: 12.9740, lng: 77.5358 },
    { name: 'Wellness Pharmacy', address: '201, Whitefield Main Road', lat: 12.9701, lng: 77.7497 },
    { name: 'TrustPharma', address: '4th Cross, Yelahanka New Town', lat: 13.0844, lng: 77.5930 }
  ];
  
  const createdPharmacies = [];
  const duplicationFactor = 5; // Creates 5 versions of each of the 10 originals = 50 total

  // --- 2. MULTIPLY AND JITTER LOCATIONS ---
  for (let i = 0; i < duplicationFactor; i++) {
      for (const originalPh of basePharmacies) {
          const suffix = (i > 0) ? ` (Unit ${i})` : ``; // Append (Unit X) to duplicates
          
          // Slight jittering for latitude and longitude
          const newLat = jitterCoords(originalPh.lat, 500); // 500 meters
          const newLng = jitterCoords(originalPh.lng, 500);

          const p = await Pharmacy.create({
              name: originalPh.name + suffix,
              address: originalPh.address + `, Bengaluru ${i+1}`,
              phone: generatePhoneNumber(),
              location: { 
                  type: 'Point', 
                  coordinates: [newLng, newLat] // [Longitude, Latitude]
              } 
          });
          createdPharmacies.push(p);
      }
  }

  console.log('Created', createdPharmacies.length, 'total pharmacies (5x multiplier).');
  
  // --- 3. MEDICINE DATA (Unchanged) ---
  const medicinesData = [
    { name: 'Crocin', generic: 'Paracetamol', drugClass: 'Analgesic', ailments: ['Pain Relief', 'Fever'], price: 20, description: 'Reduces pain and fever.' },
    { name: 'Dolo 650', generic: 'Paracetamol', drugClass: 'Analgesic', ailments: ['Pain Relief', 'Fever'], price: 22, description: 'High dose pain reliever.' },
    { name: 'Calpol', generic: 'Paracetamol', drugClass: 'Analgesic', ailments: ['Pain Relief', 'Fever'], price: 18, description: 'Common pain and fever relief.' },
    { name: 'Advil', generic: 'Ibuprofen', drugClass: 'NSAID', ailments: ['Pain Relief', 'Fever', 'Inflammation'], price: 50, description: 'Reduces pain, fever, AND swelling.' },
    { name: 'Brufen', generic: 'Ibuprofen', drugClass: 'NSAID', ailments: ['Pain Relief', 'Fever', 'Inflammation'], price: 55, description: 'Effective anti-inflammatory.' },
    { name: 'Zyrtec', generic: 'Cetirizine', drugClass: 'Antihistamine', ailments: ['Allergies', 'Runny Nose'], price: 30, description: 'Non-drowsy allergy relief.' },
    { name: 'Cetriz', generic: 'Cetirizine', drugClass: 'Antihistamine', ailments: ['Allergies', 'Runny Nose'], price: 28, description: 'Common cold/allergy relief.' },
    { name: 'Amoxil', generic: 'Amoxicillin', drugClass: 'Antibiotic', ailments: ['Bacterial Infection'], price: 70, description: 'Penicillin-class antibiotic.' },
    { name: 'Moxatag', generic: 'Amoxicillin', drugClass: 'Antibiotic', ailments: ['Bacterial Infection'], price: 75, description: 'Extended-release Amoxicillin.' },
    { name: 'Calcirol', generic: 'Cholecalciferol', drugClass: 'Supplement', ailments: ['Bone Health'], price: 120, description: 'Vitamin D3 supplement.' },
    { name: 'D-Rise', generic: 'Cholecalciferol', drugClass: 'Supplement', ailments: ['Bone Health'], price: 110, description: 'Vitamin D supplement.' },
    { name: 'Glycomet', generic: 'Metformin', drugClass: 'Anti-Diabetic', ailments: ['Diabetes'], price: 85, description: 'Controls high blood sugar levels.' },
    { name: 'Gluformin', generic: 'Metformin', drugClass: 'Anti-Diabetic', ailments: ['Diabetes'], price: 90, description: 'Commonly prescribed for Type 2 diabetes.' },
    { name: 'Amlopres', generic: 'Amlodipine', drugClass: 'Anti-Hypertensive', ailments: ['High Blood Pressure'], price: 150, description: 'Calcium channel blocker for blood pressure.' },
    { name: 'Stamlo', generic: 'Amlodipine', drugClass: 'Anti-Hypertensive', ailments: ['High Blood Pressure'], price: 145, description: 'Used to treat hypertension.' },
  ];

  // --- 4. CREATE MEDICINE ENTRIES (Assigning all 50 pharmacies) ---
  let medCount = 0;
  for (const ph of createdPharmacies) {
    const numMeds = 15 + Math.floor(Math.random() * 10); 
    for (let j = 0; j < numMeds; j++) {
      const med = medicinesData[Math.floor(Math.random() * medicinesData.length)];
      
      const randomPrice = parseFloat((med.price + (Math.random() * 10 - 5)).toFixed(2));

      await Medicine.create({
        pharmacy: ph._id,
        name: med.name,
        genericName: med.generic,
        drugClass: med.drugClass, 
        ailments: med.ailments,   
        description: med.description, 
        price: randomPrice, 
        stock: Math.floor(Math.random() * 100)
      });
      medCount++;
    }
  }

  console.log('Seeding complete — created', medCount, 'total medicine entries across 50 pharmacies.');
  await mongoose.connection.close();
  process.exit(0);
}

seed().catch(err => {
  console.error('Seeding error:', err);
  process.exit(1);
});