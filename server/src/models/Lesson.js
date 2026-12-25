import mongoose from "mongoose";

export const LESSON_CONTENT_TYPES = ["text", "video", "mixed"];

const lessonSchema = new mongoose.Schema(
  {
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },
    instructor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 150,
    },
    contentType: {
      type: String,
      enum: LESSON_CONTENT_TYPES,
      default: "text",
    },
    textContent: {
      type: String,
      default: "",
      trim: true,
      maxlength: 20000,
    },
    videoUrl: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },
    durationMinutes: {
      type: Number,
      default: 10,
      min: 0,
      max: 600,
    },
    order: {
      type: Number,
      required: true,
      min: 1,
    },
    isPublished: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

lessonSchema.index({ course: 1, order: 1, createdAt: 1 });
lessonSchema.index({ course: 1, isPublished: 1, order: 1 });
lessonSchema.index({ instructor: 1, course: 1 });

const Lesson = mongoose.model("Lesson", lessonSchema);

export default Lesson;
