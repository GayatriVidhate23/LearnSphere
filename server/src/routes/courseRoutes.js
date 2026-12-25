import express from "express";
import {
  createCourse,
  deleteCourse,
  getCourseById,
  getCourses,
  updateCourse,
} from "../controllers/courseController.js";
import protect from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";
import { createCourseSchema, updateCourseSchema } from "../utils/zodSchemas.js";

const router = express.Router();

router.use(protect);

router
  .route("/")
  .get(getCourses)
  .post(
    authorizeRoles("instructor", "admin"),
    validateBody(createCourseSchema),
    createCourse
  );

router
  .route("/:id")
  .get(getCourseById)
  .put(
    authorizeRoles("instructor", "admin"),
    validateBody(updateCourseSchema),
    updateCourse
  )
  .delete(authorizeRoles("instructor", "admin"), deleteCourse);

export default router;
