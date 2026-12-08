/**
 * One-time: add an admin to the existing company.
 *
 *   pnpm create-admin <email> <password> [name]
 *
 * Admins are not scoped per company (this is a single-company system), so the
 * only requirement is that the company document already exists — the new admin
 * can sign in and manage everything immediately. Credentials are passed as
 * arguments on purpose, so they never live in the repository.
 * Existing data is untouched; the script refuses if the email is already taken.
 */
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import { Admin } from "../src/models/Admin";
import { Company } from "../src/models/Company";

async function main() {
  const [rawEmail, password, ...nameParts] = process.argv.slice(2);
  if (!rawEmail || !password) {
    console.error("Usage: pnpm create-admin <email> <password> [name]");
    process.exit(1);
  }
  const email = rawEmail.toLowerCase().trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error(`"${rawEmail}" is not a valid email`);
  if (password.length < 8) throw new Error("Password must be at least 8 characters");
  const name = nameParts.join(" ").trim() || email.split("@")[0];

  await connectDB();

  const company = await Company.findOne();
  if (!company) {
    throw new Error("No company document found — run `pnpm seed` first to create the company.");
  }

  const existing = await Admin.findOne({ email });
  if (existing) {
    throw new Error(
      `An admin with ${email} already exists. Use \`pnpm reset-password ${email} <newPassword>\` instead.`,
    );
  }

  const admin = await Admin.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
  });

  console.log(`✓ Admin created for ${company.name}: ${admin.name} <${admin.email}>`);
  console.log("  They can sign in at /login with the password you passed.");
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("✗", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
