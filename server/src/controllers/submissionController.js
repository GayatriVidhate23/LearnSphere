import Assignment from "../models/Assignment.js";
import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";
import Submission, { SUBMISSION_STATUSES } from "../models/Submission.js";
import { canManageCourse } from "../utils/courseAccess.js";
import {
  buildPaginationMeta,
  buildSearchFilter,
  isValidObjectId,
  parsePaginationAndSort,
} from "../utils/validators.js";

const SUBMISSION_SORT_FIELDS = ["submittedAt", "evaluatedAt", "status", "marks"];

export const getSubmissions = async (req, res) => {
  try {
    const { courseId, assignmentId, status, search } = req.query;
    const query = {};

    if (status !== undefined && status !== "") {
      if (!SUBMISSION_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid submission status filter",
        });
      }
      query.status = status;
    }

    if (courseId !== undefined && courseId !== "") {
      if (!isValidObjectId(courseId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid course filter ID",
        });
      }
      query.course = courseId;
    }

    if (assignmentId !== undefined && assignmentId !== "") {
      if (!isValidObjectId(assignmentId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid assignment filter ID",
        });
      }
      query.assignment = assignmentId;
    }

    if (req.user.role === "student") {
      query.student = req.user._id;
    } else if (req.user.role === "instructor") {
      const ownedCourses = await Course.find({ instructor: req.user._id })
        .select("_id")
        .lean();
      const ownedCourseIds = ownedCourses.map((c) => c._id);

      if (query.course) {
        const ownsTarget = ownedCourseIds.some(
          (id) => id.toString() === query.course
        );
        if (!ownsTarget) {
          return res.status(403).json({
            success: false,
            message: "You do not have permission to view submissions for this course",
          });
        }
      } else {
        query.course = { $in: ownedCourseIds };
      }
    }

    const pagination = parsePaginationAndSort(req.query, {
      allowedSortFields: SUBMISSION_SORT_FIELDS,
      defaultSortField: "submittedAt",
    });
    if (pagination.error) {
      return res.status(400).json({
        success: false,
        message: pagination.error,
      });
    }

    const searchConditions = buildSearchFilter(search, ["content", "feedback"]);
    if (searchConditions) {
      query.$or = searchConditions;
    }

    const [total, submissions] = await Promise.all([
      Submission.countDocuments(query),
      Submission.find(query)
        .select("-__v")
        .populate("assignment", "title maxMarks dueDate")
        .populate("course", "title category level")
        .populate("student", "name email")
        .populate("evaluatedBy", "name email role")
        .sort(pagination.sort)
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      count: submissions.length,
      submissions,
      pagination: buildPaginationMeta(
        total,
        pagination.page,
        pagination.limit
      ),
    });
  } catch (error) {
    console.error("Get submissions error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch submissions",
    });
  }
};

export const getSubmissionById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid submission ID",
      });
    }

    const submission = await Submission.findById(id)
      .select("-__v")
      .populate("assignment", "title description maxMarks dueDate")
      .populate("course", "title instructor")
      .populate("student", "name email")
      .populate("evaluatedBy", "name email role")
      .lean();

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: "Submission not found",
      });
    }

    const isOwnerStudent =
      req.user.role === "student" &&
      submission.student?._id?.toString() === req.user._id.toString();
    const canManage = canManageCourse(submission.course, req.user);

    if (!isOwnerStudent && !canManage) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to view this submission",
      });
    }

    return res.status(200).json({
      success: true,
      submission,
    });
  } catch (error) {
    console.error("Get submission error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch submission",
    });
  }
};

export const submitAssignment = async (req, res) => {
  try {
    const { assignmentId, content, submissionUrl } = req.validatedBody;

    const assignment = await Assignment.findById(assignmentId).lean();
    if (!assignment || !assignment.isPublished) {
      return res.status(404).json({
        success: false,
        message: "Assignment not found",
      });
    }

    const course = await Course.findById(assignment.course)
      .select("_id status title")
      .lean();
    if (!course || course.status !== "Published") {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    const enrollment = await Enrollment.findOne({
      student: req.user._id,
      course: course._id,
      status: { $ne: "Dropped" },
    }).lean();

    if (!enrollment) {
      return res.status(403).json({
        success: false,
        message: "You must enroll in this course before submitting assignments",
      });
    }

    const existing = await Submission.findOne({
      assignment: assignment._id,
      student: req.user._id,
    });

    if (existing) {
      if (existing.status === "Graded") {
        return res.status(400).json({
          success: false,
          message: "Graded submissions cannot be modified",
        });
      }

      existing.content = content;
      existing.submissionUrl = submissionUrl || "";
      existing.status = "Submitted";
      existing.submittedAt = new Date();
      await existing.save();

      await existing.populate([
        { path: "assignment", select: "title maxMarks dueDate" },
        { path: "course", select: "title category level" },
      ]);

      return res.status(200).json({
        success: true,
        message: "Assignment resubmitted successfully",
        submission: existing,
      });
    }

    const submission = await Submission.create({
      assignment: assignment._id,
      course: course._id,
      student: req.user._id,
      content,
      submissionUrl: submissionUrl || "",
      status: "Submitted",
      submittedAt: new Date(),
    });

    await submission.populate([
      { path: "assignment", select: "title maxMarks dueDate" },
      { path: "course", select: "title category level" },
    ]);

    return res.status(201).json({
      success: true,
      message: "Assignment submitted successfully",
      submission,
    });
  } catch (error) {
    console.error("Submit assignment error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to submit assignment",
    });
  }
};

export const evaluateSubmission = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid submission ID",
      });
    }

    const submission = await Submission.findById(id);
    if (!submission) {
      return res.status(404).json({
        success: false,
        message: "Submission not found",
      });
    }

    const [course, assignment] = await Promise.all([
      Course.findById(submission.course).select("_id instructor").lean(),
      Assignment.findById(submission.assignment).select("_id maxMarks").lean(),
    ]);

    if (!canManageCourse(course, req.user)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to evaluate this submission",
      });
    }

    const { marks, feedback, status } = req.validatedBody;
    const maxMarks = assignment?.maxMarks ?? 100;

    if (marks > maxMarks) {
      return res.status(400).json({
        success: false,
        message: `Marks cannot exceed the assignment maximum of ${maxMarks}`,
      });
    }

    submission.marks = marks;
    submission.feedback = feedback;
    submission.status = status;
    submission.evaluatedBy = req.user._id;
    submission.evaluatedAt = new Date();
    await submission.save();

    await submission.populate([
      { path: "assignment", select: "title maxMarks dueDate" },
      { path: "course", select: "title category level" },
      { path: "student", select: "name email" },
      { path: "evaluatedBy", select: "name email role" },
    ]);

    return res.status(200).json({
      success: true,
      message: "Submission evaluated successfully",
      submission,
    });
  } catch (error) {
    console.error("Evaluate submission error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to evaluate submission",
    });
  }
};
