import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";
import Lesson from "../models/Lesson.js";
import LessonProgress from "../models/LessonProgress.js";
import { canManageCourse, requireManagedCourse } from "../utils/courseAccess.js";
import {
  recalculateCourseEnrollments,
  recalculateStudentCourseProgress,
} from "../utils/progress.js";
import {
  isValidObjectId,
  runWithOptionalTransaction,
} from "../utils/validators.js";

export const getCourseLessons = async (req, res) => {
  try {
    const { courseId } = req.params;
    if (!isValidObjectId(courseId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid course ID",
      });
    }

    const course = await Course.findById(courseId).select("_id title status instructor").lean();
    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    const canManage = canManageCourse(course, req.user);
    if (!canManage) {
      if (course.status !== "Published") {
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
          message: "Please enroll in this course to access its lessons",
        });
      }
    }

    const filter = canManage
      ? { course: course._id }
      : { course: course._id, isPublished: true };

    const lessons = await Lesson.find(filter)
      .select("-__v")
      .sort({ order: 1, createdAt: 1 })
      .lean();

    if (req.user.role === "student") {
      const progressRecords = await LessonProgress.find({
        student: req.user._id,
        course: course._id,
        completed: true,
      })
        .select("lesson completedAt")
        .lean();
      const progressMap = new Map(
        progressRecords.map((p) => [p.lesson.toString(), p.completedAt])
      );

      return res.status(200).json({
        success: true,
        lessons: lessons.map((lesson) => ({
          ...lesson,
          completed: progressMap.has(lesson._id.toString()),
          completedAt: progressMap.get(lesson._id.toString()) || null,
        })),
      });
    }

    return res.status(200).json({
      success: true,
      lessons,
    });
  } catch (error) {
    console.error("Get course lessons error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch lessons",
    });
  }
};

export const getLessonById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lesson ID",
      });
    }

    const lesson = await Lesson.findById(id).select("-__v").lean();
    if (!lesson) {
      return res.status(404).json({
        success: false,
        message: "Lesson not found",
      });
    }

    const course = await Course.findById(lesson.course)
      .select("_id title status instructor category level")
      .populate("instructor", "name email")
      .lean();

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    const canManage = canManageCourse(course, req.user);
    let enrollment = null;

    if (!canManage) {
      if (course.status !== "Published" || !lesson.isPublished) {
        return res.status(404).json({
          success: false,
          message: "Lesson not found",
        });
      }

      enrollment = await Enrollment.findOne({
        student: req.user._id,
        course: course._id,
        status: { $ne: "Dropped" },
      });

      if (!enrollment) {
        return res.status(403).json({
          success: false,
          message: "Please enroll in this course to access this lesson",
        });
      }

      enrollment.lastAccessedAt = new Date();
      await enrollment.save();
    }

    const syllabusFilter = canManage
      ? { course: course._id }
      : { course: course._id, isPublished: true };

    const syllabusLessons = await Lesson.find(syllabusFilter)
      .select("_id title contentType durationMinutes order isPublished")
      .sort({ order: 1, createdAt: 1 })
      .lean();

    let completedIds = new Set();
    if (req.user.role === "student") {
      const progressRecords = await LessonProgress.find({
        student: req.user._id,
        course: course._id,
        completed: true,
      })
        .select("lesson")
        .lean();
      completedIds = new Set(progressRecords.map((p) => p.lesson.toString()));
    }

    const currentIndex = syllabusLessons.findIndex(
      (item) => item._id.toString() === lesson._id.toString()
    );
    const prevLessonId =
      currentIndex > 0 ? syllabusLessons[currentIndex - 1]._id : null;
    const nextLessonId =
      currentIndex >= 0 && currentIndex < syllabusLessons.length - 1
        ? syllabusLessons[currentIndex + 1]._id
        : null;

    return res.status(200).json({
      success: true,
      lesson: {
        ...lesson,
        completed: completedIds.has(lesson._id.toString()),
      },
      course,
      enrollment,
      syllabus: syllabusLessons.map((item) => ({
        ...item,
        completed: completedIds.has(item._id.toString()),
      })),
      navigation: {
        prevLessonId,
        nextLessonId,
      },
    });
  } catch (error) {
    console.error("Get lesson error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch lesson",
    });
  }
};

export const createLesson = async (req, res) => {
  try {
    const data = req.validatedBody;
    const access = await requireManagedCourse(data.course, req.user);
    if (access.errorStatus) {
      return res.status(access.errorStatus).json({
        success: false,
        message: access.errorMessage,
      });
    }

    let order = data.order;
    if (!order) {
      const lastLesson = await Lesson.findOne({ course: access.course._id })
        .sort({ order: -1 })
        .select("order")
        .lean();
      order = (lastLesson?.order || 0) + 1;
    }

    const lesson = await runWithOptionalTransaction(async (session) => {
      const opts = session ? { session } : {};
      const [created] = await Lesson.create(
        [
          {
            course: access.course._id,
            instructor: access.course.instructor,
            title: data.title,
            contentType: data.contentType,
            textContent: data.textContent,
            videoUrl: data.videoUrl,
            durationMinutes: data.durationMinutes,
            order,
            isPublished: data.isPublished,
          },
        ],
        opts
      );

      await recalculateCourseEnrollments(access.course._id, session);
      return created;
    });

    return res.status(201).json({
      success: true,
      message: "Lesson created successfully",
      lesson,
    });
  } catch (error) {
    console.error("Create lesson error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to create lesson",
    });
  }
};

export const updateLesson = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lesson ID",
      });
    }

    const lesson = await Lesson.findById(id);
    if (!lesson) {
      return res.status(404).json({
        success: false,
        message: "Lesson not found",
      });
    }

    const access = await requireManagedCourse(lesson.course.toString(), req.user);
    if (access.errorStatus) {
      return res.status(access.errorStatus).json({
        success: false,
        message: access.errorMessage,
      });
    }

    const updates = req.validatedBody;
    const nextType = updates.contentType ?? lesson.contentType;
    const nextText =
      updates.textContent !== undefined ? updates.textContent : lesson.textContent;
    const nextVideo =
      updates.videoUrl !== undefined ? updates.videoUrl : lesson.videoUrl;

    if (nextType === "text" && !nextText) {
      return res.status(400).json({
        success: false,
        message: "Text content is required for text lessons",
      });
    }
    if (nextType === "video" && !nextVideo) {
      return res.status(400).json({
        success: false,
        message: "Video URL is required for video lessons",
      });
    }
    if (nextType === "mixed" && !nextText && !nextVideo) {
      return res.status(400).json({
        success: false,
        message: "Mixed lessons must include text content or a video URL",
      });
    }

    const publishToggled =
      updates.isPublished !== undefined &&
      updates.isPublished !== lesson.isPublished;

    for (const [key, value] of Object.entries(updates)) {
      lesson[key] = value;
    }

    await runWithOptionalTransaction(async (session) => {
      await lesson.save(session ? { session } : {});

      if (publishToggled) {
        await recalculateCourseEnrollments(lesson.course, session);
      }
    });

    return res.status(200).json({
      success: true,
      message: "Lesson updated successfully",
      lesson,
    });
  } catch (error) {
    console.error("Update lesson error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update lesson",
    });
  }
};

export const reorderLessons = async (req, res) => {
  try {
    const { courseId } = req.params;
    const access = await requireManagedCourse(courseId, req.user);
    if (access.errorStatus) {
      return res.status(access.errorStatus).json({
        success: false,
        message: access.errorMessage,
      });
    }

    const { lessonIds } = req.validatedBody;
    const uniqueIds = [...new Set(lessonIds)];
    if (uniqueIds.length !== lessonIds.length) {
      return res.status(400).json({
        success: false,
        message: "Duplicate lesson IDs are not allowed when reordering",
      });
    }

    const existingLessons = await Lesson.find({ course: access.course._id })
      .select("_id")
      .lean();
    const existingSet = new Set(existingLessons.map((item) => item._id.toString()));

    if (
      uniqueIds.length !== existingSet.size ||
      uniqueIds.some((id) => !existingSet.has(id))
    ) {
      return res.status(400).json({
        success: false,
        message: "lessonIds must include every lesson in this course",
      });
    }

    await Lesson.bulkWrite(
      uniqueIds.map((lessonId, index) => ({
        updateOne: {
          filter: { _id: lessonId, course: access.course._id },
          update: { $set: { order: index + 1 } },
        },
      }))
    );

    const lessons = await Lesson.find({ course: access.course._id })
      .select("-__v")
      .sort({ order: 1, createdAt: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      message: "Lesson order updated successfully",
      lessons,
    });
  } catch (error) {
    console.error("Reorder lessons error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to reorder lessons",
    });
  }
};

export const deleteLesson = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lesson ID",
      });
    }

    const lesson = await Lesson.findById(id);
    if (!lesson) {
      return res.status(404).json({
        success: false,
        message: "Lesson not found",
      });
    }

    const access = await requireManagedCourse(lesson.course.toString(), req.user);
    if (access.errorStatus) {
      return res.status(access.errorStatus).json({
        success: false,
        message: access.errorMessage,
      });
    }

    await runWithOptionalTransaction(async (session) => {
      const opts = session ? { session } : {};
      await LessonProgress.deleteMany({ lesson: lesson._id }, opts);
      await Lesson.deleteOne({ _id: lesson._id }, opts);
      await recalculateCourseEnrollments(lesson.course, session);
    });

    return res.status(200).json({
      success: true,
      message: "Lesson deleted successfully",
    });
  } catch (error) {
    console.error("Delete lesson error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete lesson",
    });
  }
};

export const updateLessonProgress = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lesson ID",
      });
    }

    const lesson = await Lesson.findById(id).lean();
    if (!lesson || !lesson.isPublished) {
      return res.status(404).json({
        success: false,
        message: "Lesson not found",
      });
    }

    const course = await Course.findById(lesson.course).select("_id status").lean();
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
        message: "You must be enrolled in this course to track lesson progress",
      });
    }

    const { completed } = req.validatedBody;

    const { progress, enrollment: updatedEnrollment } =
      await runWithOptionalTransaction(async (session) => {
        const opts = session ? { session } : {};
        const savedProgress = await LessonProgress.findOneAndUpdate(
          { student: req.user._id, lesson: lesson._id },
          {
            $set: {
              course: course._id,
              completed,
              completedAt: completed ? new Date() : null,
            },
          },
          {
            upsert: true,
            returnDocument: "after",
            setDefaultsOnInsert: true,
            ...opts,
          }
        );

        const refreshedEnrollment = await recalculateStudentCourseProgress(
          req.user._id,
          course._id,
          session
        );

        return { progress: savedProgress, enrollment: refreshedEnrollment };
      });

    return res.status(200).json({
      success: true,
      message: completed
        ? "Lesson marked as completed"
        : "Lesson marked as incomplete",
      progress,
      enrollment: updatedEnrollment,
    });
  } catch (error) {
    console.error("Update lesson progress error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update lesson progress",
    });
  }
};
