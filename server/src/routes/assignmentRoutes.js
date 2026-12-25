import express from "express";
import {
  createAssignment,
  deleteAssignment,
  getAssignmentById,
  getAssignments,
  updateAssignment,
} from "../controllers/assignmentController.js";
import protect from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";
import {
  createAssignmentSchema,
  updateAssignmentSchema,
} from "../utils/zodSchemas.js";

const router = express.Router();

router.use(protect);

router
  .route("/")
  .get(getAssignments)
  .post(
    authorizeRoles("instructor", "admin"),
    validateBody(createAssignmentSchema),
    createAssignment
  );

router
  .route("/:id")
  .get(getAssignmentById)
  .put(
    authorizeRoles("instructor", "admin"),
    validateBody(updateAssignmentSchema),
    updateAssignment
  )
  .delete(authorizeRoles("instructor", "admin"), deleteAssignment);

export default router;
