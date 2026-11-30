import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import connectDB from '../config/db.js';
import { seedGoalTemplatesFromDir } from '../services/goalPlanService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config();

const run = async () => {
  try {
    await connectDB();
    const summary = await seedGoalTemplatesFromDir();

    if (summary.warnings.length > 0) {
      console.warn('\n[Seed Goals Warnings]:');
      for (const w of summary.warnings) {
        console.warn(`  ⚠ ${w}`);
      }
    }

    console.log(
      `\n[Seed Goals]: Processed ${summary.total} templates from [${summary.files.join(', ')}] ` +
        `(inserted: ${summary.upsertedCount}, updated: ${summary.modifiedCount}, matched: ${summary.matchedCount}). User data untouched.`
    );
    process.exit(0);
  } catch (error) {
    console.error(`[Seed Goals Error]: ${error.message}`);
    console.error(error);
    process.exit(1);
  }
};

run();

