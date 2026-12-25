import express from "express";
import {
  createUser,
  deleteUser,
  getPlatformStats,
  getUsers,
  updateUser,
} from "../controllers/adminController.js";
import protect from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";
import {
  adminCreateUserSchema,
  adminUpdateUserSchema,
} from "../utils/zodSchemas.js";

const router = express.Router();

router.use(protect, authorizeRoles("admin"));

router.get("/stats", getPlatformStats);
router
  .route("/users")
  .get(getUsers)
  .post(validateBody(adminCreateUserSchema), createUser);

router
  .route("/users/:id")
  .patch(validateBody(adminUpdateUserSchema), updateUser)
  .delete(deleteUser);

export default router;
