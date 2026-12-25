import express from "express";
import {
  enrollInCourse,
  getCourseStudents,
  getMyEnrollments,
  unenrollFromCourse,
} from "../controllers/enrollmentController.js";
import protect from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";
import { enrollmentSchema } from "../utils/zodSchemas.js";

const router = express.Router();

router.use(protect);

router.get("/my", authorizeRoles("student"), getMyEnrollments);
router.post(
  "/",
  authorizeRoles("student"),
  validateBody(enrollmentSchema),
  enrollInCourse
);
router.delete(
  "/:courseId",
  authorizeRoles("student"),
  unenrollFromCourse
);

router.get(
  "/course/:courseId/students",
  authorizeRoles("instructor", "admin"),
  getCourseStudents
);

export default router;
