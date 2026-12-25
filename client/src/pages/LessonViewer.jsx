import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
} from "lucide-react";
import { getErrorMessage } from "../api/axios";
import { lessonsApi } from "../api/resources";
import { useAuth } from "../context/AuthContext";
import AlertBanner from "../components/AlertBanner";
import Badge from "../components/Badge";
import LoadingSpinner from "../components/LoadingSpinner";
import { getVideoEmbedInfo } from "../utils/formatters";

const LessonViewer = () => {
  const { courseId, lessonId } = useParams();
  const { user } = useAuth();
  const isStudent = user?.role === "student";

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [progressSaving, setProgressSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const reloadLesson = () => setRefreshKey((prev) => prev + 1);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    lessonsApi
      .getById(lessonId, { signal: controller.signal })
      .then((res) => {
        if (active) {
          setError("");
          setData(res);
        }
      })
      .catch((err) => {
        if (active && !axios.isCancel(err)) {
          setError(getErrorMessage(err, "Failed to load lesson"));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [lessonId, refreshKey]);

  const handleToggleCompleted = async () => {
    if (!data?.lesson) return;
    setProgressSaving(true);
    setError("");
    try {
      const nextCompleted = !data.lesson.completed;
      const res = await lessonsApi.updateProgress(data.lesson._id, nextCompleted);
      setStatusMessage(res.message);
      setData((prev) => ({
        ...prev,
        lesson: { ...prev.lesson, completed: nextCompleted },
        enrollment: res.enrollment || prev.enrollment,
        syllabus: prev.syllabus.map((item) =>
          item._id === prev.lesson._id
            ? { ...item, completed: nextCompleted }
            : item
        ),
      }));
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update progress"));
    } finally {
      setProgressSaving(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading lesson..." />;
  }

  if (error && !data?.lesson) {
    return (
      <div className="space-y-4">
        <Link
          to={`/courses/${courseId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Course</span>
        </Link>
        <AlertBanner variant="error" message={error} onRetry={reloadLesson} />
      </div>
    );
  }

  const lesson = data?.lesson;
  const course = data?.course;
  const enrollment = data?.enrollment;
  const syllabus = data?.syllabus || [];
  const navigation = data?.navigation || {};
  const videoInfo = getVideoEmbedInfo(lesson?.videoUrl);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/courses/${courseId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to {course?.title || "Course"}</span>
        </Link>

        {isStudent && (
          <button
            type="button"
            disabled={progressSaving}
            onClick={handleToggleCompleted}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${
              lesson?.completed
                ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                : "bg-indigo-600 text-white hover:bg-indigo-700"
            }`}
          >
            {lesson?.completed ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <Circle className="h-4 w-4" />
            )}
            <span>
              {progressSaving
                ? "Saving..."
                : lesson?.completed
                  ? "Completed"
                  : "Mark as Completed"}
            </span>
          </button>
        )}
      </div>

      <AlertBanner
        variant="success"
        message={statusMessage}
        onDismiss={() => setStatusMessage("")}
      />
      <AlertBanner
        variant="error"
        message={error}
        onDismiss={() => setError("")}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Lesson Panel */}
        <div className="space-y-6 lg:col-span-2">
          <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
            <div className="space-y-2 border-b border-slate-100 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-indigo-600">
                  Lesson {lesson?.order}
                </span>
                <Badge value={lesson?.contentType} />
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Clock className="h-3.5 w-3.5" />
                  {lesson?.durationMinutes ?? 0} min
                </span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                {lesson?.title}
              </h2>
            </div>

            {videoInfo && (
              <div className="space-y-2">
                {videoInfo.kind === "iframe" && (
                  <div className="aspect-video w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
                    <iframe
                      src={videoInfo.src}
                      title={lesson?.title}
                      className="h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                )}

                {videoInfo.kind === "video" && (
                  <video
                    src={videoInfo.src}
                    controls
                    className="aspect-video w-full rounded-xl border border-slate-200 bg-black"
                  />
                )}

                {videoInfo.kind === "link" && (
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <span className="text-sm font-medium text-slate-700">
                      External Video Resource
                    </span>
                    <a
                      href={videoInfo.src}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <span>Watch Video</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>
            )}

            {lesson?.textContent && (
              <div className="prose prose-slate max-w-none">
                <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                  {lesson.textContent}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-100 pt-4">
              {navigation.prevLessonId ? (
                <Link
                  to={`/courses/${courseId}/lessons/${navigation.prevLessonId}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Previous Lesson</span>
                </Link>
              ) : (
                <span />
              )}

              {navigation.nextLessonId && (
                <Link
                  to={`/courses/${courseId}/lessons/${navigation.nextLessonId}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <span>Next Lesson</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </article>
        </div>

        {/* Course Syllabus Sidebar */}
        <aside className="space-y-4">
          {isStudent && enrollment && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-slate-900">
                  Course Progress
                </span>
                <span className="font-bold text-indigo-600">
                  {enrollment.progressPercent}%
                </span>
              </div>
              <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${enrollment.progressPercent}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {enrollment.completedLessonsCount} of{" "}
                {enrollment.totalLessonsCount} lessons completed
              </p>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Course Syllabus
              </h3>
            </div>
            <ul className="divide-y divide-slate-100">
              {syllabus.map((item) => {
                const isCurrent = item._id === lesson?._id;
                return (
                  <li key={item._id}>
                    <Link
                      to={`/courses/${courseId}/lessons/${item._id}`}
                      className={`flex items-start gap-3 px-5 py-3.5 text-sm transition ${
                        isCurrent
                          ? "bg-indigo-50 text-indigo-900"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="mt-0.5 shrink-0">
                        {item.completed ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <Circle className="h-4 w-4 text-slate-300" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="font-medium leading-snug">
                          {item.order}. {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {item.contentType} • {item.durationMinutes} min
                        </p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default LessonViewer;
