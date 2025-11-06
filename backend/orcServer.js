// ocrService.js
const Tesseract = require('tesseract.js');
const fs = require('fs');

async function extractTextFromImage(imagePath) {
  if (!fs.existsSync(imagePath)) {
    throw new Error(`Image not found: ${imagePath}`);
  }
  console.log(`Starting OCR for: ${imagePath}`);
  try {
    const { data: { text } } = await Tesseract.recognize(
      imagePath,
      'eng',
      { logger: m => {} } // no verbose logging by default
    );
    const cleaned = text ? text.replace(/\s+/g, ' ').trim() : '';
    console.log('OCR done. Extracted length:', cleaned.length);
    return cleaned;
  } catch (err) {
    console.error('Tesseract error:', err);
    throw new Error('OCR failed');
  }
}

module.exports = { extractTextFromImage };