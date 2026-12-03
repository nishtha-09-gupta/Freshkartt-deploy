import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../configs/db.js';
import Coupon from '../models/Coupon.js';

const serverDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
dotenv.config({ path: path.join(serverDir, '.env') });

const expiryDate = new Date();
expiryDate.setDate(expiryDate.getDate() + 90);
const coupons = [
  { code: 'WELCOME50', description: '₹50 off your first FreshKartt order above ₹299.', discountType: 'flat', discountValue: 50, minimumOrderValue: 299, expiryDate, isFirstOrderOnly: true, isActive: true, perUserLimit: 1 },
  { code: 'FRESH100', description: 'Save 10% on orders above ₹499, up to ₹100 off.', discountType: 'percentage', discountValue: 10, minimumOrderValue: 499, maximumDiscount: 100, expiryDate, isActive: true, perUserLimit: 1 },
  { code: 'FAMILY200', description: 'Take ₹200 off a family stock-up above ₹1,499.', discountType: 'flat', discountValue: 200, minimumOrderValue: 1499, expiryDate, isActive: true, perUserLimit: 1 },
];

const main = async () => {
  const apply = process.argv.includes('--apply');
  const unknownArgs = process.argv.slice(2).filter(arg => arg !== '--apply');
  if (unknownArgs.length) throw new Error(`Unknown option(s): ${unknownArgs.join(', ')}. Use --apply to write coupons; otherwise this is a dry run.`);
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not configured in server/.env or the process environment.');
  if (!apply) {
    console.log(`Dry run: ${coupons.length} coupons ready to add:`);
    console.log(coupons.map(({ code, description }) => `${code}: ${description}`).join('\n'));
    console.log('No database writes performed. Re-run with --apply to insert missing coupon codes.');
    return;
  }
  await connectDB();
  if (mongoose.connection.readyState !== 1) throw new Error('Could not connect to MongoDB; no coupons were written.');
  try {
    let inserted = 0;
    for (const coupon of coupons) {
      const result = await Coupon.updateOne({ code: coupon.code }, { $setOnInsert: coupon }, { upsert: true, runValidators: true });
      inserted += result.upsertedCount;
    }
    console.log(`Added ${inserted} coupon(s); existing coupon records were preserved.`);
  } finally { await mongoose.disconnect(); }
};

main().catch(async error => {
  console.error(error.message);
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  process.exitCode = 1;
});
