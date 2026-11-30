import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import connectDB from '../config/db.js';
import { migrateExistingProblemsToCatalog } from '../services/catalogService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config();

const run = async () => {
  try {
    await connectDB();
    const summary = await migrateExistingProblemsToCatalog();
    console.log(
      `[Migrate Catalog Links]: Scanned ${summary.scanned} unlinked problems — ` +
        `linked: ${summary.matched}, kept as custom (unmatched): ${summary.unmatched}, ` +
        `skipped duplicates: ${summary.skippedDuplicates}.`
    );
    process.exit(0);
  } catch (error) {
    console.error(`[Migrate Catalog Error]: ${error.message}`);
    console.error(error);
    process.exit(1);
  }
};

run();

