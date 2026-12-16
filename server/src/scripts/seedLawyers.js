if (require.main === module) {
  require('dotenv').config({ quiet: true });
  require('../config/dns');
}

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Lawyer = require('../models/Lawyer');

const profiles = [
  {
    slug: 'demo-meera-sethi',
    name: 'Meera Sethi',
    specialty: 'court',
    city: 'Jalandhar',
    experienceYears: 8,
    languages: ['English', 'Hindi', 'Punjabi'],
  },
  {
    slug: 'demo-arjun-malhotra',
    name: 'Arjun Malhotra',
    specialty: 'consumer',
    city: 'Ludhiana',
    experienceYears: 6,
    languages: ['English', 'Hindi', 'Punjabi'],
  },
  {
    slug: 'demo-simran-kaur',
    name: 'Simran Kaur',
    specialty: 'fir',
    city: 'Amritsar',
    experienceYears: 7,
    languages: ['English', 'Hindi', 'Punjabi'],
  },
  {
    slug: 'demo-tanya-sharma',
    name: 'Tanya Sharma',
    specialty: 'general',
    city: 'Chandigarh',
    experienceYears: 10,
    languages: ['English', 'Hindi', 'Punjabi'],
  },
];

async function seedLawyers() {
  await Lawyer.init();
  for (const profile of profiles) {
    await Lawyer.updateOne(
      { slug: profile.slug },
      { $setOnInsert: profile },
      { upsert: true, runValidators: true }
    );
  }
}

async function main() {
  try {
    await connectDB();
    await seedLawyers();
    console.log(profiles.length, 'sample lawyer profiles are ready.');
  } catch (error) {
    console.error('Seeding failed:', error.name, error.code);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) main();

module.exports = seedLawyers;
