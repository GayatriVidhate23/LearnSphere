import { useEffect, useState } from "react";
import axios from "axios";
import { getErrorMessage } from "../api/axios";
import { dashboardApi } from "../api/resources";
import { useAuth } from "../context/AuthContext";
import AlertBanner from "../components/AlertBanner";
import CourseFormModal from "../components/CourseFormModal";
import LoadingSpinner from "../components/LoadingSpinner";
import AdminDashboard from "./dashboards/AdminDashboard";
import InstructorDashboard from "./dashboards/InstructorDashboard";
import StudentDashboard from "./dashboards/StudentDashboard";

const Dashboard = () => {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const reloadDashboard = () => {
    setError("");
    setLoading(true);
    setRefreshKey((prev) => prev + 1);
  };

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    dashboardApi
      .getStats({ signal: controller.signal })
      .then((data) => {
        if (active) {
          setError("");
          setDashboard(data);
        }
      })
      .catch((err) => {
        if (active && !axios.isCancel(err)) {
          setError(getErrorMessage(err, "Failed to load dashboard data"));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [refreshKey]);

  if (loading) {
    return <LoadingSpinner label="Loading dashboard..." />;
  }

  if (error) {
    return (
      <AlertBanner variant="error" message={error} onRetry={reloadDashboard} />
    );
  }

  const role = dashboard?.role || user?.role;

  return (
    <div className="space-y-6">
      <AlertBanner
        variant="success"
        message={successMessage}
        onDismiss={() => setSuccessMessage("")}
      />

      {role === "admin" ? (
        <AdminDashboard user={user} dashboard={dashboard} />
      ) : role === "instructor" ? (
        <InstructorDashboard
          user={user}
          dashboard={dashboard}
          onCreateCourse={() => setCourseModalOpen(true)}
        />
      ) : (
        <StudentDashboard user={user} dashboard={dashboard} />
      )}

      <CourseFormModal
        isOpen={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        onSaved={(course) => {
          setSuccessMessage(
            course?.title
              ? `Course "${course.title}" created successfully.`
              : "Course created successfully."
          );
          reloadDashboard();
        }}
      />
    </div>
  );
};

export default Dashboard;
