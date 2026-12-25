import Assignment from "../models/Assignment.js";
import Course, {
  COURSE_CATEGORIES,
  COURSE_LEVELS,
  COURSE_STATUSES,
} from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";
import Lesson from "../models/Lesson.js";
import LessonProgress from "../models/LessonProgress.js";
import Submission from "../models/Submission.js";
import User from "../models/User.js";
import {
  attachCourseMetrics,
  canManageCourse,
  deleteCourseCascade,
  requireManagedCourse,
} from "../utils/courseAccess.js";
import {
  buildPaginationMeta,
  buildSearchFilter,
  isValidObjectId,
  parsePaginationAndSort,
  runWithOptionalTransaction,
} from "../utils/validators.js";

const COURSE_SORT_FIELDS = [
  "createdAt",
  "updatedAt",
  "title",
  "level",
  "status",
  "estimatedHours",
];

export const getCourses = async (req, res) => {
  try {
    const { category, level, status, search, scope, enrolledOnly, instructor } =
      req.query;
    const query = {};

    if (category !== undefined && category !== "") {
      if (!COURSE_CATEGORIES.includes(category)) {
        return res.status(400).json({
          success: false,
          message: "Invalid course category filter",
        });
      }
      query.category = category;
    }

    if (level !== undefined && level !== "") {
      if (!COURSE_LEVELS.includes(level)) {
        return res.status(400).json({
          success: false,
          message: "Invalid course level filter",
        });
      }
      query.level = level;
    }

    if (req.user.role === "student") {
      if (status !== undefined && status !== "" && status !== "Published") {
        return res.status(403).json({
          success: false,
          message: "Students can only browse published courses",
        });
      }
      query.status = "Published";

      if (enrolledOnly === "true") {
        const myEnrollments = await Enrollment.find({
          student: req.user._id,
          status: { $ne: "Dropped" },
        })
          .select("course")
          .lean();
        query._id = { $in: myEnrollments.map((item) => item.course) };
      }
    } else if (req.user.role === "instructor") {
      if (scope === "catalog") {
        if (status !== undefined && status !== "" && status !== "Published") {
          return res.status(403).json({
            success: false,
            message: "Catalog view only displays published courses",
          });
        }
        query.status = "Published";
      } else {
        query.instructor = req.user._id;
        if (status !== undefined && status !== "") {
          if (!COURSE_STATUSES.includes(status)) {
            return res.status(400).json({
              success: false,
              message: "Invalid course status filter",
            });
          }
          query.status = status;
        }
      }
    } else {
      // Admin can inspect all courses and optionally filter by status or instructor
      if (status !== undefined && status !== "") {
        if (!COURSE_STATUSES.includes(status)) {
          return res.status(400).json({
            success: false,
            message: "Invalid course status filter",
          });
        }
        query.status = status;
      }
      if (instructor !== undefined && instructor !== "") {
        if (!isValidObjectId(instructor)) {
          return res.status(400).json({
            success: false,
            message: "Invalid instructor filter ID",
          });
        }
        query.instructor = instructor;
      }
    }

    const pagination = parsePaginationAndSort(req.query, {
      allowedSortFields: COURSE_SORT_FIELDS,
    });
    if (pagination.error) {
      return res.status(400).json({
        success: false,
        message: pagination.error,
      });
    }

    const searchConditions = buildSearchFilter(search, ["title", "description"]);
    if (searchConditions) {
      query.$or = searchConditions;
    }

    const [total, courses] = await Promise.all([
      Course.countDocuments(query),
      Course.find(query)
        .select("-__v")
        .populate("instructor", "name email role")
        .sort(pagination.sort)
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
    ]);

    const coursesWithMetrics = await attachCourseMetrics(courses, req.user);

    return res.status(200).json({
      success: true,
      count: coursesWithMetrics.length,
      courses: coursesWithMetrics,
      pagination: buildPaginationMeta(
        total,
        pagination.page,
        pagination.limit
      ),
    });
  } catch (error) {
    console.error("Get courses error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch courses",
    });
  }
};

export const getCourseById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid course ID",
      });
    }

    const course = await Course.findById(id)
      .select("-__v")
      .populate("instructor", "name email bio role")
      .lean();

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    const canManage = canManageCourse(course, req.user);
    if (course.status !== "Published" && !canManage) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    const enrollment =
      req.user.role === "student"
        ? await Enrollment.findOne({
            student: req.user._id,
            course: course._id,
            status: { $ne: "Dropped" },
          }).lean()
        : null;

    const lessonFilter = canManage
      ? { course: course._id }
      : { course: course._id, isPublished: true };
    const assignmentFilter = canManage
      ? { course: course._id }
      : { course: course._id, isPublished: true };

    const [lessonsRaw, assignmentsRaw, enrollmentsCount] = await Promise.all([
      Lesson.find(lessonFilter)
        .select(
          canManage || enrollment
            ? "-__v"
            : "title contentType durationMinutes order isPublished createdAt"
        )
        .sort({ order: 1, createdAt: 1 })
        .lean(),
      Assignment.find(assignmentFilter)
        .select("-__v")
        .sort({ dueDate: 1, createdAt: -1 })
        .lean(),
      Enrollment.countDocuments({
        course: course._id,
        status: { $ne: "Dropped" },
      }),
    ]);

    let lessons = lessonsRaw;
    let assignments = assignmentsRaw;

    if (req.user.role === "student" && enrollment) {
      const [progressDocs, mySubmissions] = await Promise.all([
        LessonProgress.find({
          student: req.user._id,
          course: course._id,
          completed: true,
        })
          .select("lesson completedAt")
          .lean(),
        Submission.find({
          student: req.user._id,
          course: course._id,
        })
          .select("assignment status marks feedback submittedAt evaluatedAt")
          .lean(),
      ]);

      const completedSet = new Map(
        progressDocs.map((p) => [p.lesson.toString(), p.completedAt])
      );
      const submissionMap = new Map(
        mySubmissions.map((s) => [s.assignment.toString(), s])
      );

      lessons = lessonsRaw.map((lesson) => ({
        ...lesson,
        completed: completedSet.has(lesson._id.toString()),
        completedAt: completedSet.get(lesson._id.toString()) || null,
      }));

      assignments = assignmentsRaw.map((assignment) => ({
        ...assignment,
        mySubmission: submissionMap.get(assignment._id.toString()) || null,
      }));
    } else if (canManage && assignmentsRaw.length > 0) {
      const submissionAgg = await Submission.aggregate([
        { $match: { course: course._id } },
        {
          $group: {
            _id: "$assignment",
            total: { $sum: 1 },
            graded: {
              $sum: { $cond: [{ $eq: ["$status", "Graded"] }, 1, 0] },
            },
          },
        },
      ]);
      const subMap = new Map(
        submissionAgg.map((item) => [
          item._id.toString(),
          { total: item.total, graded: item.graded },
        ])
      );
      assignments = assignmentsRaw.map((assignment) => ({
        ...assignment,
        submissionStats: subMap.get(assignment._id.toString()) || {
          total: 0,
          graded: 0,
        },
      }));
    }

    return res.status(200).json({
      success: true,
      course: {
        ...course,
        lessonsCount: lessons.length,
        assignmentsCount: assignments.length,
        enrollmentsCount,
        isEnrolled: Boolean(enrollment),
        myEnrollment: enrollment,
        canManage,
      },
      lessons,
      assignments,
    });
  } catch (error) {
    console.error("Get course details error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch course details",
    });
  }
};

export const createCourse = async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      level,
      status,
      thumbnail,
      estimatedHours,
      instructorId,
    } = req.validatedBody;

    let assignedInstructor = req.user._id;
    if (req.user.role === "admin" && instructorId) {
      const targetUser = await User.findById(instructorId).select("_id role");
      if (
        !targetUser ||
        !["instructor", "admin"].includes(targetUser.role)
      ) {
        return res.status(400).json({
          success: false,
          message: "Assigned instructor must be an active instructor or admin",
        });
      }
      assignedInstructor = targetUser._id;
    }

    const course = await Course.create({
      title,
      description,
      category,
      level,
      status,
      thumbnail,
      estimatedHours,
      instructor: assignedInstructor,
    });

    await course.populate("instructor", "name email role");

    return res.status(201).json({
      success: true,
      message: "Course created successfully",
      course: {
        ...course.toObject(),
        lessonsCount: 0,
        assignmentsCount: 0,
        enrollmentsCount: 0,
      },
    });
  } catch (error) {
    console.error("Create course error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to create course",
    });
  }
};

export const updateCourse = async (req, res) => {
  try {
    const access = await requireManagedCourse(req.params.id, req.user);
    if (access.errorStatus) {
      return res.status(access.errorStatus).json({
        success: false,
        message: access.errorMessage,
      });
    }

    const { course } = access;
    const updates = req.validatedBody;

    for (const [key, value] of Object.entries(updates)) {
      course[key] = value;
    }

    await course.save();
    await course.populate("instructor", "name email role");

    const [enriched] = await attachCourseMetrics([course], req.user);

    return res.status(200).json({
      success: true,
      message: "Course updated successfully",
      course: enriched,
    });
  } catch (error) {
    console.error("Update course error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update course",
    });
  }
};

export const deleteCourse = async (req, res) => {
  try {
    const access = await requireManagedCourse(req.params.id, req.user);
    if (access.errorStatus) {
      return res.status(access.errorStatus).json({
        success: false,
        message: access.errorMessage,
      });
    }

    await runWithOptionalTransaction(async (session) => {
      await deleteCourseCascade(access.course._id, session);
    });

    return res.status(200).json({
      success: true,
      message: "Course deleted successfully",
    });
  } catch (error) {
    console.error("Delete course error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete course",
    });
  }
};
