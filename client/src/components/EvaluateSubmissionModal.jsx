import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { getErrorMessage } from "../api/axios";
import { submissionsApi } from "../api/resources";
import Modal from "./Modal";

const EvaluateContent = ({ submission, onClose, onEvaluated }) => {
  const maxMarks = submission?.assignment?.maxMarks ?? 100;
  const [marks, setMarks] = useState(
    submission?.marks !== null && submission?.marks !== undefined
      ? submission.marks
      : maxMarks
  );
  const [status, setStatus] = useState(
    submission?.status === "Returned" ? "Returned" : "Graded"
  );
  const [feedback, setFeedback] = useState(submission?.feedback || "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const numericMarks = Number(marks);
    if (
      Number.isNaN(numericMarks) ||
      numericMarks < 0 ||
      numericMarks > maxMarks
    ) {
      setError(`Marks must be between 0 and ${maxMarks}.`);
      return;
    }

    setSubmitting(true);
    try {
      const data = await submissionsApi.evaluate(submission._id, {
        marks: numericMarks,
        status,
        feedback: feedback.trim(),
      });
      onEvaluated?.(data.submission);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to evaluate submission"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-slate-900">
            {submission?.student?.name}
          </span>
          <span className="text-xs text-slate-500">
            {submission?.student?.email}
          </span>
        </div>
        <p className="text-xs font-medium text-indigo-700">
          {submission?.course?.title} — {submission?.assignment?.title}
        </p>
        <p className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 text-slate-700">
          {submission?.content}
        </p>
        {submission?.submissionUrl && (
          <a
            href={submission.submissionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open Submission Link</span>
          </a>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="eval-marks"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Marks (out of {maxMarks})
          </label>
          <input
            id="eval-marks"
            type="number"
            min={0}
            max={maxMarks}
            value={marks}
            onChange={(e) => setMarks(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="eval-status"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Evaluation Status
          </label>
          <select
            id="eval-status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            <option value="Graded">Graded (Final)</option>
            <option value="Returned">Returned for Revision</option>
          </select>
        </div>
      </div>

      <div>
        <label
          htmlFor="eval-feedback"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Instructor Feedback
        </label>
        <textarea
          id="eval-feedback"
          rows={4}
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder="Provide constructive evaluation notes and next steps..."
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {submitting ? "Saving..." : "Save Evaluation"}
        </button>
      </div>
    </form>
  );
};

const EvaluateSubmissionModal = ({
  isOpen,
  onClose,
  submission,
  onEvaluated,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Evaluate Student Submission"
      subtitle="Assign marks and share constructive feedback."
      maxWidth="max-w-xl"
    >
      {isOpen && submission && (
        <EvaluateContent
          key={submission._id}
          submission={submission}
          onClose={onClose}
          onEvaluated={onEvaluated}
        />
      )}
    </Modal>
  );
};

export default EvaluateSubmissionModal;
