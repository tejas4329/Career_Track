import dotenv from 'dotenv';
import connectDB from './config/db.js';
import User from './models/User.js';
import { seedUserData, seedAnalystData } from './services/seedService.js';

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
    const analystEmail = 'analyst@careertrack.dev';

    // 1. Upsert MERN demo user
    let demoUser = await User.findOne({ email: demoEmail });

    if (!demoUser) {
      demoUser = new User({
        name: 'Demo Student',
        email: demoEmail,
        password: 'Demo@123',
        domain: 'mern',
        targetRole: 'MERN Developer',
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
      console.log('[Seed]: MERN Demo user created.');
    } else {
      demoUser.domain = 'mern';
      demoUser.targetRole = 'MERN Developer';
      await demoUser.save();
      console.log('[Seed]: MERN Demo user found — resetting data...');
    }

    await seedUserData(demoUser._id);

    // 2. Upsert Data Analyst demo user
    let analystUser = await User.findOne({ email: analystEmail });

    if (!analystUser) {
      analystUser = new User({
        name: 'Demo Analyst',
        email: analystEmail,
        password: 'Demo@123',
        domain: 'data_analyst',
        targetRole: 'Data Analyst',
        bio: 'Final-year CS/Stats student focused on Data Analytics, BI dashboard engineering, and business insights.',
        githubUrl: 'https://github.com/demoanalyst',
        linkedinUrl: 'https://linkedin.com/in/demoanalyst',
        resumeUrl: 'https://drive.google.com/file/d/demo-analyst-resume/view',
        targets: { dsaProblems: 100 },
        skills: [
          { name: 'SQL', rating: 'Advanced' },
          { name: 'Excel', rating: 'Advanced' },
          { name: 'Python (pandas)', rating: 'Intermediate' },
          { name: 'Power BI', rating: 'Intermediate' },
          { name: 'Statistics', rating: 'Intermediate' },
          { name: 'Data cleaning', rating: 'Advanced' },
        ],
        certifications: [],
      });
      await analystUser.save();
      console.log('[Seed]: Data Analyst Demo user created.');
    } else {
      analystUser.domain = 'data_analyst';
      analystUser.targetRole = 'Data Analyst';
      await analystUser.save();
      console.log('[Seed]: Data Analyst Demo user found — resetting data...');
    }

    await seedAnalystData(analystUser._id);

    console.log('\n✅  Both demo users seeded successfully!');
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
