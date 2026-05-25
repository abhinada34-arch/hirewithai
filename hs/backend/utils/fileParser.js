const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

async function extractPDF(buffer) {
  const data = await pdfParse(buffer);
  return data.text;
}

async function extractDOCX(buffer) {
  const result = await mammoth.extractRawText({ buffer });
  return result.value;
}

module.exports = { extractPDF, extractDOCX };