import Assignment from "../models/Assignment.js";
import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";
import Lesson from "../models/Lesson.js";
import LessonProgress from "../models/LessonProgress.js";
import Submission from "../models/Submission.js";
import { isValidObjectId } from "./validators.js";

export const canManageCourse = (course, user) => {
  if (!course || !user) return false;
  if (user.role === "admin") return true;
  const instructorId =
    course.instructor?._id?.toString() || course.instructor?.toString();
  return user.role === "instructor" && instructorId === user._id.toString();
};

export const requireManagedCourse = async (courseId, user) => {
  if (!isValidObjectId(courseId)) {
    return { errorStatus: 400, errorMessage: "Invalid course ID" };
  }

  const course = await Course.findById(courseId);
  if (!course) {
    return { errorStatus: 404, errorMessage: "Course not found" };
  }

  if (!canManageCourse(course, user)) {
    return {
      errorStatus: 403,
      errorMessage: "You do not have permission to manage this course",
    };
  }

  return { course };
};

/**
 * Deletes a course and all associated lessons, enrollments, progress records,
 * assignments, and submissions within an optional Mongoose session.
 */
export const deleteCourseCascade = async (courseIds, session = null) => {
  const ids = Array.isArray(courseIds) ? courseIds : [courseIds];
  if (ids.length === 0) return;

  const opts = session ? { session } : {};
  await Submission.deleteMany({ course: { $in: ids } }, opts);
  await Assignment.deleteMany({ course: { $in: ids } }, opts);
  await LessonProgress.deleteMany({ course: { $in: ids } }, opts);
  await Enrollment.deleteMany({ course: { $in: ids } }, opts);
  await Lesson.deleteMany({ course: { $in: ids } }, opts);
  await Course.deleteMany({ _id: { $in: ids } }, opts);
};

/**
 * Attaches batched lesson counts, assignment counts, enrollment counts, and
 * current student enrollment summaries without N+1 queries.
 */
export const attachCourseMetrics = async (courses, user) => {
  if (courses.length === 0) return [];

  const courseIds = courses.map((course) => course._id);
  const lessonMatch =
    user?.role === "student"
      ? { course: { $in: courseIds }, isPublished: true }
      : { course: { $in: courseIds } };
  const assignmentMatch =
    user?.role === "student"
      ? { course: { $in: courseIds }, isPublished: true }
      : { course: { $in: courseIds } };

  const queries = [
    Lesson.aggregate([
      { $match: lessonMatch },
      { $group: { _id: "$course", count: { $sum: 1 } } },
    ]),
    Assignment.aggregate([
      { $match: assignmentMatch },
      { $group: { _id: "$course", count: { $sum: 1 } } },
    ]),
    Enrollment.aggregate([
      { $match: { course: { $in: courseIds }, status: { $ne: "Dropped" } } },
      { $group: { _id: "$course", count: { $sum: 1 } } },
    ]),
  ];

  if (user?.role === "student") {
    queries.push(
      Enrollment.find({
        student: user._id,
        course: { $in: courseIds },
      })
        .select("course status progressPercent completedLessonsCount totalLessonsCount enrolledAt completedAt")
        .lean()
    );
  }

  const [lessonAgg, assignmentAgg, enrollmentAgg, myEnrollments = []] =
    await Promise.all(queries);

  const lessonMap = new Map(
    lessonAgg.map((item) => [item._id.toString(), item.count])
  );
  const assignmentMap = new Map(
    assignmentAgg.map((item) => [item._id.toString(), item.count])
  );
  const enrollmentMap = new Map(
    enrollmentAgg.map((item) => [item._id.toString(), item.count])
  );
  const myEnrollmentMap = new Map(
    myEnrollments.map((item) => [item.course.toString(), item])
  );

  return courses.map((course) => {
    const plain =
      typeof course.toObject === "function" ? course.toObject() : course;
    const id = plain._id.toString();
    const myEnrollment = myEnrollmentMap.get(id) || null;

    return {
      ...plain,
      lessonsCount: lessonMap.get(id) || 0,
      assignmentsCount: assignmentMap.get(id) || 0,
      enrollmentsCount: enrollmentMap.get(id) || 0,
      isEnrolled: Boolean(myEnrollment && myEnrollment.status !== "Dropped"),
      myEnrollment,
    };
  });
};
