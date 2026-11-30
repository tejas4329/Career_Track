import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import connectDB from '../config/db.js';
import { seedCatalogFromFile } from '../services/catalogService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config();

const run = async () => {
  try {
    await connectDB();
    const summary = await seedCatalogFromFile();
    console.log(
      `[Seed Catalog]: Processed ${summary.total} problems across sheets [${summary.sheets.join(', ')}] ` +
        `(inserted: ${summary.upsertedCount}, updated: ${summary.modifiedCount}, matched: ${summary.matchedCount}). User data untouched.`
    );
    process.exit(0);
  } catch (error) {
    console.error(`[Seed Catalog Error]: ${error.message}`);
    console.error(error);
    process.exit(1);
  }
};

run();

