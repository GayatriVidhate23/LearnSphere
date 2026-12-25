import Enrollment from "../models/Enrollment.js";
import Lesson from "../models/Lesson.js";
import LessonProgress from "../models/LessonProgress.js";

/**
 * Recalculates and persists completion progress for a single student enrollment
 * using live published Lesson and LessonProgress counts from MongoDB.
 */
export const recalculateStudentCourseProgress = async (
  studentId,
  courseId,
  session = null
) => {
  const enrollment = await Enrollment.findOne({
    student: studentId,
    course: courseId,
  }).session(session);

  if (!enrollment) {
    return null;
  }

  const publishedLessons = await Lesson.find({
    course: courseId,
    isPublished: true,
  })
    .select("_id")
    .session(session)
    .lean();

  const publishedIds = publishedLessons.map((lesson) => lesson._id);
  const totalLessonsCount = publishedIds.length;

  const completedLessonsCount =
    totalLessonsCount === 0
      ? 0
      : await LessonProgress.countDocuments({
          student: studentId,
          course: courseId,
          lesson: { $in: publishedIds },
          completed: true,
        }).session(session);

  const progressPercent =
    totalLessonsCount === 0
      ? 0
      : Math.min(100, Math.round((completedLessonsCount / totalLessonsCount) * 100));

  enrollment.totalLessonsCount = totalLessonsCount;
  enrollment.completedLessonsCount = completedLessonsCount;
  enrollment.progressPercent = progressPercent;
  enrollment.lastAccessedAt = new Date();

  if (enrollment.status !== "Dropped") {
    if (totalLessonsCount > 0 && completedLessonsCount >= totalLessonsCount) {
      enrollment.status = "Completed";
      enrollment.completedAt = enrollment.completedAt || new Date();
    } else {
      enrollment.status = "Active";
      enrollment.completedAt = null;
    }
  }

  await enrollment.save(session ? { session } : {});
  return enrollment;
};

/**
 * Recalculates progress metrics for all enrollments in a course (used when lessons
 * are added, published/unpublished, or deleted).
 */
export const recalculateCourseEnrollments = async (courseId, session = null) => {
  const publishedLessons = await Lesson.find({
    course: courseId,
    isPublished: true,
  })
    .select("_id")
    .session(session)
    .lean();

  const enrollments = await Enrollment.find({
    course: courseId,
    status: { $ne: "Dropped" },
  })
    .session(session)
    .lean();

  if (enrollments.length === 0) {
    return;
  }

  const publishedIds = publishedLessons.map((lesson) => lesson._id);
  const totalLessonsCount = publishedIds.length;

  const completedByStudent = new Map();
  if (totalLessonsCount > 0) {
    const progressAgg = await LessonProgress.aggregate([
      {
        $match: {
          course: enrollments[0].course,
          lesson: { $in: publishedIds },
          completed: true,
        },
      },
      { $group: { _id: "$student", count: { $sum: 1 } } },
    ]).session(session);

    for (const row of progressAgg) {
      completedByStudent.set(row._id.toString(), row.count);
    }
  }

  const now = new Date();
  const operations = enrollments.map((enrollment) => {
    const completedLessonsCount =
      completedByStudent.get(enrollment.student.toString()) || 0;
    const progressPercent =
      totalLessonsCount === 0
        ? 0
        : Math.min(100, Math.round((completedLessonsCount / totalLessonsCount) * 100));
    const isCompleted =
      totalLessonsCount > 0 && completedLessonsCount >= totalLessonsCount;

    return {
      updateOne: {
        filter: { _id: enrollment._id },
        update: {
          $set: {
            totalLessonsCount,
            completedLessonsCount,
            progressPercent,
            status: isCompleted ? "Completed" : "Active",
            completedAt: isCompleted ? enrollment.completedAt || now : null,
          },
        },
      },
    };
  });

  if (operations.length > 0) {
    await Enrollment.bulkWrite(operations, session ? { session } : {});
  }
};
