import express from "express";
import {
  createLesson,
  deleteLesson,
  getCourseLessons,
  getLessonById,
  reorderLessons,
  updateLesson,
  updateLessonProgress,
} from "../controllers/lessonController.js";
import protect from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";
import {
  createLessonSchema,
  lessonProgressSchema,
  reorderLessonsSchema,
  updateLessonSchema,
} from "../utils/zodSchemas.js";

const router = express.Router();

router.use(protect);

router.get("/course/:courseId", getCourseLessons);
router.put(
  "/course/:courseId/reorder",
  authorizeRoles("instructor", "admin"),
  validateBody(reorderLessonsSchema),
  reorderLessons
);

router.post(
  "/",
  authorizeRoles("instructor", "admin"),
  validateBody(createLessonSchema),
  createLesson
);

router
  .route("/:id")
  .get(getLessonById)
  .put(
    authorizeRoles("instructor", "admin"),
    validateBody(updateLessonSchema),
    updateLesson
  )
  .delete(authorizeRoles("instructor", "admin"), deleteLesson);

router.post(
  "/:id/progress",
  authorizeRoles("student"),
  validateBody(lessonProgressSchema),
  updateLessonProgress
);

export default router;
