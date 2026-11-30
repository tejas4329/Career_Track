import 'dotenv/config';
import mongoose from 'mongoose';
import { seedQuestionsFromDir } from '../services/interviewService.js';

async function main() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('MONGO_URI is required in server/.env');
    process.exit(1);
  }

  await mongoose.connect(uri);
  try {
    const result = await seedQuestionsFromDir();
    if (result.warnings.length > 0) {
      console.warn('Warnings during question seeding:');
      for (const w of result.warnings) {
        console.warn(` - ${w}`);
      }
    }
    console.log(
      `Seeded questions complete: ${result.inserted} inserted, ${result.updated} updated (${result.total} valid records).`
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('Failed to seed questions:', err);
  process.exit(1);
});

