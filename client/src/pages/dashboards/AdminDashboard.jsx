import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  Layers,
  Users,
} from "lucide-react";
import Badge from "../../components/Badge";
import { formatRoleLabel } from "../../utils/formatters";

const AdminDashboard = ({ user, dashboard }) => {
  const stats = dashboard?.stats || {};
  const recentUsers = dashboard?.recentUsers || [];
  const recentCourses = dashboard?.recentCourses || [];

  const statCards = [
    {
      label: "Total Users",
      value: stats.totalUsers ?? 0,
      icon: Users,
      iconBg: "bg-indigo-50 text-indigo-600",
      to: "/admin/users",
    },
    {
      label: "Students",
      value: stats.studentsCount ?? 0,
      icon: GraduationCap,
      iconBg: "bg-sky-50 text-sky-600",
      to: "/admin/users",
    },
    {
      label: "Instructors",
      value: stats.instructorsCount ?? 0,
      icon: Layers,
      iconBg: "bg-violet-50 text-violet-600",
      to: "/admin/users",
    },
    {
      label: "Total Courses",
      value: stats.totalCourses ?? 0,
      icon: BookOpen,
      iconBg: "bg-emerald-50 text-emerald-600",
      to: "/courses",
    },
    {
      label: "Total Enrollments",
      value: stats.totalEnrollments ?? 0,
      icon: ClipboardCheck,
      iconBg: "bg-amber-50 text-amber-600",
      to: "/courses",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Platform Administration — {user?.name}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Monitor users, course catalog health, enrollments, and submissions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/admin/users"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            <Users className="h-4 w-4" />
            <span>Manage Users</span>
          </Link>
        </div>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Platform Course Completion Rate
              </h3>
              <p className="mt-0.5 text-sm text-slate-500">
                {stats.completedEnrollments ?? 0} of{" "}
                {stats.totalEnrollments ?? 0} enrollments completed across{" "}
                {stats.publishedCourses ?? 0} published courses
              </p>
            </div>
            <span className="text-2xl font-bold text-indigo-600">
              {stats.averageCourseCompletion ?? 0}%
            </span>
          </div>
          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${stats.averageCourseCompletion ?? 0}%` }}
            />
          </div>
          <div className="mt-4 flex flex-wrap gap-5 text-xs font-medium text-slate-600">
            <span>Active Users: {stats.activeUsersCount ?? 0}</span>
            <span>Published Courses: {stats.publishedCourses ?? 0}</span>
            <span>Draft Courses: {stats.draftCourses ?? 0}</span>
            <span>Total Lessons: {stats.totalLessons ?? 0}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h3 className="text-base font-semibold text-slate-900">
            Assessment Activity
          </h3>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Total Assignments</span>
              <span className="font-semibold text-slate-900">
                {stats.totalAssignments ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Total Submissions</span>
              <span className="font-semibold text-slate-900">
                {stats.totalSubmissions ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Pending Grading</span>
              <span className="font-semibold text-amber-600">
                {stats.pendingSubmissions ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Graded Submissions</span>
              <span className="font-semibold text-emerald-600">
                {stats.gradedSubmissions ?? 0}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h3 className="text-base font-semibold text-slate-900">
              Recent Users
            </h3>
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              <span>View all</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {recentUsers.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No users registered yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentUsers.map((account) => (
                <li
                  key={account.id}
                  className="flex items-center justify-between gap-4 px-6 py-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {account.name}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {account.email}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge
                      value={account.role}
                      label={formatRoleLabel(account.role)}
                    />
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        account.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {account.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h3 className="text-base font-semibold text-slate-900">
              Recent Courses
            </h3>
            <Link
              to="/courses"
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              <span>View all</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {recentCourses.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No courses created yet.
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
                      <p className="truncate text-xs text-slate-500">
                        {course.instructor?.name || "Instructor"} •{" "}
                        {course.enrollmentsCount ?? 0} enrolled
                      </p>
                    </div>
                    <Badge value={course.status} />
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

export default AdminDashboard;
