const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, '../data');

if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir);

function getFilePath(file) {
  return path.join(dataDir, `${file}.json`);
}

function getAll(file) {
  const filePath = getFilePath(file);
  if (!fs.existsSync(filePath)) return [];
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function getById(file, id) {
  const data = getAll(file);
  return data.find(item => item.id === id);
}

function insert(file, record) {
  const data = getAll(file);
  data.push(record);
  fs.writeFileSync(getFilePath(file), JSON.stringify(data, null, 2));
}

function update(file, id, newData) {
  const data = getAll(file);
  const index = data.findIndex(item => item.id === id);
  if (index !== -1) {
    data[index] = { ...data[index], ...newData };
    fs.writeFileSync(getFilePath(file), JSON.stringify(data, null, 2));
  }
}

module.exports = { getAll, getById, insert, update };