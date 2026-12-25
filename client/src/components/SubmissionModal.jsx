import { useState } from "react";
import { getErrorMessage } from "../api/axios";
import { submissionsApi } from "../api/resources";
import Modal from "./Modal";

const SubmissionFormContent = ({ assignment, onClose, onSubmitted }) => {
  const existing = assignment?.mySubmission || null;
  const isGraded = existing?.status === "Graded";

  const [content, setContent] = useState(existing?.content || "");
  const [submissionUrl, setSubmissionUrl] = useState(
    existing?.submissionUrl || ""
  );
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedContent = content.trim();
    if (trimmedContent.length < 5) {
      setError("Please enter at least 5 characters for your submission.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await submissionsApi.submit({
        assignmentId: assignment._id,
        content: trimmedContent,
        submissionUrl: submissionUrl.trim(),
      });
      onSubmitted?.(data.submission);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to submit assignment"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-600">
        <p className="font-semibold text-slate-900">{assignment?.title}</p>
        <p className="mt-1">{assignment?.description}</p>
        {assignment?.instructions && (
          <p className="mt-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-700">Instructions:</span>{" "}
            {assignment.instructions}
          </p>
        )}
        <p className="mt-2 text-xs font-medium text-indigo-700">
          Max Marks: {assignment?.maxMarks ?? 100}
        </p>
      </div>

      {isGraded && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
          <p className="font-semibold">
            Evaluated: {existing.marks} / {assignment?.maxMarks ?? 100}
          </p>
          {existing.feedback && (
            <p className="mt-1 text-emerald-800">{existing.feedback}</p>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      <div>
        <label
          htmlFor="submission-content"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Your Solution / Summary
        </label>
        <textarea
          id="submission-content"
          rows={5}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          disabled={isGraded}
          placeholder="Explain your implementation, findings, or solution details..."
          required
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 disabled:bg-slate-100 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="submission-url"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Project / Document Link (optional)
        </label>
        <input
          id="submission-url"
          type="url"
          value={submissionUrl}
          onChange={(e) => setSubmissionUrl(e.target.value)}
          disabled={isGraded}
          placeholder="https://github.com/..."
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 disabled:bg-slate-100 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          {isGraded ? "Close" : "Cancel"}
        </button>
        {!isGraded && (
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting
              ? "Submitting..."
              : existing
                ? "Update Submission"
                : "Submit Assignment"}
          </button>
        )}
      </div>
    </form>
  );
};

const SubmissionModal = ({ isOpen, onClose, assignment, onSubmitted }) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        assignment?.mySubmission?.status === "Graded"
          ? "Graded Assignment"
          : assignment?.mySubmission
            ? "Update Submission"
            : "Submit Assignment"
      }
      maxWidth="max-w-xl"
    >
      {isOpen && assignment && (
        <SubmissionFormContent
          key={assignment._id}
          assignment={assignment}
          onClose={onClose}
          onSubmitted={onSubmitted}
        />
      )}
    </Modal>
  );
};

export default SubmissionModal;
