import express from "express";
import {
  evaluateSubmission,
  getSubmissionById,
  getSubmissions,
  submitAssignment,
} from "../controllers/submissionController.js";
import protect from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";
import {
  createSubmissionSchema,
  evaluateSubmissionSchema,
} from "../utils/zodSchemas.js";

const router = express.Router();

router.use(protect);

router
  .route("/")
  .get(getSubmissions)
  .post(
    authorizeRoles("student"),
    validateBody(createSubmissionSchema),
    submitAssignment
  );

router.get("/:id", getSubmissionById);
router.patch(
  "/:id/evaluate",
  authorizeRoles("instructor", "admin"),
  validateBody(evaluateSubmissionSchema),
  evaluateSubmission
);

export default router;
