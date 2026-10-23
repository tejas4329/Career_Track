import dotenv from 'dotenv';
import connectDB from './config/db.js';
import User from './models/User.js';
import { seedUserData } from './services/seedService.js';

import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

const seedData = async () => {
  try {
    await connectDB();

    const demoEmail = 'demo@careertrack.dev';

    // 1. Upsert demo user
    let demoUser = await User.findOne({ email: demoEmail });

    if (!demoUser) {
      demoUser = new User({
        name: 'Demo Student',
        email: demoEmail,
        password: 'Demo@123',
        targetRole: 'Backend Developer',
        bio: 'Final-year B.Tech CS student preparing for SWE campus placements. Focused on DSA, system design, and full-stack development.',
        githubUrl: 'https://github.com/demostudent',
        linkedinUrl: 'https://linkedin.com/in/demostudent',
        resumeUrl: 'https://drive.google.com/file/d/demo-resume/view',
        targets: { dsaProblems: 150 },
        skills: [
          { name: 'JavaScript', rating: 'Intermediate' },
          { name: 'Node.js', rating: 'Intermediate' },
          { name: 'React', rating: 'Intermediate' },
          { name: 'MongoDB', rating: 'Beginner' },
        ],
        certifications: [],
      });
      await demoUser.save();
      console.log('[Seed]: Demo user created.');
    } else {
      console.log('[Seed]: Demo user found — resetting data...');
    }

    // 2. Populate complete relative seed data for demo user
    await seedUserData(demoUser._id);

    console.log('\n✅  Demo seed complete!');
    console.log('   Email   : demo@careertrack.dev');
    console.log('   Password: Demo@123\n');

    process.exit(0);
  } catch (error) {
    console.error(`[Seed Error]: ${error.message}`);
    console.error(error);
    process.exit(1);
  }
};

seedData();
