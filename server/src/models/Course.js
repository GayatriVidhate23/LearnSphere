import mongoose from "mongoose";

export const COURSE_CATEGORIES = [
  "Web Development",
  "Data Science",
  "Cloud & DevOps",
  "Mobile Development",
  "UI/UX Design",
  "Cybersecurity",
  "Software Engineering",
  "Other",
];

export const COURSE_LEVELS = ["Beginner", "Intermediate", "Advanced"];
export const COURSE_STATUSES = ["Draft", "Published", "Archived"];

const courseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 120,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },
    category: {
      type: String,
      enum: COURSE_CATEGORIES,
      default: "Web Development",
    },
    level: {
      type: String,
      enum: COURSE_LEVELS,
      default: "Beginner",
    },
    status: {
      type: String,
      enum: COURSE_STATUSES,
      default: "Draft",
    },
    thumbnail: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },
    estimatedHours: {
      type: Number,
      default: 0,
      min: 0,
      max: 1000,
    },
    instructor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

courseSchema.index({ instructor: 1, createdAt: -1 });
courseSchema.index({ instructor: 1, status: 1, createdAt: -1 });
courseSchema.index({ status: 1, category: 1, createdAt: -1 });
courseSchema.index({ status: 1, level: 1, createdAt: -1 });

const Course = mongoose.model("Course", courseSchema);

export default Course;
