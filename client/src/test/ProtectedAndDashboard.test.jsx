import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import GuestRoute from "../components/GuestRoute";
import ProtectedRoute from "../components/ProtectedRoute";
import RoleRoute from "../components/RoleRoute";
import Dashboard from "../pages/Dashboard";

const mockAuth = {
  user: null,
  loading: false,
  isAuthenticated: false,
};

const mockDashboardApi = {
  getStats: vi.fn(),
};

vi.mock("../context/AuthContext", () => ({
  useAuth: () => mockAuth,
}));

vi.mock("../api/resources", () => ({
  dashboardApi: {
    getStats: (...args) => mockDashboardApi.getStats(...args),
  },
  coursesApi: {
    create: vi.fn(),
    update: vi.fn(),
  },
}));

describe("Route guards and role dashboards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.user = null;
    mockAuth.loading = false;
    mockAuth.isAuthenticated = false;
  });

  it("shows loading spinner and redirects unauthenticated users on ProtectedRoute", () => {
    mockAuth.loading = true;
    const { rerender } = render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<div>Private Dashboard</div>} />
          </Route>
          <Route path="/login" element={<div>Login Screen</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Restoring your session...")).toBeInTheDocument();

    mockAuth.loading = false;
    mockAuth.isAuthenticated = false;
    rerender(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<div>Private Dashboard</div>} />
          </Route>
          <Route path="/login" element={<div>Login Screen</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Login Screen")).toBeInTheDocument();
  });

  it("redirects authenticated users away from GuestRoute and blocks non-admins on RoleRoute", () => {
    mockAuth.isAuthenticated = true;
    mockAuth.user = { id: "u1", name: "Student Sam", role: "student" };

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<div>Login Form</div>} />
          </Route>
          <Route element={<RoleRoute allowedRoles={["admin"]} />}>
            <Route path="/admin/users" element={<div>Admin Users</div>} />
          </Route>
          <Route path="/dashboard" element={<div>Authenticated Dashboard</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Authenticated Dashboard")).toBeInTheDocument();

    render(
      <MemoryRouter initialEntries={["/admin/users"]}>
        <Routes>
          <Route element={<RoleRoute allowedRoles={["admin"]} />}>
            <Route path="/admin/users" element={<div>Admin Users</div>} />
          </Route>
          <Route path="/dashboard" element={<div>Fallback Dashboard</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Fallback Dashboard")).toBeInTheDocument();
  });

  it("handles Dashboard loading error with Retry and renders live StudentDashboard stats", async () => {
    const user = userEvent.setup();
    mockAuth.isAuthenticated = true;
    mockAuth.user = { id: "s1", name: "Alex Student", role: "student" };

    mockDashboardApi.getStats
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce({
        role: "student",
        stats: {
          enrolledCourses: 2,
          completedCourses: 1,
          lessonsCompleted: 5,
          totalLessonsAcrossEnrollments: 6,
          pendingAssignments: 1,
          gradedSubmissions: 1,
          averageScorePercent: 94,
          averageProgress: 83,
        },
        recentEnrollments: [
          {
            _id: "e1",
            status: "Active",
            progressPercent: 67,
            completedLessonsCount: 2,
            totalLessonsCount: 3,
            course: {
              _id: "c1",
              title: "Full-Stack MERN Engineering",
              instructor: { name: "Prof. Marcus" },
            },
          },
        ],
        upcomingAssignments: [],
        recentGrades: [],
      });

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Network error");
    await user.click(screen.getByRole("button", { name: /retry/i }));

    expect(
      await screen.findByText("Welcome back, Alex Student")
    ).toBeInTheDocument();
    expect(screen.getByText("83%")).toBeInTheDocument();
    expect(screen.getByText("Full-Stack MERN Engineering")).toBeInTheDocument();
    expect(screen.getByText("94%")).toBeInTheDocument();
  });

  it("renders InstructorDashboard and AdminDashboard role-specific metrics", async () => {
    mockAuth.isAuthenticated = true;
    mockAuth.user = { id: "i1", name: "Prof. Ada", role: "instructor" };

    mockDashboardApi.getStats.mockResolvedValueOnce({
      role: "instructor",
      stats: {
        totalCourses: 3,
        publishedCourses: 2,
        totalLessons: 14,
        uniqueStudentsCount: 28,
        pendingSubmissions: 4,
        averageStudentProgress: 72,
      },
      recentCourses: [],
      pendingEvaluations: [],
    });

    const { unmount } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    expect(
      await screen.findByText("Instructor Studio — Prof. Ada")
    ).toBeInTheDocument();
    expect(screen.getByText("28")).toBeInTheDocument();
    expect(screen.getByText("72%")).toBeInTheDocument();
    unmount();

    mockAuth.user = { id: "a1", name: "Elena Admin", role: "admin" };
    mockDashboardApi.getStats.mockResolvedValueOnce({
      role: "admin",
      stats: {
        totalUsers: 45,
        studentsCount: 38,
        instructorsCount: 6,
        totalCourses: 12,
        totalEnrollments: 110,
        averageCourseCompletion: 68,
      },
      recentUsers: [],
      recentCourses: [],
    });

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    expect(
      await screen.findByText("Platform Administration — Elena Admin")
    ).toBeInTheDocument();
    expect(screen.getByText("45")).toBeInTheDocument();
    expect(screen.getByText("110")).toBeInTheDocument();
  });
});
