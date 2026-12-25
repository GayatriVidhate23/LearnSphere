import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  GraduationCap,
  Pencil,
  PlayCircle,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { getErrorMessage } from "../api/axios";
import {
  assignmentsApi,
  coursesApi,
  enrollmentsApi,
  lessonsApi,
} from "../api/resources";
import { useAuth } from "../context/AuthContext";
import AlertBanner from "../components/AlertBanner";
import AssignmentFormModal from "../components/AssignmentFormModal";
import Badge from "../components/Badge";
import ConfirmModal from "../components/ConfirmModal";
import CourseFormModal from "../components/CourseFormModal";
import LessonFormModal from "../components/LessonFormModal";
import LoadingSpinner from "../components/LoadingSpinner";
import SubmissionModal from "../components/SubmissionModal";
import { formatDate } from "../utils/formatters";

const CourseDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isStudent = user?.role === "student";

  const [course, setCourse] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [enrolledStudents, setEnrolledStudents] = useState([]);
  const [studentsLoaded, setStudentsLoaded] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [activeTab, setActiveTab] = useState("curriculum");

  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState(null);
  const [deletingLesson, setDeletingLesson] = useState(null);

  const [assignmentModalOpen, setAssignmentModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [deletingAssignment, setDeletingAssignment] = useState(null);
  const [submittingAssignment, setSubmittingAssignment] = useState(null);

  const [deleteCourseConfirm, setDeleteCourseConfirm] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const reloadCourse = () => setRefreshKey((prev) => prev + 1);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    coursesApi
      .getById(id, { signal: controller.signal })
      .then((data) => {
        if (active) {
          setError("");
          setCourse(data.course);
          setLessons(data.lessons || []);
          setAssignments(data.assignments || []);
          if (data.course?.canManage) {
            enrollmentsApi
              .listCourseStudents(id, { limit: 50 }, { signal: controller.signal })
              .then((roster) => {
                if (active) {
                  setEnrolledStudents(roster.students || []);
                  setStudentsLoaded(true);
                }
              })
              .catch(() => {});
          }
        }
      })
      .catch((err) => {
        if (active && !axios.isCancel(err)) {
          setError(getErrorMessage(err, "Failed to load course details"));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [id, refreshKey]);

  const handleEnroll = async () => {
    setActionLoading(true);
    setError("");
    try {
      await enrollmentsApi.enroll(course._id);
      setSuccessMessage(`Enrolled in "${course.title}" successfully.`);
      reloadCourse();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to enroll"));
    } finally {
      setActionLoading(false);
    }
  };

  const handleUnenroll = async () => {
    setActionLoading(true);
    setError("");
    try {
      await enrollmentsApi.unenroll(course._id);
      setSuccessMessage(`Unenrolled from "${course.title}".`);
      reloadCourse();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to unenroll"));
    } finally {
      setActionLoading(false);
    }
  };

  const handleMoveLesson = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= lessons.length) return;

    const nextLessons = [...lessons];
    const [moved] = nextLessons.splice(index, 1);
    nextLessons.splice(targetIndex, 0, moved);

    try {
      const data = await lessonsApi.reorder(
        course._id,
        nextLessons.map((item) => item._id)
      );
      setLessons(data.lessons || nextLessons);
      setSuccessMessage("Lesson sequence updated.");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to reorder lessons"));
    }
  };

  const handleDeleteLesson = async () => {
    if (!deletingLesson) return;
    setActionLoading(true);
    try {
      await lessonsApi.remove(deletingLesson._id);
      setDeletingLesson(null);
      setSuccessMessage("Lesson deleted successfully.");
      reloadCourse();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete lesson"));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteAssignment = async () => {
    if (!deletingAssignment) return;
    setActionLoading(true);
    try {
      await assignmentsApi.remove(deletingAssignment._id);
      setDeletingAssignment(null);
      setSuccessMessage("Assignment deleted successfully.");
      reloadCourse();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete assignment"));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteCourse = async () => {
    setActionLoading(true);
    try {
      await coursesApi.remove(course._id);
      navigate("/courses", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete course"));
      setDeleteCourseConfirm(false);
      setActionLoading(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading course details..." />;
  }

  if (error && !course) {
    return (
      <div className="space-y-4">
        <Link
          to="/courses"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Courses</span>
        </Link>
        <AlertBanner variant="error" message={error} onRetry={reloadCourse} />
      </div>
    );
  }

  const canManage = Boolean(course?.canManage);
  const isEnrolled = Boolean(course?.isEnrolled);
  const nextIncompleteLesson =
    lessons.find((l) => !l.completed) || lessons[0] || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/courses"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Courses</span>
        </Link>
      </div>

      <AlertBanner
        variant="success"
        message={successMessage}
        onDismiss={() => setSuccessMessage("")}
      />
      <AlertBanner
        variant="error"
        message={error}
        onDismiss={() => setError("")}
      />

      {/* Course Overview Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                {course?.category}
              </span>
              <Badge value={course?.level} />
              <Badge value={course?.status} />
            </div>

            <h2 className="text-2xl font-bold text-slate-900">
              {course?.title}
            </h2>

            <p className="max-w-3xl text-sm leading-relaxed text-slate-600">
              {course?.description}
            </p>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap className="h-4 w-4 text-slate-400" />
                Instructor: <strong className="text-slate-700">{course?.instructor?.name}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="h-4 w-4 text-slate-400" />
                {lessons.length} lessons
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-slate-400" />
                {course?.enrollmentsCount ?? 0} enrolled
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-slate-400" />
                {course?.estimatedHours ?? 0} hours
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            {isStudent && !isEnrolled && (
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleEnroll}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {actionLoading ? "Enrolling..." : "Enroll in Course"}
              </button>
            )}

            {isStudent && isEnrolled && (
              <>
                {nextIncompleteLesson && (
                  <Link
                    to={`/courses/${course._id}/lessons/${nextIncompleteLesson._id}`}
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
                  >
                    <PlayCircle className="h-4 w-4" />
                    <span>Continue Learning</span>
                  </Link>
                )}
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={handleUnenroll}
                  className="rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Unenroll
                </button>
              </>
            )}

            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => setCourseModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="h-4 w-4" />
                  <span>Edit Course</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteCourseConfirm(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Delete</span>
                </button>
              </>
            )}
          </div>
        </div>

        {isStudent && isEnrolled && course?.myEnrollment && (
          <div className="mt-6 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  Your Learning Progress
                </span>
                <Badge value={course.myEnrollment.status} />
              </div>
              <span className="text-sm font-bold text-indigo-700">
                {course.myEnrollment.completedLessonsCount} /{" "}
                {course.myEnrollment.totalLessonsCount} lessons (
                {course.myEnrollment.progressPercent}%)
              </span>
            </div>
            <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-white">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${course.myEnrollment.progressPercent}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "curriculum", label: `Curriculum (${lessons.length})` },
            { id: "assignments", label: `Assignments (${assignments.length})` },
            ...(canManage
              ? [
                  {
                    id: "students",
                    label: `Enrolled Students (${
                      studentsLoaded
                        ? enrolledStudents.length
                        : course?.enrollmentsCount ?? 0
                    })`,
                  },
                ]
              : []),
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                activeTab === tab.id
                  ? "bg-indigo-600 text-white"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {canManage && activeTab === "curriculum" && (
          <button
            type="button"
            onClick={() => {
              setEditingLesson(null);
              setLessonModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            <span>Add Lesson</span>
          </button>
        )}

        {canManage && activeTab === "assignments" && (
          <button
            type="button"
            onClick={() => {
              setEditingAssignment(null);
              setAssignmentModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            <span>Add Assignment</span>
          </button>
        )}
      </div>

      {/* Tab Content */}
      {activeTab === "curriculum" && (
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          {lessons.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm text-slate-500">
                No lessons added to this course yet.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {lessons.map((lesson, idx) => {
                const canOpenLesson = canManage || isEnrolled;
                return (
                  <li
                    key={lesson._id}
                    className="flex flex-col justify-between gap-4 px-6 py-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="mt-0.5 shrink-0">
                        {lesson.completed ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                        ) : (
                          <Circle className="h-5 w-5 text-slate-300" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-slate-400">
                            #{lesson.order}
                          </span>
                          <p className="text-sm font-semibold text-slate-900">
                            {lesson.title}
                          </p>
                          <Badge value={lesson.contentType} />
                          {!lesson.isPublished && <Badge value="Draft" />}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {lesson.durationMinutes} min
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {canOpenLesson ? (
                        <Link
                          to={`/courses/${course._id}/lessons/${lesson._id}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <PlayCircle className="h-3.5 w-3.5" />
                          <span>Open Lesson</span>
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-400">
                          Enroll to access
                        </span>
                      )}

                      {canManage && (
                        <>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveLesson(idx, -1)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                            aria-label={`Move ${lesson.title} up`}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === lessons.length - 1}
                            onClick={() => handleMoveLesson(idx, 1)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                            aria-label={`Move ${lesson.title} down`}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLesson(lesson);
                              setLessonModalOpen(true);
                            }}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                            aria-label={`Edit ${lesson.title}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingLesson(lesson)}
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                            aria-label={`Delete ${lesson.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {activeTab === "assignments" && (
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          {assignments.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <FileText className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-2 text-sm text-slate-500">
                No assignments created for this course yet.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {assignments.map((assignment) => (
                <li
                  key={assignment._id}
                  className="flex flex-col justify-between gap-4 px-6 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">
                        {assignment.title}
                      </p>
                      {!assignment.isPublished && <Badge value="Draft" />}
                    </div>
                    <p className="text-sm text-slate-600">
                      {assignment.description}
                    </p>
                    <p className="text-xs text-slate-500">
                      Max Marks: {assignment.maxMarks} • Due{" "}
                      {formatDate(assignment.dueDate)}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {isStudent && isEnrolled && (
                      <>
                        {assignment.mySubmission && (
                          <Badge
                            value={assignment.mySubmission.status}
                            label={
                              assignment.mySubmission.status === "Graded"
                                ? `${assignment.mySubmission.marks}/${assignment.maxMarks}`
                                : assignment.mySubmission.status
                            }
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => setSubmittingAssignment(assignment)}
                          className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                        >
                          {assignment.mySubmission?.status === "Graded"
                            ? "View Grade"
                            : assignment.mySubmission
                              ? "Update Submission"
                              : "Submit Work"}
                        </button>
                      </>
                    )}

                    {canManage && (
                      <>
                        <span className="text-xs text-slate-500">
                          {assignment.submissionStats?.total ?? 0} submissions
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAssignment(assignment);
                            setAssignmentModalOpen(true);
                          }}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                          aria-label={`Edit ${assignment.title}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingAssignment(assignment)}
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          aria-label={`Delete ${assignment.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {activeTab === "students" && canManage && (
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          {enrolledStudents.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              No students are currently enrolled in this course.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Student</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Progress</th>
                    <th className="px-6 py-3">Submissions</th>
                    <th className="px-6 py-3">Enrolled On</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {enrolledStudents.map((item) => (
                    <tr key={item._id}>
                      <td className="px-6 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {item.student?.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {item.student?.email}
                        </p>
                      </td>
                      <td className="px-6 py-3.5">
                        <Badge value={item.status} />
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-emerald-500"
                              style={{ width: `${item.progressPercent ?? 0}%` }}
                            />
                          </div>
                          <span className="text-xs font-semibold text-slate-700">
                            {item.completedLessonsCount}/{item.totalLessonsCount} (
                            {item.progressPercent}%)
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-600">
                        {item.submissionStats?.gradedSubmissions ?? 0} graded /{" "}
                        {item.submissionStats?.totalSubmissions ?? 0} total
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-500">
                        {formatDate(item.enrolledAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Modals */}
      <CourseFormModal
        isOpen={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        course={course}
        onSaved={() => {
          setSuccessMessage("Course updated successfully.");
          reloadCourse();
        }}
      />

      <LessonFormModal
        isOpen={lessonModalOpen}
        onClose={() => setLessonModalOpen(false)}
        courseId={course?._id}
        lesson={editingLesson}
        onSaved={() => {
          setSuccessMessage(
            editingLesson ? "Lesson updated successfully." : "Lesson added."
          );
          reloadCourse();
        }}
      />

      <AssignmentFormModal
        isOpen={assignmentModalOpen}
        onClose={() => setAssignmentModalOpen(false)}
        defaultCourseId={course?._id}
        assignment={editingAssignment}
        onSaved={() => {
          setSuccessMessage(
            editingAssignment
              ? "Assignment updated successfully."
              : "Assignment created."
          );
          reloadCourse();
        }}
      />

      <SubmissionModal
        isOpen={Boolean(submittingAssignment)}
        onClose={() => setSubmittingAssignment(null)}
        assignment={submittingAssignment}
        onSubmitted={() => {
          setSuccessMessage("Assignment submitted successfully.");
          reloadCourse();
        }}
      />

      <ConfirmModal
        isOpen={Boolean(deletingLesson)}
        onClose={() => setDeletingLesson(null)}
        onConfirm={handleDeleteLesson}
        loading={actionLoading}
        title="Delete Lesson"
        message={`Delete "${deletingLesson?.title}"? Student progress for this lesson will also be removed.`}
      />

      <ConfirmModal
        isOpen={Boolean(deletingAssignment)}
        onClose={() => setDeletingAssignment(null)}
        onConfirm={handleDeleteAssignment}
        loading={actionLoading}
        title="Delete Assignment"
        message={`Delete "${deletingAssignment?.title}" and all student submissions for it?`}
      />

      <ConfirmModal
        isOpen={deleteCourseConfirm}
        onClose={() => setDeleteCourseConfirm(false)}
        onConfirm={handleDeleteCourse}
        loading={actionLoading}
        title="Delete Course"
        message={`Delete "${course?.title}" permanently? All lessons, enrollments, assignments, and submissions will be deleted.`}
      />
    </div>
  );
};

export default CourseDetails;
