import dotenv from 'dotenv';
import connectDB from './config/db.js';
import { resetDemoUsers } from './services/seedService.js';

import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

const seedData = async () => {
  try {
    await connectDB();

    await resetDemoUsers();

    console.log('\n✅  Both demo users seeded safely (real users untouched)!');
    console.log('   MERN Demo:');
    console.log('     Email   : demo@careertrack.dev');
    console.log('     Password: Demo@123');
    console.log('   Analyst Demo:');
    console.log('     Email   : analyst@careertrack.dev');
    console.log('     Password: Demo@123\n');

    process.exit(0);
  } catch (error) {
    console.error(`[Seed Error]: ${error.message}`);
    console.error(error);
    process.exit(1);
  }
};

seedData();
