import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import {
  BookOpen,
  Clock,
  GraduationCap,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { getErrorMessage } from "../api/axios";
import { coursesApi, enrollmentsApi } from "../api/resources";
import { useAuth } from "../context/AuthContext";
import AlertBanner from "../components/AlertBanner";
import Badge from "../components/Badge";
import ConfirmModal from "../components/ConfirmModal";
import CourseFormModal from "../components/CourseFormModal";
import LoadingSpinner from "../components/LoadingSpinner";
import Pagination from "../components/Pagination";
import {
  COURSE_CATEGORIES,
  COURSE_LEVELS,
  COURSE_STATUSES,
} from "../utils/formatters";

const COURSES_PAGE_SIZE = 9;
const COURSE_SORT_OPTIONS = [
  { value: "createdAt:desc", label: "Newest first" },
  { value: "createdAt:asc", label: "Oldest first" },
  { value: "title:asc", label: "Title (A–Z)" },
  { value: "estimatedHours:asc", label: "Hours (shortest)" },
  { value: "estimatedHours:desc", label: "Hours (longest)" },
];

const Courses = () => {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const isInstructor = user?.role === "instructor";
  const isAdmin = user?.role === "admin";

  const [courses, setCourses] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [levelFilter, setLevelFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [viewMode, setViewMode] = useState(
    isInstructor ? "mine" : isStudent ? "all" : "all"
  );
  const [sortOption, setSortOption] = useState("createdAt:desc");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [deletingCourse, setDeletingCourse] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [enrollingId, setEnrollingId] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const reloadCourses = () => setRefreshKey((prev) => prev + 1);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const [sortBy, sortOrder] = sortOption.split(":");
        const params = {
          page,
          limit: COURSES_PAGE_SIZE,
          sortBy,
          sortOrder,
        };
        if (search.trim()) params.search = search.trim();
        if (categoryFilter) params.category = categoryFilter;
        if (levelFilter) params.level = levelFilter;

        if (isStudent && viewMode === "enrolled") {
          params.enrolledOnly = "true";
        } else if (isInstructor) {
          params.scope = viewMode === "catalog" ? "catalog" : "mine";
          if (viewMode === "mine" && statusFilter) {
            params.status = statusFilter;
          }
        } else if (isAdmin && statusFilter) {
          params.status = statusFilter;
        }

        const data = await coursesApi.list(params, {
          signal: controller.signal,
        });
        if (active) {
          setError("");
          setCourses(data.courses || []);
          setPagination(data.pagination || null);
        }
      } catch (err) {
        if (active && !axios.isCancel(err)) {
          setError(getErrorMessage(err, "Failed to load courses"));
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
  }, [
    search,
    categoryFilter,
    levelFilter,
    statusFilter,
    viewMode,
    sortOption,
    page,
    refreshKey,
    isStudent,
    isInstructor,
    isAdmin,
  ]);

  const handleEnroll = async (course) => {
    setEnrollingId(course._id);
    setError("");
    try {
      await enrollmentsApi.enroll(course._id);
      setSuccessMessage(`Enrolled in "${course.title}" successfully.`);
      reloadCourses();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to enroll in course"));
    } finally {
      setEnrollingId("");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingCourse) return;
    setDeleteLoading(true);
    try {
      const targetTitle = deletingCourse.title;
      await coursesApi.remove(deletingCourse._id);
      setDeletingCourse(null);
      setSuccessMessage(`Course "${targetTitle}" deleted successfully.`);
      if (courses.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        reloadCourses();
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete course"));
      setDeletingCourse(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const resetFilters = () => {
    setSearch("");
    setCategoryFilter("");
    setLevelFilter("");
    setStatusFilter("");
    setSortOption("createdAt:desc");
    setPage(1);
  };

  const hasFilters = Boolean(
    search.trim() || categoryFilter || levelFilter || statusFilter
  );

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
          onRetry={reloadCourses}
        />
      )}

      {/* Role Tabs + Create Button */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          {isStudent && (
            <>
              <button
                type="button"
                onClick={() => {
                  setViewMode("all");
                  setPage(1);
                }}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                  viewMode === "all"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                All Published Courses
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode("enrolled");
                  setPage(1);
                }}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                  viewMode === "enrolled"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                My Enrolled Courses
              </button>
            </>
          )}

          {isInstructor && (
            <>
              <button
                type="button"
                onClick={() => {
                  setViewMode("mine");
                  setPage(1);
                }}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                  viewMode === "mine"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                My Courses
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode("catalog");
                  setStatusFilter("");
                  setPage(1);
                }}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                  viewMode === "catalog"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Published Catalog
              </button>
            </>
          )}

          {isAdmin && (
            <span className="px-3 py-1.5 text-sm font-semibold text-slate-700">
              Platform Course Directory
            </span>
          )}
        </div>

        {(isInstructor || isAdmin) && (
          <button
            type="button"
            onClick={() => {
              setEditingCourse(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            <span>New Course</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:flex-wrap lg:items-center">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="course-search"
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search courses by title or description..."
            aria-label="Search courses"
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>

        <select
          id="course-category-filter"
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Categories</option>
          {COURSE_CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        <select
          id="course-level-filter"
          aria-label="Filter by level"
          value={levelFilter}
          onChange={(e) => {
            setLevelFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Levels</option>
          {COURSE_LEVELS.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        {(isAdmin || (isInstructor && viewMode === "mine")) && (
          <select
            id="course-status-filter"
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Statuses</option>
            {COURSE_STATUSES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        )}

        <select
          id="course-sort"
          aria-label="Sort courses"
          value={sortOption}
          onChange={(e) => {
            setSortOption(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          {COURSE_SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {hasFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Reset
          </button>
        )}
      </div>

      {/* Course Grid */}
      {loading ? (
        <LoadingSpinner label="Loading courses..." />
      ) : courses.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            No courses found
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {hasFilters
              ? "Try adjusting your search or filter selections."
              : isStudent && viewMode === "enrolled"
                ? "Enroll in a published course from the catalog to start learning."
                : "Create your first course to start adding lessons and assignments."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {courses.map((course) => {
            const canManage =
              isAdmin ||
              (isInstructor &&
                course.instructor?._id === user?.id);

            return (
              <article
                key={course._id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-200 hover:shadow-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-indigo-600">
                      {course.category}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Badge value={course.level} />
                      <Badge value={course.status} />
                    </div>
                  </div>

                  <Link
                    to={`/courses/${course._id}`}
                    className="mt-3 block text-base font-bold text-slate-900 hover:text-indigo-600"
                  >
                    {course.title}
                  </Link>

                  <p className="mt-2 line-clamp-3 text-sm text-slate-600">
                    {course.description}
                  </p>
                </div>

                <div className="mt-5 space-y-4">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <GraduationCap className="h-3.5 w-3.5" />
                      {course.instructor?.name || "Instructor"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Layers className="h-3.5 w-3.5" />
                      {course.lessonsCount ?? 0} lessons
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {course.enrollmentsCount ?? 0} enrolled
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {course.estimatedHours ?? 0}h
                    </span>
                  </div>

                  {isStudent && course.isEnrolled && (
                    <div className="rounded-lg bg-slate-50 p-2.5">
                      <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-700">
                        <span>Course Progress</span>
                        <span>{course.myEnrollment?.progressPercent ?? 0}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{
                            width: `${course.myEnrollment?.progressPercent ?? 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <Link
                      to={`/courses/${course._id}`}
                      className="inline-flex items-center justify-center rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      {isStudent && course.isEnrolled
                        ? "Continue Learning"
                        : "View Details"}
                    </Link>

                    {isStudent && !course.isEnrolled && (
                      <button
                        type="button"
                        disabled={enrollingId === course._id}
                        onClick={() => handleEnroll(course)}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {enrollingId === course._id ? "Enrolling..." : "Enroll"}
                      </button>
                    )}

                    {canManage && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCourse(course);
                            setModalOpen(true);
                          }}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                          aria-label={`Edit ${course.title}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingCourse(course)}
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          aria-label={`Delete ${course.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Pagination
        pagination={pagination}
        onPageChange={(nextPage) => setPage(nextPage)}
        loading={loading}
      />

      <CourseFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        course={editingCourse}
        onSaved={(saved) => {
          setSuccessMessage(
            editingCourse
              ? `Course "${saved.title}" updated successfully.`
              : `Course "${saved.title}" created successfully.`
          );
          reloadCourses();
        }}
      />

      <ConfirmModal
        isOpen={Boolean(deletingCourse)}
        onClose={() => setDeletingCourse(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteLoading}
        title="Delete Course"
        message={`Deleting "${deletingCourse?.title}" will permanently remove all its lessons, student enrollments, progress records, assignments, and submissions.`}
      />
    </div>
  );
};

export default Courses;
