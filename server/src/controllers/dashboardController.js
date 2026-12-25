import Assignment from "../models/Assignment.js";
import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";
import Lesson from "../models/Lesson.js";
import LessonProgress from "../models/LessonProgress.js";
import Submission from "../models/Submission.js";
import User from "../models/User.js";
import { attachCourseMetrics } from "../utils/courseAccess.js";
import { formatUser } from "../utils/validators.js";

const getStudentDashboard = async (user) => {
  const [enrollments, completedLessonsCount, allStudentSubmissions] =
    await Promise.all([
      Enrollment.find({ student: user._id, status: { $ne: "Dropped" } })
        .select("-__v")
        .populate({
          path: "course",
          select: "title category level status estimatedHours instructor",
          populate: { path: "instructor", select: "name" },
        })
        .sort({ lastAccessedAt: -1, updatedAt: -1 })
        .lean(),
      LessonProgress.countDocuments({ student: user._id, completed: true }),
      Submission.find({ student: user._id })
        .select("assignment course status marks feedback submittedAt evaluatedAt")
        .populate("assignment", "title maxMarks dueDate")
        .populate("course", "title")
        .sort({ evaluatedAt: -1, submittedAt: -1 })
        .lean(),
    ]);

  const activeCourses = enrollments.filter((e) => e.course?.status === "Published");
  const enrolledCourseIds = activeCourses.map((e) => e.course._id);

  const publishedAssignments =
    enrolledCourseIds.length > 0
      ? await Assignment.find({
          course: { $in: enrolledCourseIds },
          isPublished: true,
        })
          .select("title course dueDate maxMarks")
          .populate("course", "title")
          .sort({ dueDate: 1, createdAt: -1 })
          .lean()
      : [];

  const submissionByAssignment = new Map(
    allStudentSubmissions
      .filter((s) => s.assignment?._id)
      .map((s) => [s.assignment._id.toString(), s])
  );

  const enrichedAssignments = publishedAssignments.map((assignment) => ({
    ...assignment,
    mySubmission: submissionByAssignment.get(assignment._id.toString()) || null,
  }));

  const pendingAssignmentsList = enrichedAssignments.filter(
    (a) => !a.mySubmission
  );

  const gradedSubmissionsList = allStudentSubmissions.filter(
    (s) => s.status === "Graded" && typeof s.marks === "number" && s.assignment?.maxMarks
  );

  const averageScorePercent =
    gradedSubmissionsList.length > 0
      ? Math.round(
          gradedSubmissionsList.reduce(
            (sum, s) => sum + (s.marks / s.assignment.maxMarks) * 100,
            0
          ) / gradedSubmissionsList.length
        )
      : 0;

  const enrolledCourses = activeCourses.length;
  const completedCourses = activeCourses.filter(
    (e) => e.status === "Completed"
  ).length;
  const inProgressCourses = enrolledCourses - completedCourses;
  const averageProgress =
    enrolledCourses > 0
      ? Math.round(
          activeCourses.reduce((sum, e) => sum + (e.progressPercent || 0), 0) /
            enrolledCourses
        )
      : 0;

  const totalLessonsAcrossEnrollments = activeCourses.reduce(
    (sum, e) => sum + (e.totalLessonsCount || 0),
    0
  );

  return {
    role: "student",
    stats: {
      enrolledCourses,
      completedCourses,
      inProgressCourses,
      averageProgress,
      lessonsCompleted: completedLessonsCount,
      totalLessonsAcrossEnrollments,
      totalAssignments: enrichedAssignments.length,
      pendingAssignments: pendingAssignmentsList.length,
      submittedAssignments: allStudentSubmissions.length,
      gradedSubmissions: gradedSubmissionsList.length,
      averageScorePercent,
    },
    recentEnrollments: activeCourses.slice(0, 5),
    upcomingAssignments: enrichedAssignments.slice(0, 5),
    recentGrades: gradedSubmissionsList.slice(0, 5),
  };
};

const getInstructorDashboard = async (user) => {
  const [courseStatusAgg, totalLessons, totalAssignments, instructorCourses] =
    await Promise.all([
      Course.aggregate([
        { $match: { instructor: user._id } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Lesson.countDocuments({ instructor: user._id }),
      Assignment.countDocuments({ instructor: user._id }),
      Course.find({ instructor: user._id })
        .select("title category level status estimatedHours createdAt")
        .sort({ createdAt: -1, _id: -1 })
        .lean(),
    ]);

  const statusMap = new Map(courseStatusAgg.map((item) => [item._id, item.count]));
  const publishedCourses = statusMap.get("Published") || 0;
  const draftCourses = statusMap.get("Draft") || 0;
  const archivedCourses = statusMap.get("Archived") || 0;
  const totalCourses = publishedCourses + draftCourses + archivedCourses;

  const courseIds = instructorCourses.map((c) => c._id);

  const [
    enrollmentStatsAgg,
    uniqueStudentsAgg,
    submissionStatusAgg,
    pendingEvaluations,
    recentCoursesWithMetrics,
  ] = await Promise.all([
    courseIds.length > 0
      ? Enrollment.aggregate([
          { $match: { course: { $in: courseIds }, status: { $ne: "Dropped" } } },
          {
            $group: {
              _id: null,
              totalEnrollments: { $sum: 1 },
              completedEnrollments: {
                $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] },
              },
              avgProgress: { $avg: "$progressPercent" },
            },
          },
        ])
      : [],
    courseIds.length > 0
      ? Enrollment.aggregate([
          { $match: { course: { $in: courseIds }, status: { $ne: "Dropped" } } },
          { $group: { _id: "$student" } },
          { $count: "uniqueStudents" },
        ])
      : [],
    courseIds.length > 0
      ? Submission.aggregate([
          { $match: { course: { $in: courseIds } } },
          { $group: { _id: "$status", count: { $sum: 1 } } },
        ])
      : [],
    courseIds.length > 0
      ? Submission.find({ course: { $in: courseIds }, status: "Submitted" })
          .select("assignment course student submittedAt status")
          .populate("assignment", "title maxMarks dueDate")
          .populate("course", "title")
          .populate("student", "name email")
          .sort({ submittedAt: -1 })
          .limit(5)
          .lean()
      : [],
    attachCourseMetrics(instructorCourses.slice(0, 5), user),
  ]);

  const enrollSummary = enrollmentStatsAgg[0] || {
    totalEnrollments: 0,
    completedEnrollments: 0,
    avgProgress: 0,
  };
  const uniqueStudentsCount = uniqueStudentsAgg[0]?.uniqueStudents || 0;
  const subMap = new Map(submissionStatusAgg.map((s) => [s._id, s.count]));
  const pendingSubmissions = subMap.get("Submitted") || 0;
  const gradedSubmissions = subMap.get("Graded") || 0;
  const returnedSubmissions = subMap.get("Returned") || 0;

  return {
    role: "instructor",
    stats: {
      totalCourses,
      publishedCourses,
      draftCourses,
      archivedCourses,
      totalLessons,
      totalEnrollments: enrollSummary.totalEnrollments,
      completedEnrollments: enrollSummary.completedEnrollments,
      uniqueStudentsCount,
      averageStudentProgress: Math.round(enrollSummary.avgProgress || 0),
      totalAssignments,
      pendingSubmissions,
      gradedSubmissions,
      returnedSubmissions,
    },
    recentCourses: recentCoursesWithMetrics,
    pendingEvaluations,
  };
};

const getAdminDashboard = async (user) => {
  const [
    userRolesAgg,
    activeUsersCount,
    courseStatusAgg,
    totalLessons,
    enrollmentAgg,
    totalAssignments,
    submissionStatusAgg,
    recentUsersRaw,
    recentCoursesRaw,
  ] = await Promise.all([
    User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
    User.countDocuments({ isActive: true }),
    Course.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Lesson.countDocuments(),
    Enrollment.aggregate([
      { $match: { status: { $ne: "Dropped" } } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] },
          },
          avgProgress: { $avg: "$progressPercent" },
        },
      },
    ]),
    Assignment.countDocuments(),
    Submission.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    User.find()
      .select("-password -__v")
      .sort({ createdAt: -1, _id: -1 })
      .limit(5)
      .lean(),
    Course.find()
      .select("title category level status estimatedHours instructor createdAt")
      .populate("instructor", "name email role")
      .sort({ createdAt: -1, _id: -1 })
      .limit(5)
      .lean(),
  ]);

  const roleMap = new Map(userRolesAgg.map((r) => [r._id, r.count]));
  const courseMap = new Map(courseStatusAgg.map((c) => [c._id, c.count]));
  const subMap = new Map(submissionStatusAgg.map((s) => [s._id, s.count]));
  const enrollSummary = enrollmentAgg[0] || {
    total: 0,
    completed: 0,
    avgProgress: 0,
  };

  const studentsCount = roleMap.get("student") || 0;
  const instructorsCount = roleMap.get("instructor") || 0;
  const adminsCount = roleMap.get("admin") || 0;

  const publishedCourses = courseMap.get("Published") || 0;
  const draftCourses = courseMap.get("Draft") || 0;
  const archivedCourses = courseMap.get("Archived") || 0;

  const pendingSubmissions = subMap.get("Submitted") || 0;
  const gradedSubmissions = subMap.get("Graded") || 0;
  const returnedSubmissions = subMap.get("Returned") || 0;

  const recentCourses = await attachCourseMetrics(recentCoursesRaw, user);

  return {
    role: "admin",
    stats: {
      totalUsers: studentsCount + instructorsCount + adminsCount,
      activeUsersCount,
      studentsCount,
      instructorsCount,
      adminsCount,
      totalCourses: publishedCourses + draftCourses + archivedCourses,
      publishedCourses,
      draftCourses,
      archivedCourses,
      totalLessons,
      totalEnrollments: enrollSummary.total,
      completedEnrollments: enrollSummary.completed,
      averageCourseCompletion: Math.round(enrollSummary.avgProgress || 0),
      totalAssignments,
      totalSubmissions:
        pendingSubmissions + gradedSubmissions + returnedSubmissions,
      pendingSubmissions,
      gradedSubmissions,
      returnedSubmissions,
    },
    recentUsers: recentUsersRaw.map((u) => formatUser(u, true)),
    recentCourses,
  };
};

export const getDashboardStats = async (req, res) => {
  try {
    let payload;
    if (req.user.role === "admin") {
      payload = await getAdminDashboard(req.user);
    } else if (req.user.role === "instructor") {
      payload = await getInstructorDashboard(req.user);
    } else {
      payload = await getStudentDashboard(req.user);
    }

    return res.status(200).json({
      success: true,
      ...payload,
    });
  } catch (error) {
    console.error("Dashboard stats error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to load dashboard statistics",
    });
  }
};
