import mongoose from "mongoose";

const assignmentSchema = new mongoose.Schema(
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
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 3000,
    },
    instructions: {
      type: String,
      default: "",
      trim: true,
      maxlength: 3000,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    maxMarks: {
      type: Number,
      required: true,
      default: 100,
      min: 1,
      max: 1000,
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

assignmentSchema.index({ course: 1, dueDate: 1, createdAt: -1 });
assignmentSchema.index({ course: 1, isPublished: 1, createdAt: -1 });
assignmentSchema.index({ instructor: 1, createdAt: -1 });

const Assignment = mongoose.model("Assignment", assignmentSchema);

export default Assignment;
