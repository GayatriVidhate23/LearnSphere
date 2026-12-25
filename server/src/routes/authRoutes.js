import express from "express";
import { rateLimit } from "express-rate-limit";
import {
  changePassword,
  getCsrfToken,
  getMe,
  loginUser,
  logoutUser,
  registerUser,
  updateProfile,
} from "../controllers/authController.js";
import protect from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from "../utils/zodSchemas.js";

export const createAuthRouter = ({
  authRateLimitMax = 25,
  passwordRateLimitMax = 10,
} = {}) => {
  const router = express.Router();

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: authRateLimitMax,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      success: false,
      message: "Too many authentication attempts. Please try again later.",
    },
  });

  const passwordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: passwordRateLimitMax,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      success: false,
      message: "Too many password change attempts. Please try again later.",
    },
  });

  router.get("/csrf-token", getCsrfToken);
  router.post(
    "/register",
    authLimiter,
    validateBody(registerSchema),
    registerUser
  );
  router.post("/login", authLimiter, validateBody(loginSchema), loginUser);
  router.post("/logout", logoutUser);
  router.get("/me", protect, getMe);
  router.put(
    "/profile",
    protect,
    validateBody(updateProfileSchema),
    updateProfile
  );
  router.put(
    "/password",
    protect,
    passwordLimiter,
    validateBody(changePasswordSchema),
    changePassword
  );

  return router;
};

export default createAuthRouter();
