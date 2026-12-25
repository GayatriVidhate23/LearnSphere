import mongoose from "mongoose";

export const SUBMISSION_STATUSES = ["Submitted", "Graded", "Returned"];

const submissionSchema = new mongoose.Schema(
  {
    assignment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Assignment",
      required: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 10000,
    },
    submissionUrl: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: SUBMISSION_STATUSES,
      default: "Submitted",
    },
    marks: {
      type: Number,
      default: null,
      min: 0,
      max: 1000,
    },
    feedback: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2000,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    evaluatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    evaluatedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

submissionSchema.index({ assignment: 1, student: 1 }, { unique: true });
submissionSchema.index({ course: 1, status: 1, submittedAt: -1 });
submissionSchema.index({ student: 1, status: 1, submittedAt: -1 });
submissionSchema.index({ assignment: 1, status: 1, submittedAt: -1 });

const Submission = mongoose.model("Submission", submissionSchema);

export default Submission;
