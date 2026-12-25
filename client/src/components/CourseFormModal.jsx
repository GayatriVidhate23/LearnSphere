import { useState } from "react";
import { getErrorMessage } from "../api/axios";
import { coursesApi } from "../api/resources";
import {
  COURSE_CATEGORIES,
  COURSE_LEVELS,
  COURSE_STATUSES,
} from "../utils/formatters";
import Modal from "./Modal";

const CourseFormContent = ({ course, onClose, onSaved }) => {
  const isEditing = Boolean(course?._id);

  const [title, setTitle] = useState(course?.title || "");
  const [description, setDescription] = useState(course?.description || "");
  const [category, setCategory] = useState(
    course?.category || "Web Development"
  );
  const [level, setLevel] = useState(course?.level || "Beginner");
  const [status, setStatus] = useState(course?.status || "Draft");
  const [estimatedHours, setEstimatedHours] = useState(
    course?.estimatedHours ?? 8
  );
  const [thumbnail, setThumbnail] = useState(course?.thumbnail || "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();

    if (trimmedTitle.length < 3 || trimmedTitle.length > 120) {
      setError("Course title must contain between 3 and 120 characters.");
      return;
    }

    if (trimmedDescription.length < 10 || trimmedDescription.length > 2000) {
      setError(
        "Course description must contain between 10 and 2000 characters."
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: trimmedTitle,
        description: trimmedDescription,
        category,
        level,
        status,
        estimatedHours: Number(estimatedHours) || 0,
        thumbnail: thumbnail.trim(),
      };

      const data = isEditing
        ? await coursesApi.update(course._id, payload)
        : await coursesApi.create(payload);

      onSaved?.(data.course);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save course"));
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

      <div>
        <label
          htmlFor="course-title"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Course Title
        </label>
        <input
          id="course-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Full-Stack MERN Engineering"
          required
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="course-description"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Description
        </label>
        <textarea
          id="course-description"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Outline learning outcomes, prerequisites, and curriculum focus..."
          required
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor="course-category"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Category
          </label>
          <select
            id="course-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            {COURSE_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="course-level"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Level
          </label>
          <select
            id="course-level"
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            {COURSE_LEVELS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="course-status"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Status
          </label>
          <select
            id="course-status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            {COURSE_STATUSES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="course-hours"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Estimated Hours
          </label>
          <input
            id="course-hours"
            type="number"
            min={0}
            max={1000}
            value={estimatedHours}
            onChange={(e) => setEstimatedHours(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="course-thumbnail"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Thumbnail URL (optional)
          </label>
          <input
            id="course-thumbnail"
            type="url"
            value={thumbnail}
            onChange={(e) => setThumbnail(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>
      </div>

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
              ? "Save Changes"
              : "Create Course"}
        </button>
      </div>
    </form>
  );
};

const CourseFormModal = ({ isOpen, onClose, course = null, onSaved }) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={course?._id ? "Edit Course" : "Create Course"}
      subtitle={
        course?._id
          ? "Update course metadata, status, and curriculum details."
          : "Publish a new learning track or save it as a draft."
      }
      maxWidth="max-w-xl"
    >
      {isOpen && (
        <CourseFormContent
          key={course?._id || "new"}
          course={course}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
};

export default CourseFormModal;
