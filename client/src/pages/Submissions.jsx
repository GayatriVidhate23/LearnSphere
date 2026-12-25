import { useEffect, useState } from "react";
import axios from "axios";
import { ClipboardCheck, ExternalLink, Search } from "lucide-react";
import { getErrorMessage } from "../api/axios";
import { submissionsApi } from "../api/resources";
import { useAuth } from "../context/AuthContext";
import AlertBanner from "../components/AlertBanner";
import Badge from "../components/Badge";
import EvaluateSubmissionModal from "../components/EvaluateSubmissionModal";
import LoadingSpinner from "../components/LoadingSpinner";
import Pagination from "../components/Pagination";
import { formatDate, SUBMISSION_STATUSES } from "../utils/formatters";

const PAGE_SIZE = 10;

const Submissions = () => {
  const { user } = useAuth();
  const canEvaluate =
    user?.role === "instructor" || user?.role === "admin";

  const [submissions, setSubmissions] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [evaluatingSubmission, setEvaluatingSubmission] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const reloadSubmissions = () => setRefreshKey((prev) => prev + 1);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = { page, limit: PAGE_SIZE };
        if (search.trim()) params.search = search.trim();
        if (statusFilter) params.status = statusFilter;

        const data = await submissionsApi.list(params, {
          signal: controller.signal,
        });
        if (active) {
          setError("");
          setSubmissions(data.submissions || []);
          setPagination(data.pagination || null);
        }
      } catch (err) {
        if (active && !axios.isCancel(err)) {
          setError(getErrorMessage(err, "Failed to load submissions"));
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
  }, [search, statusFilter, page, refreshKey]);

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
          onRetry={reloadSubmissions}
        />
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="submission-search"
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search submission content or feedback..."
            aria-label="Search submissions"
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <select
          id="submission-status-filter"
          aria-label="Filter by submission status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Statuses</option>
          {SUBMISSION_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading submissions..." />
      ) : submissions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <ClipboardCheck className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            No submissions found
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {canEvaluate
              ? "Student assignment submissions for your courses will appear here."
              : "Submit an assignment to see your progress, marks, and feedback here."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {submissions.map((item) => (
            <article
              key={item._id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div>
                  <p className="text-xs font-semibold text-indigo-600">
                    {item.course?.title}
                  </p>
                  <h3 className="text-base font-bold text-slate-900">
                    {item.assignment?.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {canEvaluate && (
                      <>
                        Student: <strong>{item.student?.name}</strong> (
                        {item.student?.email}) •{" "}
                      </>
                    )}
                    Submitted {formatDate(item.submittedAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Badge value={item.status} />
                  {typeof item.marks === "number" && (
                    <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                      {item.marks} / {item.assignment?.maxMarks ?? 100}
                    </span>
                  )}
                  {canEvaluate && (
                    <button
                      type="button"
                      onClick={() => setEvaluatingSubmission(item)}
                      className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      {item.status === "Graded" ? "Update Grade" : "Evaluate"}
                    </button>
                  )}
                </div>
              </div>

              <p className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm whitespace-pre-wrap text-slate-700">
                {item.content}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                {item.submissionUrl ? (
                  <a
                    href={item.submissionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open Submission Link</span>
                  </a>
                ) : (
                  <span className="text-slate-400">No external link attached</span>
                )}

                {item.evaluatedAt && (
                  <span className="text-slate-500">
                    Evaluated {formatDate(item.evaluatedAt)}
                    {item.evaluatedBy?.name
                      ? ` by ${item.evaluatedBy.name}`
                      : ""}
                  </span>
                )}
              </div>

              {item.feedback && (
                <div className="rounded-lg border border-indigo-100 bg-indigo-50/70 p-3 text-sm text-indigo-950">
                  <span className="font-semibold">Instructor Feedback: </span>
                  {item.feedback}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <Pagination
        pagination={pagination}
        onPageChange={(nextPage) => setPage(nextPage)}
        loading={loading}
      />

      <EvaluateSubmissionModal
        isOpen={Boolean(evaluatingSubmission)}
        onClose={() => setEvaluatingSubmission(null)}
        submission={evaluatingSubmission}
        onEvaluated={() => {
          setSuccessMessage("Evaluation saved successfully.");
          reloadSubmissions();
        }}
      />
    </div>
  );
};

export default Submissions;
