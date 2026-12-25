import { useState } from "react";
import { getErrorMessage } from "../api/axios";
import { lessonsApi } from "../api/resources";
import { LESSON_CONTENT_TYPES } from "../utils/formatters";
import Modal from "./Modal";

const LessonFormContent = ({ courseId, lesson, onClose, onSaved }) => {
  const isEditing = Boolean(lesson?._id);

  const [title, setTitle] = useState(lesson?.title || "");
  const [contentType, setContentType] = useState(lesson?.contentType || "text");
  const [textContent, setTextContent] = useState(lesson?.textContent || "");
  const [videoUrl, setVideoUrl] = useState(lesson?.videoUrl || "");
  const [durationMinutes, setDurationMinutes] = useState(
    lesson?.durationMinutes ?? 15
  );
  const [isPublished, setIsPublished] = useState(lesson?.isPublished ?? true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedTitle = title.trim();
    const trimmedText = textContent.trim();
    const trimmedVideo = videoUrl.trim();

    if (trimmedTitle.length < 2 || trimmedTitle.length > 150) {
      setError("Lesson title must contain between 2 and 150 characters.");
      return;
    }

    if (contentType === "text" && !trimmedText) {
      setError("Text content is required for text lessons.");
      return;
    }

    if (contentType === "video" && !trimmedVideo) {
      setError("Video URL is required for video lessons.");
      return;
    }

    if (contentType === "mixed" && !trimmedText && !trimmedVideo) {
      setError("Mixed lessons must include text content or a video URL.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: trimmedTitle,
        contentType,
        textContent: trimmedText,
        videoUrl: trimmedVideo,
        durationMinutes: Number(durationMinutes) || 0,
        isPublished,
      };

      const data = isEditing
        ? await lessonsApi.update(lesson._id, payload)
        : await lessonsApi.create({ ...payload, course: courseId });

      onSaved?.(data.lesson);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save lesson"));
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
          htmlFor="lesson-title"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Lesson Title
        </label>
        <input
          id="lesson-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Securing Express APIs with HttpOnly Cookies"
          required
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="lesson-content-type"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Content Type
          </label>
          <select
            id="lesson-content-type"
            value={contentType}
            onChange={(e) => setContentType(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            {LESSON_CONTENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type === "text"
                  ? "Text Lesson"
                  : type === "video"
                    ? "Video Lesson"
                    : "Mixed (Video + Text)"}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="lesson-duration"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Duration (minutes)
          </label>
          <input
            id="lesson-duration"
            type="number"
            min={0}
            max={600}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>
      </div>

      {(contentType === "video" || contentType === "mixed") && (
        <div>
          <label
            htmlFor="lesson-video-url"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Video URL (YouTube, Vimeo, or MP4)
          </label>
          <input
            id="lesson-video-url"
            type="url"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>
      )}

      <div>
        <label
          htmlFor="lesson-text-content"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          {contentType === "video"
            ? "Lesson Summary / Notes (optional)"
            : "Lesson Content"}
        </label>
        <textarea
          id="lesson-text-content"
          rows={6}
          value={textContent}
          onChange={(e) => setTextContent(e.target.value)}
          placeholder="Write structured lesson notes, explanations, and key takeaways..."
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <label className="flex items-center gap-2.5 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={isPublished}
          onChange={(e) => setIsPublished(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        />
        <span>Publish lesson to enrolled students immediately</span>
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
              ? "Save Lesson"
              : "Add Lesson"}
        </button>
      </div>
    </form>
  );
};

const LessonFormModal = ({
  isOpen,
  onClose,
  courseId,
  lesson = null,
  onSaved,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={lesson?._id ? "Edit Lesson" : "Add Lesson"}
      subtitle="Provide text readings, embedded video lectures, or both."
      maxWidth="max-w-xl"
    >
      {isOpen && (
        <LessonFormContent
          key={lesson?._id || "new"}
          courseId={courseId}
          lesson={lesson}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
};

export default LessonFormModal;
