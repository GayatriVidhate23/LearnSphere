import mongoose from "mongoose";

export const ENROLLMENT_STATUSES = ["Active", "Completed", "Dropped"];

const enrollmentSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },
    status: {
      type: String,
      enum: ENROLLMENT_STATUSES,
      default: "Active",
    },
    progressPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    completedLessonsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalLessonsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    enrolledAt: {
      type: Date,
      default: Date.now,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    lastAccessedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

enrollmentSchema.index({ student: 1, course: 1 }, { unique: true });
enrollmentSchema.index({ student: 1, status: 1, updatedAt: -1 });
enrollmentSchema.index({ course: 1, status: 1, createdAt: -1 });

const Enrollment = mongoose.model("Enrollment", enrollmentSchema);

export default Enrollment;
