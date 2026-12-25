import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
} from "lucide-react";
import Badge from "../../components/Badge";
import { formatDate } from "../../utils/formatters";

const StudentDashboard = ({ user, dashboard }) => {
  const stats = dashboard?.stats || {};
  const recentEnrollments = dashboard?.recentEnrollments || [];
  const upcomingAssignments = dashboard?.upcomingAssignments || [];
  const recentGrades = dashboard?.recentGrades || [];

  const statCards = [
    {
      label: "Enrolled Courses",
      value: stats.enrolledCourses ?? 0,
      icon: BookOpen,
      iconBg: "bg-indigo-50 text-indigo-600",
      to: "/courses",
    },
    {
      label: "Completed Courses",
      value: stats.completedCourses ?? 0,
      icon: CheckCircle2,
      iconBg: "bg-emerald-50 text-emerald-600",
      to: "/courses",
    },
    {
      label: "Lessons Completed",
      value: `${stats.lessonsCompleted ?? 0}/${stats.totalLessonsAcrossEnrollments ?? 0}`,
      icon: Clock,
      iconBg: "bg-sky-50 text-sky-600",
      to: "/courses",
    },
    {
      label: "Pending Assignments",
      value: stats.pendingAssignments ?? 0,
      icon: FileText,
      iconBg: "bg-amber-50 text-amber-600",
      to: "/assignments",
    },
    {
      label: "Average Score",
      value: stats.gradedSubmissions ? `${stats.averageScorePercent ?? 0}%` : "—",
      icon: Award,
      iconBg: "bg-purple-50 text-purple-600",
      to: "/submissions",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Welcome back, {user?.name}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Track your active courses, completed lessons, and assignment feedback.
          </p>
        </div>
        <Link
          to="/courses"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
        >
          <BookOpen className="h-4 w-4" />
          <span>Browse Courses</span>
        </Link>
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
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Average Course Progress
            </h3>
            <p className="mt-0.5 text-sm text-slate-500">
              {stats.lessonsCompleted ?? 0} of{" "}
              {stats.totalLessonsAcrossEnrollments ?? 0} lessons completed across{" "}
              {stats.enrolledCourses ?? 0}{" "}
              {(stats.enrolledCourses ?? 0) === 1 ? "course" : "courses"}
            </p>
          </div>
          <span className="text-2xl font-bold text-indigo-600">
            {stats.averageProgress ?? 0}%
          </span>
        </div>

        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all duration-300"
            style={{ width: `${stats.averageProgress ?? 0}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h3 className="text-base font-semibold text-slate-900">
              My Enrolled Courses
            </h3>
            <Link
              to="/courses"
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              <span>Explore</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {recentEnrollments.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm text-slate-500">
                You are not enrolled in any courses yet. Browse the catalog to begin.
              </p>
              <Link
                to="/courses"
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Browse Catalog
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentEnrollments.map((enrollment) => (
                <li key={enrollment._id}>
                  <Link
                    to={`/courses/${enrollment.course?._id}`}
                    className="block px-6 py-4 transition hover:bg-slate-50"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {enrollment.course?.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {enrollment.course?.instructor?.name} •{" "}
                          {enrollment.completedLessonsCount}/
                          {enrollment.totalLessonsCount} lessons
                        </p>
                      </div>
                      <Badge value={enrollment.status} />
                    </div>
                    <div className="mt-2.5 flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${enrollment.progressPercent ?? 0}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-slate-700">
                        {enrollment.progressPercent ?? 0}%
                      </span>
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
              Assignments &amp; Grades
            </h3>
            <Link
              to="/assignments"
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              <span>View all</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {upcomingAssignments.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm text-slate-500">
                No assignments available yet across your enrolled courses.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcomingAssignments.map((assignment) => {
                const sub = assignment.mySubmission;
                return (
                  <li
                    key={assignment._id}
                    className="flex items-center justify-between gap-4 px-6 py-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {assignment.title}
                      </p>
                      <p className="mt-1 truncate text-xs text-slate-500">
                        {assignment.course?.title} • Due{" "}
                        {formatDate(assignment.dueDate)}
                      </p>
                    </div>
                    <div className="shrink-0">
                      {sub ? (
                        <Badge
                          value={sub.status}
                          label={
                            sub.status === "Graded"
                              ? `${sub.marks}/${assignment.maxMarks}`
                              : sub.status
                          }
                        />
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                          Not Submitted
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {recentGrades.length > 0 && (
            <div className="border-t border-slate-100 bg-slate-50/70 px-6 py-3">
              <Link
                to="/submissions"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                <span>
                  {recentGrades.length} recent{" "}
                  {recentGrades.length === 1 ? "evaluation" : "evaluations"} with
                  instructor feedback
                </span>
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default StudentDashboard;
