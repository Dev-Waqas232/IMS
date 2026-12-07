/** pnpm reset-password <email> <newPassword> */
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import { Admin } from "../src/models/Admin";

async function main() {
  const [email, password] = process.argv.slice(2);
  if (!email || !password) {
    console.error("Usage: pnpm reset-password <email> <newPassword>");
    process.exit(1);
  }
  if (password.length < 8) throw new Error("Password must be at least 8 characters");
  await connectDB();
  const admin = await Admin.findOne({ email: email.toLowerCase() });
  if (!admin) throw new Error(`No admin with email ${email}`);
  admin.passwordHash = await bcrypt.hash(password, 12);
  admin.tokenVersion = (admin.tokenVersion ?? 0) + 1;
  admin.resetTokenHash = null;
  admin.resetTokenExpires = null;
  await admin.save();
  console.log(`✓ Password reset for ${admin.email}. Existing sessions were signed out.`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("✗", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
