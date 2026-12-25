import "dotenv/config";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import bcrypt from "bcryptjs";
import connectDB, { disconnectDB } from "../config/db.js";
import User from "../models/User.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_SALT_ROUNDS = 12;

const readAdminInputs = async () => {
  const envName = process.env.INIT_ADMIN_NAME;
  const envEmail = process.env.INIT_ADMIN_EMAIL;
  const envPassword = process.env.INIT_ADMIN_PASSWORD;

  if (envName && envEmail && envPassword) {
    return {
      name: envName,
      email: envEmail,
      password: envPassword,
    };
  }

  if (!input.isTTY) {
    throw new Error(
      "Non-interactive shell detected. Provide INIT_ADMIN_NAME, INIT_ADMIN_EMAIL, and INIT_ADMIN_PASSWORD environment variables or run in an interactive terminal."
    );
  }

  const rl = readline.createInterface({ input, output });
  try {
    const name = await rl.question("Admin Full Name (2-50 chars): ");
    const email = await rl.question("Admin Email Address: ");
    const password = await rl.question(
      "Admin Password (8-128 chars, will not be stored in plain text): "
    );
    return { name, email, password };
  } finally {
    rl.close();
  }
};

const createInitialAdmin = async () => {
  const { name, email, password } = await readAdminInputs();

  const trimmedName = (name || "").trim();
  const normalizedEmail = (email || "").trim().toLowerCase();

  if (trimmedName.length < 2 || trimmedName.length > 50) {
    throw new Error("Admin name must contain between 2 and 50 characters.");
  }

  if (!EMAIL_REGEX.test(normalizedEmail)) {
    throw new Error("Please provide a valid admin email address.");
  }

  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128
  ) {
    throw new Error("Admin password must contain between 8 and 128 characters.");
  }

  await connectDB();

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new Error(`An account already exists with email: ${normalizedEmail}`);
  }

  const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
  await User.create({
    name: trimmedName,
    email: normalizedEmail,
    password: hashedPassword,
    role: "admin",
    isActive: true,
  });

  console.log(`Administrator account created successfully for ${normalizedEmail}`);
};

(async () => {
  try {
    await createInitialAdmin();
  } catch (error) {
    console.error("Admin bootstrap failed:", error.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB().catch(() => {});
  }
})();
