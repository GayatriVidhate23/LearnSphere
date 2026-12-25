import Assignment from "../models/Assignment.js";
import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";
import Submission from "../models/Submission.js";
import { canManageCourse, requireManagedCourse } from "../utils/courseAccess.js";
import {
  buildPaginationMeta,
  buildSearchFilter,
  isValidObjectId,
  parsePaginationAndSort,
  runWithOptionalTransaction,
} from "../utils/validators.js";

const ASSIGNMENT_SORT_FIELDS = ["createdAt", "dueDate", "title", "maxMarks"];

export const getAssignments = async (req, res) => {
  try {
    const { courseId, search } = req.query;
    const query = {};

    if (courseId !== undefined && courseId !== "") {
      if (!isValidObjectId(courseId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid course filter ID",
        });
      }
      query.course = courseId;
    }

    if (req.user.role === "student") {
      const enrollments = await Enrollment.find({
        student: req.user._id,
        status: { $ne: "Dropped" },
      })
        .select("course")
        .lean();
      const enrolledCourseIds = enrollments.map((item) => item.course);

      if (query.course) {
        const isEnrolled = enrolledCourseIds.some(
          (id) => id.toString() === query.course
        );
        if (!isEnrolled) {
          return res.status(403).json({
            success: false,
            message: "Enroll in this course to view its assignments",
          });
        }
      } else {
        query.course = { $in: enrolledCourseIds };
      }

      query.isPublished = true;
    } else if (req.user.role === "instructor") {
      query.instructor = req.user._id;
    }

    const pagination = parsePaginationAndSort(req.query, {
      allowedSortFields: ASSIGNMENT_SORT_FIELDS,
      defaultSortField: "dueDate",
      defaultSortOrder: "asc",
    });
    if (pagination.error) {
      return res.status(400).json({
        success: false,
        message: pagination.error,
      });
    }

    const searchConditions = buildSearchFilter(search, [
      "title",
      "description",
    ]);
    if (searchConditions) {
      query.$or = searchConditions;
    }

    const [total, assignmentsRaw] = await Promise.all([
      Assignment.countDocuments(query),
      Assignment.find(query)
        .select("-__v")
        .populate("course", "title category level status")
        .sort(pagination.sort)
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
    ]);

    let assignments = assignmentsRaw;
    const assignmentIds = assignmentsRaw.map((item) => item._id);

    if (req.user.role === "student" && assignmentIds.length > 0) {
      const mySubmissions = await Submission.find({
        student: req.user._id,
        assignment: { $in: assignmentIds },
      })
        .select("assignment status marks feedback submissionUrl content submittedAt evaluatedAt")
        .lean();

      const subMap = new Map(
        mySubmissions.map((item) => [item.assignment.toString(), item])
      );
      assignments = assignmentsRaw.map((assignment) => ({
        ...assignment,
        mySubmission: subMap.get(assignment._id.toString()) || null,
      }));
    } else if (assignmentIds.length > 0) {
      const subAgg = await Submission.aggregate([
        { $match: { assignment: { $in: assignmentIds } } },
        {
          $group: {
            _id: "$assignment",
            total: { $sum: 1 },
            graded: {
              $sum: { $cond: [{ $eq: ["$status", "Graded"] }, 1, 0] },
            },
            pending: {
              $sum: { $cond: [{ $eq: ["$status", "Submitted"] }, 1, 0] },
            },
          },
        },
      ]);

      const statsMap = new Map(
        subAgg.map((item) => [
          item._id.toString(),
          { total: item.total, graded: item.graded, pending: item.pending },
        ])
      );

      assignments = assignmentsRaw.map((assignment) => ({
        ...assignment,
        submissionStats: statsMap.get(assignment._id.toString()) || {
          total: 0,
          graded: 0,
          pending: 0,
        },
      }));
    }

    return res.status(200).json({
      success: true,
      count: assignments.length,
      assignments,
      pagination: buildPaginationMeta(
        total,
        pagination.page,
        pagination.limit
      ),
    });
  } catch (error) {
    console.error("Get assignments error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch assignments",
    });
  }
};

export const getAssignmentById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignment ID",
      });
    }

    const assignment = await Assignment.findById(id)
      .select("-__v")
      .populate("course", "title status instructor")
      .lean();

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Assignment not found",
      });
    }

    const canManage = canManageCourse(assignment.course, req.user);
    if (!canManage) {
      if (
        assignment.course?.status !== "Published" ||
        !assignment.isPublished
      ) {
        return res.status(404).json({
          success: false,
          message: "Assignment not found",
        });
      }

      const enrollment = await Enrollment.findOne({
        student: req.user._id,
        course: assignment.course._id,
        status: { $ne: "Dropped" },
      }).lean();

      if (!enrollment) {
        return res.status(403).json({
          success: false,
          message: "Enroll in this course to access this assignment",
        });
      }

      const mySubmission = await Submission.findOne({
        student: req.user._id,
        assignment: assignment._id,
      }).lean();

      return res.status(200).json({
        success: true,
        assignment: { ...assignment, mySubmission },
      });
    }

    const submissionsCount = await Submission.countDocuments({
      assignment: assignment._id,
    });

    return res.status(200).json({
      success: true,
      assignment: {
        ...assignment,
        submissionsCount,
      },
    });
  } catch (error) {
    console.error("Get assignment error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch assignment",
    });
  }
};

export const createAssignment = async (req, res) => {
  try {
    const data = req.validatedBody;
    const access = await requireManagedCourse(data.course, req.user);
    if (access.errorStatus) {
      return res.status(access.errorStatus).json({
        success: false,
        message: access.errorMessage,
      });
    }

    const assignment = await Assignment.create({
      course: access.course._id,
      instructor: access.course.instructor,
      title: data.title,
      description: data.description,
      instructions: data.instructions,
      dueDate: data.dueDate ?? null,
      maxMarks: data.maxMarks,
      isPublished: data.isPublished,
    });

    await assignment.populate("course", "title category level status");

    return res.status(201).json({
      success: true,
      message: "Assignment created successfully",
      assignment,
    });
  } catch (error) {
    console.error("Create assignment error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to create assignment",
    });
  }
};

export const updateAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignment ID",
      });
    }

    const assignment = await Assignment.findById(id);
    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Assignment not found",
      });
    }

    const access = await requireManagedCourse(
      assignment.course.toString(),
      req.user
    );
    if (access.errorStatus) {
      return res.status(access.errorStatus).json({
        success: false,
        message: access.errorMessage,
      });
    }

    for (const [key, value] of Object.entries(req.validatedBody)) {
      assignment[key] = value;
    }

    await assignment.save();
    await assignment.populate("course", "title category level status");

    return res.status(200).json({
      success: true,
      message: "Assignment updated successfully",
      assignment,
    });
  } catch (error) {
    console.error("Update assignment error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update assignment",
    });
  }
};

export const deleteAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignment ID",
      });
    }

    const assignment = await Assignment.findById(id);
    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Assignment not found",
      });
    }

    const access = await requireManagedCourse(
      assignment.course.toString(),
      req.user
    );
    if (access.errorStatus) {
      return res.status(access.errorStatus).json({
        success: false,
        message: access.errorMessage,
      });
    }

    await runWithOptionalTransaction(async (session) => {
      const opts = session ? { session } : {};
      await Submission.deleteMany({ assignment: assignment._id }, opts);
      await Assignment.deleteOne({ _id: assignment._id }, opts);
    });

    return res.status(200).json({
      success: true,
      message: "Assignment deleted successfully",
    });
  } catch (error) {
    console.error("Delete assignment error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete assignment",
    });
  }
};
