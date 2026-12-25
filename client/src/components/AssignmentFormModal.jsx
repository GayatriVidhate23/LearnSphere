import { useState } from "react";
import { getErrorMessage } from "../api/axios";
import { assignmentsApi } from "../api/resources";
import { toDateInputValue } from "../utils/formatters";
import Modal from "./Modal";

const AssignmentFormContent = ({
  courses = [],
  defaultCourseId = "",
  assignment,
  onClose,
  onSaved,
}) => {
  const isEditing = Boolean(assignment?._id);

  const [courseId, setCourseId] = useState(
    assignment?.course?._id || assignment?.course || defaultCourseId || courses[0]?._id || ""
  );
  const [title, setTitle] = useState(assignment?.title || "");
  const [description, setDescription] = useState(assignment?.description || "");
  const [instructions, setInstructions] = useState(
    assignment?.instructions || ""
  );
  const [dueDate, setDueDate] = useState(toDateInputValue(assignment?.dueDate));
  const [maxMarks, setMaxMarks] = useState(assignment?.maxMarks ?? 100);
  const [isPublished, setIsPublished] = useState(
    assignment?.isPublished ?? true
  );
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();

    if (!isEditing && !courseId) {
      setError("Please select a course for this assignment.");
      return;
    }

    if (trimmedTitle.length < 2 || trimmedTitle.length > 150) {
      setError("Assignment title must contain between 2 and 150 characters.");
      return;
    }

    if (trimmedDesc.length < 5 || trimmedDesc.length > 3000) {
      setError("Description must contain between 5 and 3000 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: trimmedTitle,
        description: trimmedDesc,
        instructions: instructions.trim(),
        dueDate: dueDate || null,
        maxMarks: Number(maxMarks) || 100,
        isPublished,
      };

      const data = isEditing
        ? await assignmentsApi.update(assignment._id, payload)
        : await assignmentsApi.create({ ...payload, course: courseId });

      onSaved?.(data.assignment);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save assignment"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {!isEditing && courses.length > 0 && !defaultCourseId && (
        <div>
          <label
            htmlFor="assignment-course"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Course
          </label>
          <select
            id="assignment-course"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            {courses.map((course) => (
              <option key={course._id} value={course._id}>
                {course.title}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label
          htmlFor="assignment-title"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Assignment Title
        </label>
        <input
          id="assignment-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. REST API Security Lab"
          required
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="assignment-description"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Description
        </label>
        <textarea
          id="assignment-description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe what students should build or analyze..."
          required
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="assignment-instructions"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Submission Instructions (optional)
        </label>
        <textarea
          id="assignment-instructions"
          rows={3}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder="Specify deliverables, grading rubric, or formatting notes..."
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="assignment-due-date"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Due Date (optional)
          </label>
          <input
            id="assignment-due-date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="assignment-max-marks"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Maximum Marks
          </label>
          <input
            id="assignment-max-marks"
            type="number"
            min={1}
            max={1000}
            value={maxMarks}
            onChange={(e) => setMaxMarks(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>
      </div>

      <label className="flex items-center gap-2.5 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={isPublished}
          onChange={(e) => setIsPublished(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        />
        <span>Visible to enrolled students</span>
      </label>

      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {submitting
            ? "Saving..."
            : isEditing
              ? "Save Assignment"
              : "Create Assignment"}
        </button>
      </div>
    </form>
  );
};

const AssignmentFormModal = ({
  isOpen,
  onClose,
  courses = [],
  defaultCourseId = "",
  assignment = null,
  onSaved,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={assignment?._id ? "Edit Assignment" : "Create Assignment"}
      subtitle="Define deliverables, deadline, and maximum marks."
      maxWidth="max-w-xl"
    >
      {isOpen && (
        <AssignmentFormContent
          key={assignment?._id || `new-${defaultCourseId}`}
          courses={courses}
          defaultCourseId={defaultCourseId}
          assignment={assignment}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
};

export default AssignmentFormModal;
