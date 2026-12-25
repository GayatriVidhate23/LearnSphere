import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import {
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  extractAuthToken,
  getAuthCookieOptions,
  getClearAuthCookieOptions,
  getClearCsrfCookieOptions,
  issueCsrfCookie,
} from "../utils/cookies.js";
import generateToken from "../utils/generateToken.js";
import { formatUser, isValidObjectId } from "../utils/validators.js";

const BCRYPT_SALT_ROUNDS = 12;

export const getCsrfToken = (_req, res) => {
  const csrfToken = issueCsrfCookie(res);
  return res.status(200).json({
    success: true,
    csrfToken,
  });
};

export const registerUser = async (req, res) => {
  try {
    const { name, email, password, role } = req.validatedBody;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role,
    });

    const token = generateToken(
      user._id.toString(),
      user.tokenVersion,
      user.role
    );
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    const csrfToken = issueCsrfCookie(res);

    return res.status(201).json({
      success: true,
      message: "Registration successful",
      csrfToken,
      user: formatUser(user, true),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    console.error("Registration error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Internal server error during registration",
    });
  }
};

export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.validatedBody;

    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Account is deactivated. Contact an administrator.",
      });
    }

    const token = generateToken(
      user._id.toString(),
      user.tokenVersion,
      user.role
    );
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    const csrfToken = issueCsrfCookie(res);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      csrfToken,
      user: formatUser(user, true),
    });
  } catch (error) {
    console.error("Login error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Internal server error during login",
    });
  }
};

export const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: formatUser(req.user, true),
  });
};

export const updateProfile = async (req, res) => {
  try {
    const { name, bio } = req.validatedBody;

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { name, bio },
      { returnDocument: "after", runValidators: true }
    );

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: "User account not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: formatUser(updatedUser, true),
    });
  } catch (error) {
    console.error("Update profile error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Internal server error while updating profile",
    });
  }
};

export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.validatedBody;

    const user = await User.findById(req.user._id).select("+password");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account not found",
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    user.password = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save();

    const token = generateToken(
      user._id.toString(),
      user.tokenVersion,
      user.role
    );
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    const csrfToken = issueCsrfCookie(res);

    return res.status(200).json({
      success: true,
      message: "Password updated successfully",
      csrfToken,
    });
  } catch (error) {
    console.error("Change password error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Internal server error while changing password",
    });
  }
};

export const logoutUser = async (req, res) => {
  try {
    const token = extractAuthToken(req);

    if (token && process.env.JWT_SECRET) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded && isValidObjectId(decoded.userId)) {
        const user = await User.findById(decoded.userId);
        if (user && (user.tokenVersion ?? 0) === (decoded.tokenVersion ?? 0)) {
          user.tokenVersion = (user.tokenVersion ?? 0) + 1;
          await user.save();
        }
      }
    }
  } catch {
    // Expired or invalid tokens still complete logout cleanly
  }

  res.clearCookie(AUTH_COOKIE_NAME, getClearAuthCookieOptions());
  res.clearCookie(CSRF_COOKIE_NAME, getClearCsrfCookieOptions());

  return res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
};
