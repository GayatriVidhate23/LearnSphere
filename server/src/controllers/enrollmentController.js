import Course from "../models/Course.js";
import Enrollment, { ENROLLMENT_STATUSES } from "../models/Enrollment.js";
import Lesson from "../models/Lesson.js";
import LessonProgress from "../models/LessonProgress.js";
import Submission from "../models/Submission.js";
import { requireManagedCourse } from "../utils/courseAccess.js";
import { recalculateStudentCourseProgress } from "../utils/progress.js";
import {
  buildPaginationMeta,
  buildSearchFilter,
  isValidObjectId,
  parsePaginationAndSort,
  runWithOptionalTransaction,
} from "../utils/validators.js";

export const getMyEnrollments = async (req, res) => {
  try {
    const { status, search } = req.query;
    const query = { student: req.user._id };

    if (status !== undefined && status !== "") {
      if (!ENROLLMENT_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid enrollment status filter",
        });
      }
      query.status = status;
    } else {
      query.status = { $ne: "Dropped" };
    }

    const pagination = parsePaginationAndSort(req.query, {
      allowedSortFields: ["updatedAt", "enrolledAt", "progressPercent", "createdAt"],
      defaultSortField: "updatedAt",
    });
    if (pagination.error) {
      return res.status(400).json({
        success: false,
        message: pagination.error,
      });
    }

    const searchConditions = buildSearchFilter(search, ["title", "description"]);
    if (searchConditions) {
      const matchedCourses = await Course.find({ $or: searchConditions })
        .select("_id")
        .lean();
      query.course = { $in: matchedCourses.map((c) => c._id) };
    }

    const [total, enrollments] = await Promise.all([
      Enrollment.countDocuments(query),
      Enrollment.find(query)
        .select("-__v")
        .populate({
          path: "course",
          select: "title description category level status estimatedHours instructor",
          populate: { path: "instructor", select: "name email" },
        })
        .sort(pagination.sort)
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      count: enrollments.length,
      enrollments,
      pagination: buildPaginationMeta(
        total,
        pagination.page,
        pagination.limit
      ),
    });
  } catch (error) {
    console.error("Get my enrollments error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to load enrollments",
    });
  }
};

export const enrollInCourse = async (req, res) => {
  try {
    const { courseId } = req.validatedBody;
    const course = await Course.findById(courseId).select("_id title status").lean();

    if (!course || course.status !== "Published") {
      return res.status(404).json({
        success: false,
        message: "Published course not found",
      });
    }

    const existing = await Enrollment.findOne({
      student: req.user._id,
      course: course._id,
    });

    if (existing && existing.status !== "Dropped") {
      return res.status(409).json({
        success: false,
        message: "You are already enrolled in this course",
      });
    }

    const totalLessonsCount = await Lesson.countDocuments({
      course: course._id,
      isPublished: true,
    });

    let enrollment;
    if (existing) {
      existing.status = "Active";
      existing.enrolledAt = new Date();
      existing.lastAccessedAt = new Date();
      existing.totalLessonsCount = totalLessonsCount;
      await existing.save();
      enrollment = await recalculateStudentCourseProgress(
        req.user._id,
        course._id
      );
    } else {
      enrollment = await Enrollment.create({
        student: req.user._id,
        course: course._id,
        status: "Active",
        totalLessonsCount,
        completedLessonsCount: 0,
        progressPercent: 0,
      });
    }

    return res.status(201).json({
      success: true,
      message: `Enrolled in "${course.title}" successfully`,
      enrollment,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "You are already enrolled in this course",
      });
    }
    console.error("Enroll in course error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to enroll in course",
    });
  }
};

export const unenrollFromCourse = async (req, res) => {
  try {
    const { courseId } = req.params;
    if (!isValidObjectId(courseId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid course ID",
      });
    }

    let deleted = null;
    await runWithOptionalTransaction(async (session) => {
      const opts = session ? { session } : {};
      deleted = await Enrollment.findOneAndDelete(
        { student: req.user._id, course: courseId },
        opts
      );

      if (deleted) {
        await LessonProgress.deleteMany(
          { student: req.user._id, course: courseId },
          opts
        );
      }
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Enrollment not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Unenrolled from course successfully",
    });
  } catch (error) {
    console.error("Unenroll error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to unenroll from course",
    });
  }
};

export const getCourseStudents = async (req, res) => {
  try {
    const { courseId } = req.params;
    const access = await requireManagedCourse(courseId, req.user);
    if (access.errorStatus) {
      return res.status(access.errorStatus).json({
        success: false,
        message: access.errorMessage,
      });
    }

    const pagination = parsePaginationAndSort(req.query, {
      allowedSortFields: ["enrolledAt", "progressPercent", "updatedAt"],
      defaultSortField: "enrolledAt",
    });
    if (pagination.error) {
      return res.status(400).json({
        success: false,
        message: pagination.error,
      });
    }

    const query = {
      course: access.course._id,
      status: { $ne: "Dropped" },
    };

    const [total, enrollments] = await Promise.all([
      Enrollment.countDocuments(query),
      Enrollment.find(query)
        .select("-__v")
        .populate("student", "name email isActive")
        .sort(pagination.sort)
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
    ]);

    const studentIds = enrollments
      .map((item) => item.student?._id)
      .filter(Boolean);

    const submissionAgg =
      studentIds.length > 0
        ? await Submission.aggregate([
            {
              $match: {
                course: access.course._id,
                student: { $in: studentIds },
              },
            },
            {
              $group: {
                _id: "$student",
                totalSubmissions: { $sum: 1 },
                gradedSubmissions: {
                  $sum: { $cond: [{ $eq: ["$status", "Graded"] }, 1, 0] },
                },
              },
            },
          ])
        : [];

    const submissionMap = new Map(
      submissionAgg.map((item) => [
        item._id.toString(),
        {
          totalSubmissions: item.totalSubmissions,
          gradedSubmissions: item.gradedSubmissions,
        },
      ])
    );

    const students = enrollments.map((enrollment) => ({
      ...enrollment,
      submissionStats: enrollment.student?._id
        ? submissionMap.get(enrollment.student._id.toString()) || {
            totalSubmissions: 0,
            gradedSubmissions: 0,
          }
        : { totalSubmissions: 0, gradedSubmissions: 0 },
    }));

    return res.status(200).json({
      success: true,
      count: students.length,
      course: {
        _id: access.course._id,
        title: access.course.title,
      },
      students,
      pagination: buildPaginationMeta(
        total,
        pagination.page,
        pagination.limit
      ),
    });
  } catch (error) {
    console.error("Get course students error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch enrolled students",
    });
  }
};
