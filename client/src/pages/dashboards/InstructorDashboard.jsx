import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  FileText,
  Layers,
  Plus,
  Users,
} from "lucide-react";
import Badge from "../../components/Badge";
import { formatDate } from "../../utils/formatters";

const InstructorDashboard = ({ user, dashboard, onCreateCourse }) => {
  const stats = dashboard?.stats || {};
  const recentCourses = dashboard?.recentCourses || [];
  const pendingEvaluations = dashboard?.pendingEvaluations || [];

  const statCards = [
    {
      label: "My Courses",
      value: stats.totalCourses ?? 0,
      icon: BookOpen,
      iconBg: "bg-indigo-50 text-indigo-600",
      to: "/courses",
    },
    {
      label: "Published Courses",
      value: stats.publishedCourses ?? 0,
      icon: Layers,
      iconBg: "bg-emerald-50 text-emerald-600",
      to: "/courses",
    },
    {
      label: "Total Lessons",
      value: stats.totalLessons ?? 0,
      icon: FileText,
      iconBg: "bg-sky-50 text-sky-600",
      to: "/courses",
    },
    {
      label: "Unique Students",
      value: stats.uniqueStudentsCount ?? 0,
      icon: Users,
      iconBg: "bg-violet-50 text-violet-600",
      to: "/courses",
    },
    {
      label: "Pending Grading",
      value: stats.pendingSubmissions ?? 0,
      icon: ClipboardCheck,
      iconBg: "bg-amber-50 text-amber-600",
      to: "/submissions",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Instructor Studio — {user?.name}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Manage courses, publish lessons, track enrollments, and grade submissions.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateCourse}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          <span>New Course</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-200 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">
                  {card.label}
                </span>
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-lg ${card.iconBg}`}
                >
                  <Icon className="h-4.5 w-4.5" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900">
                {card.value}
              </p>
            </Link>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Average Student Progress Across Courses
            </h3>
            <p className="mt-0.5 text-sm text-slate-500">
              {stats.totalEnrollments ?? 0} total enrollments (
              {stats.completedEnrollments ?? 0} completed) •{" "}
              {stats.gradedSubmissions ?? 0} submissions graded
            </p>
          </div>
          <span className="text-2xl font-bold text-indigo-600">
            {stats.averageStudentProgress ?? 0}%
          </span>
        </div>
        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all duration-300"
            style={{ width: `${stats.averageStudentProgress ?? 0}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h3 className="text-base font-semibold text-slate-900">
              Recent Courses
            </h3>
            <Link
              to="/courses"
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              <span>Manage all</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {recentCourses.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm text-slate-500">
                No courses yet. Create your first course to add lessons and assignments.
              </p>
              <button
                type="button"
                onClick={onCreateCourse}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-4 w-4" />
                <span>Create Course</span>
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentCourses.map((course) => (
                <li key={course._id}>
                  <Link
                    to={`/courses/${course._id}`}
                    className="flex items-center justify-between gap-4 px-6 py-4 transition hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {course.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {course.lessonsCount ?? 0} lessons •{" "}
                        {course.enrollmentsCount ?? 0} students •{" "}
                        {course.assignmentsCount ?? 0} assignments
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge value={course.level} />
                      <Badge value={course.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h3 className="text-base font-semibold text-slate-900">
              Pending Evaluations
            </h3>
            <Link
              to="/submissions"
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              <span>Review queue</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {pendingEvaluations.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm text-slate-500">
                All student submissions have been evaluated.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pendingEvaluations.map((item) => (
                <li
                  key={item._id}
                  className="flex items-center justify-between gap-4 px-6 py-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {item.student?.name} — {item.assignment?.title}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {item.course?.title} • Submitted{" "}
                      {formatDate(item.submittedAt)}
                    </p>
                  </div>
                  <Link
                    to="/submissions"
                    className="shrink-0 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    Grade
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};

export default InstructorDashboard;
