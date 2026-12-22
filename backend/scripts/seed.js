require('dotenv').config();
const { connectDB, disconnectDB } = require('../config/db');
const { seedIfEmpty } = require('../services/seedService');

async function run() {
  try {
    await connectDB();
    const res = await seedIfEmpty();
    console.log(res);
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
}

run();
