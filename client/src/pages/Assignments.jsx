import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { FileText, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { getErrorMessage } from "../api/axios";
import { assignmentsApi, coursesApi } from "../api/resources";
import { useAuth } from "../context/AuthContext";
import AlertBanner from "../components/AlertBanner";
import AssignmentFormModal from "../components/AssignmentFormModal";
import Badge from "../components/Badge";
import ConfirmModal from "../components/ConfirmModal";
import LoadingSpinner from "../components/LoadingSpinner";
import Pagination from "../components/Pagination";
import SubmissionModal from "../components/SubmissionModal";
import { formatDate } from "../utils/formatters";

const PAGE_SIZE = 10;

const Assignments = () => {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const canManage = user?.role === "instructor" || user?.role === "admin";

  const [assignments, setAssignments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [page, setPage] = useState(1);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [deletingAssignment, setDeletingAssignment] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [submittingAssignment, setSubmittingAssignment] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const reloadAssignments = () => setRefreshKey((prev) => prev + 1);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    coursesApi
      .list(
        isStudent ? { enrolledOnly: "true", limit: 100 } : { limit: 100 },
        { signal: controller.signal }
      )
      .then((res) => {
        if (active) setCourses(res.courses || []);
      })
      .catch(() => {});

    return () => {
      active = false;
      controller.abort();
    };
  }, [isStudent]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = { page, limit: PAGE_SIZE };
        if (search.trim()) params.search = search.trim();
        if (courseFilter) params.courseId = courseFilter;

        const data = await assignmentsApi.list(params, {
          signal: controller.signal,
        });
        if (active) {
          setError("");
          setAssignments(data.assignments || []);
          setPagination(data.pagination || null);
        }
      } catch (err) {
        if (active && !axios.isCancel(err)) {
          setError(getErrorMessage(err, "Failed to load assignments"));
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, courseFilter, page, refreshKey]);

  const handleConfirmDelete = async () => {
    if (!deletingAssignment) return;
    setDeleteLoading(true);
    try {
      await assignmentsApi.remove(deletingAssignment._id);
      setDeletingAssignment(null);
      setSuccessMessage("Assignment deleted successfully.");
      reloadAssignments();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete assignment"));
      setDeletingAssignment(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <AlertBanner
        variant="success"
        message={successMessage}
        onDismiss={() => setSuccessMessage("")}
      />
      {error && (
        <AlertBanner
          variant="error"
          message={error}
          onDismiss={() => setError("")}
          onRetry={reloadAssignments}
        />
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="assignment-search"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search assignments..."
              aria-label="Search assignments"
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <select
            id="assignment-course-filter"
            aria-label="Filter by course"
            value={courseFilter}
            onChange={(e) => {
              setCourseFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Courses</option>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>

        {canManage && (
          <button
            type="button"
            disabled={courses.length === 0}
            onClick={() => {
              setEditingAssignment(null);
              setFormModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>New Assignment</span>
          </button>
        )}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading assignments..." />
      ) : assignments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            No assignments found
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {isStudent
              ? "Enroll in a course with assignments or adjust your filters."
              : "Create an assignment inside one of your courses."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {assignments.map((assignment) => (
            <div
              key={assignment._id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/courses/${assignment.course?._id}`}
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    {assignment.course?.title}
                  </Link>
                  {!assignment.isPublished && <Badge value="Draft" />}
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {assignment.title}
                </h3>
                <p className="text-sm text-slate-600">
                  {assignment.description}
                </p>
                <p className="text-xs text-slate-500">
                  Max Marks: {assignment.maxMarks} • Due{" "}
                  {formatDate(assignment.dueDate)}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                {isStudent && (
                  <>
                    {assignment.mySubmission ? (
                      <Badge
                        value={assignment.mySubmission.status}
                        label={
                          assignment.mySubmission.status === "Graded"
                            ? `${assignment.mySubmission.marks}/${assignment.maxMarks}`
                            : assignment.mySubmission.status
                        }
                      />
                    ) : (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                        Not Submitted
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setSubmittingAssignment(assignment)}
                      className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      {assignment.mySubmission?.status === "Graded"
                        ? "View Feedback"
                        : assignment.mySubmission
                          ? "Update"
                          : "Submit"}
                    </button>
                  </>
                )}

                {canManage && (
                  <>
                    <span className="rounded-lg bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
                      {assignment.submissionStats?.pending ?? 0} pending •{" "}
                      {assignment.submissionStats?.graded ?? 0} graded
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAssignment(assignment);
                        setFormModalOpen(true);
                      }}
                      className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                      aria-label={`Edit ${assignment.title}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingAssignment(assignment)}
                      className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                      aria-label={`Delete ${assignment.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Pagination
        pagination={pagination}
        onPageChange={(nextPage) => setPage(nextPage)}
        loading={loading}
      />

      <AssignmentFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        courses={courses}
        assignment={editingAssignment}
        onSaved={() => {
          setSuccessMessage(
            editingAssignment
              ? "Assignment updated successfully."
              : "Assignment created successfully."
          );
          reloadAssignments();
        }}
      />

      <SubmissionModal
        isOpen={Boolean(submittingAssignment)}
        onClose={() => setSubmittingAssignment(null)}
        assignment={submittingAssignment}
        onSubmitted={() => {
          setSuccessMessage("Assignment submitted successfully.");
          reloadAssignments();
        }}
      />

      <ConfirmModal
        isOpen={Boolean(deletingAssignment)}
        onClose={() => setDeletingAssignment(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteLoading}
        title="Delete Assignment"
        message={`Delete "${deletingAssignment?.title}" and all associated student submissions?`}
      />
    </div>
  );
};

export default Assignments;
