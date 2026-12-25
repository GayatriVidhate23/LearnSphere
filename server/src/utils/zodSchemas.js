import { z } from "zod";
import { PUBLIC_REGISTER_ROLES, USER_ROLES } from "../models/User.js";
import {
  COURSE_CATEGORIES,
  COURSE_LEVELS,
  COURSE_STATUSES,
} from "../models/Course.js";
import { LESSON_CONTENT_TYPES } from "../models/Lesson.js";
import { isSafeHttpUrl, isValidObjectId, parseOptionalDate } from "./validators.js";

const objectIdField = (label = "identifier") =>
  z
    .string({ required_error: `${label} is required` })
    .trim()
    .refine((val) => isValidObjectId(val), {
      message: `Invalid ${label}`,
    });

const safeUrlField = (label = "URL") =>
  z
    .string()
    .trim()
    .max(500, `${label} cannot exceed 500 characters`)
    .refine((val) => isSafeHttpUrl(val), {
      message: `${label} must start with http:// or https://`,
    });

const optionalDateField = (label = "date") =>
  z
    .union([z.string(), z.date(), z.null()])
    .optional()
    .transform((val, ctx) => {
      if (val === undefined) return undefined;
      const parsed = parseOptionalDate(val, label);
      if (!parsed.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: parsed.error || `Invalid ${label}`,
        });
        return z.NEVER;
      }
      return parsed.value;
    });

export const registerSchema = z.object({
  name: z
    .string({ required_error: "Name is required" })
    .trim()
    .min(2, "Name must contain between 2 and 50 characters")
    .max(50, "Name must contain between 2 and 50 characters"),
  email: z
    .string({ required_error: "Email is required" })
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address"),
  password: z
    .string({ required_error: "Password is required" })
    .min(8, "Password must contain between 8 and 128 characters")
    .max(128, "Password must contain between 8 and 128 characters"),
  role: z
    .enum(PUBLIC_REGISTER_ROLES, {
      errorMap: () => ({ message: "Role must be student or instructor" }),
    })
    .optional()
    .default("student"),
});

export const loginSchema = z.object({
  email: z
    .string({ required_error: "Email and password are required" })
    .trim()
    .min(1, "Email and password are required")
    .toLowerCase(),
  password: z
    .string({ required_error: "Email and password are required" })
    .min(1, "Email and password are required"),
});

export const updateProfileSchema = z.object({
  name: z
    .string({ required_error: "Name is required" })
    .trim()
    .min(2, "Name must contain between 2 and 50 characters")
    .max(50, "Name must contain between 2 and 50 characters"),
  bio: z
    .string()
    .trim()
    .max(500, "Bio cannot exceed 500 characters")
    .optional()
    .default(""),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: "Current password and new password are required" })
      .min(1, "Current password and new password are required"),
    newPassword: z
      .string({ required_error: "Current password and new password are required" })
      .min(8, "New password must contain between 8 and 128 characters")
      .max(128, "New password must contain between 8 and 128 characters"),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "New password must be different from your current password",
    path: ["newPassword"],
  });

export const createCourseSchema = z.object({
  title: z
    .string({ required_error: "Course title is required" })
    .trim()
    .min(3, "Course title must contain between 3 and 120 characters")
    .max(120, "Course title must contain between 3 and 120 characters"),
  description: z
    .string({ required_error: "Course description is required" })
    .trim()
    .min(10, "Course description must contain between 10 and 2000 characters")
    .max(2000, "Course description must contain between 10 and 2000 characters"),
  category: z
    .enum(COURSE_CATEGORIES, { errorMap: () => ({ message: "Invalid course category" }) })
    .optional()
    .default("Web Development"),
  level: z
    .enum(COURSE_LEVELS, { errorMap: () => ({ message: "Invalid course level" }) })
    .optional()
    .default("Beginner"),
  status: z
    .enum(COURSE_STATUSES, { errorMap: () => ({ message: "Invalid course status" }) })
    .optional()
    .default("Draft"),
  thumbnail: safeUrlField("Thumbnail URL").optional().default(""),
  estimatedHours: z.coerce
    .number({ invalid_type_error: "Estimated hours must be a number" })
    .min(0, "Estimated hours must be between 0 and 1000")
    .max(1000, "Estimated hours must be between 0 and 1000")
    .optional()
    .default(0),
  instructorId: objectIdField("instructor ID").optional(),
});

export const updateCourseSchema = createCourseSchema
  .omit({ instructorId: true })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update the course",
  });

const lessonBaseFields = {
  title: z
    .string({ required_error: "Lesson title is required" })
    .trim()
    .min(2, "Lesson title must contain between 2 and 150 characters")
    .max(150, "Lesson title must contain between 2 and 150 characters"),
  contentType: z
    .enum(LESSON_CONTENT_TYPES, {
      errorMap: () => ({ message: "Invalid lesson content type" }),
    })
    .optional()
    .default("text"),
  textContent: z
    .string()
    .trim()
    .max(20000, "Lesson content cannot exceed 20000 characters")
    .optional()
    .default(""),
  videoUrl: safeUrlField("Video URL").optional().default(""),
  durationMinutes: z.coerce
    .number({ invalid_type_error: "Duration must be a number" })
    .min(0, "Duration must be between 0 and 600 minutes")
    .max(600, "Duration must be between 0 and 600 minutes")
    .optional()
    .default(10),
  order: z.coerce
    .number({ invalid_type_error: "Lesson order must be an integer" })
    .int("Lesson order must be a whole number")
    .min(1, "Lesson order must be at least 1")
    .max(1000, "Lesson order cannot exceed 1000")
    .optional(),
  isPublished: z.boolean().optional().default(true),
};

export const createLessonSchema = z
  .object({
    course: objectIdField("course ID"),
    ...lessonBaseFields,
  })
  .superRefine((data, ctx) => {
    if (data.contentType === "text" && !data.textContent) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Text content is required for text lessons",
        path: ["textContent"],
      });
    }
    if (data.contentType === "video" && !data.videoUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Video URL is required for video lessons",
        path: ["videoUrl"],
      });
    }
    if (data.contentType === "mixed" && !data.textContent && !data.videoUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Mixed lessons must include text content or a video URL",
        path: ["textContent"],
      });
    }
  });

export const updateLessonSchema = z
  .object({
    title: lessonBaseFields.title.optional(),
    contentType: z
      .enum(LESSON_CONTENT_TYPES, {
        errorMap: () => ({ message: "Invalid lesson content type" }),
      })
      .optional(),
    textContent: z
      .string()
      .trim()
      .max(20000, "Lesson content cannot exceed 20000 characters")
      .optional(),
    videoUrl: safeUrlField("Video URL").optional(),
    durationMinutes: z.coerce
      .number({ invalid_type_error: "Duration must be a number" })
      .min(0, "Duration must be between 0 and 600 minutes")
      .max(600, "Duration must be between 0 and 600 minutes")
      .optional(),
    order: z.coerce
      .number({ invalid_type_error: "Lesson order must be an integer" })
      .int("Lesson order must be a whole number")
      .min(1, "Lesson order must be at least 1")
      .max(1000, "Lesson order cannot exceed 1000")
      .optional(),
    isPublished: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update the lesson",
  });

export const reorderLessonsSchema = z.object({
  lessonIds: z
    .array(objectIdField("lesson ID"), {
      required_error: "lessonIds array is required",
    })
    .min(1, "At least one lesson ID is required"),
});

export const lessonProgressSchema = z.object({
  completed: z.boolean().optional().default(true),
});

export const enrollmentSchema = z.object({
  courseId: objectIdField("course ID"),
});

export const createAssignmentSchema = z.object({
  course: objectIdField("course ID"),
  title: z
    .string({ required_error: "Assignment title is required" })
    .trim()
    .min(2, "Assignment title must contain between 2 and 150 characters")
    .max(150, "Assignment title must contain between 2 and 150 characters"),
  description: z
    .string({ required_error: "Assignment description is required" })
    .trim()
    .min(5, "Assignment description must contain between 5 and 3000 characters")
    .max(3000, "Assignment description must contain between 5 and 3000 characters"),
  instructions: z
    .string()
    .trim()
    .max(3000, "Instructions cannot exceed 3000 characters")
    .optional()
    .default(""),
  dueDate: optionalDateField("due date"),
  maxMarks: z.coerce
    .number({ invalid_type_error: "Maximum marks must be a number" })
    .min(1, "Maximum marks must be between 1 and 1000")
    .max(1000, "Maximum marks must be between 1 and 1000")
    .optional()
    .default(100),
  isPublished: z.boolean().optional().default(true),
});

export const updateAssignmentSchema = createAssignmentSchema
  .omit({ course: true })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update the assignment",
  });

export const createSubmissionSchema = z.object({
  assignmentId: objectIdField("assignment ID"),
  content: z
    .string({ required_error: "Submission content is required" })
    .trim()
    .min(5, "Submission content must contain between 5 and 10000 characters")
    .max(10000, "Submission content must contain between 5 and 10000 characters"),
  submissionUrl: safeUrlField("Submission URL").optional().default(""),
});

export const evaluateSubmissionSchema = z.object({
  marks: z.coerce
    .number({ required_error: "Marks are required", invalid_type_error: "Marks must be a number" })
    .min(0, "Marks cannot be negative")
    .max(1000, "Marks cannot exceed 1000"),
  feedback: z
    .string()
    .trim()
    .max(2000, "Feedback cannot exceed 2000 characters")
    .optional()
    .default(""),
  status: z
    .enum(["Graded", "Returned"], {
      errorMap: () => ({ message: "Evaluation status must be Graded or Returned" }),
    })
    .optional()
    .default("Graded"),
});

export const adminCreateUserSchema = z.object({
  name: z
    .string({ required_error: "Name is required" })
    .trim()
    .min(2, "Name must contain between 2 and 50 characters")
    .max(50, "Name must contain between 2 and 50 characters"),
  email: z
    .string({ required_error: "Email is required" })
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address"),
  password: z
    .string({ required_error: "Password is required" })
    .min(8, "Password must contain between 8 and 128 characters")
    .max(128, "Password must contain between 8 and 128 characters"),
  role: z
    .enum(USER_ROLES, {
      errorMap: () => ({ message: "Role must be student, instructor, or admin" }),
    })
    .optional()
    .default("student"),
  bio: z
    .string()
    .trim()
    .max(500, "Bio cannot exceed 500 characters")
    .optional()
    .default(""),
  isActive: z.boolean().optional().default(true),
});

export const adminUpdateUserSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must contain between 2 and 50 characters")
      .max(50, "Name must contain between 2 and 50 characters")
      .optional(),
    role: z
      .enum(USER_ROLES, {
        errorMap: () => ({ message: "Role must be student, instructor, or admin" }),
      })
      .optional(),
    isActive: z.boolean().optional(),
    bio: z.string().trim().max(500, "Bio cannot exceed 500 characters").optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update the user",
  });
