import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Courses from "../pages/Courses";
import LessonViewer from "../pages/LessonViewer";
import Submissions from "../pages/Submissions";
import AdminUsers from "../pages/AdminUsers";

const mockAuth = {
  user: { id: "u1", name: "Alex Student", role: "student" },
};

const mockCoursesApi = {
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
};

const mockEnrollmentsApi = {
  enroll: vi.fn(),
};

const mockLessonsApi = {
  getById: vi.fn(),
  updateProgress: vi.fn(),
};

const mockSubmissionsApi = {
  list: vi.fn(),
  evaluate: vi.fn(),
};

const mockAdminApi = {
  listUsers: vi.fn(),
};

vi.mock("../context/AuthContext", () => ({
  useAuth: () => mockAuth,
}));

vi.mock("../api/resources", () => ({
  coursesApi: {
    list: (...args) => mockCoursesApi.list(...args),
    create: (...args) => mockCoursesApi.create(...args),
    update: (...args) => mockCoursesApi.update(...args),
    remove: (...args) => mockCoursesApi.remove(...args),
  },
  enrollmentsApi: {
    enroll: (...args) => mockEnrollmentsApi.enroll(...args),
  },
  lessonsApi: {
    getById: (...args) => mockLessonsApi.getById(...args),
    updateProgress: (...args) => mockLessonsApi.updateProgress(...args),
  },
  submissionsApi: {
    list: (...args) => mockSubmissionsApi.list(...args),
    evaluate: (...args) => mockSubmissionsApi.evaluate(...args),
  },
  adminApi: {
    listUsers: (...args) => mockAdminApi.listUsers(...args),
  },
}));

describe("Core LMS user journeys", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.user = { id: "u1", name: "Alex Student", role: "student" };
  });

  it("renders Courses catalog, triggers pagination, and enrolls a student", async () => {
    const user = userEvent.setup();
    mockCoursesApi.list.mockResolvedValue({
      courses: [
        {
          _id: "c1",
          title: "React 19 Fundamentals",
          description: "Build modern interfaces with React 19.",
          category: "Web Development",
          level: "Beginner",
          status: "Published",
          lessonsCount: 5,
          enrollmentsCount: 12,
          estimatedHours: 8,
          isEnrolled: false,
          instructor: { _id: "i1", name: "Prof. Ada" },
        },
      ],
      pagination: {
        page: 1,
        limit: 9,
        total: 12,
        totalPages: 2,
        hasNextPage: true,
        hasPrevPage: false,
      },
    });
    mockEnrollmentsApi.enroll.mockResolvedValueOnce({
      enrollment: { _id: "e1", progressPercent: 0 },
    });

    render(
      <MemoryRouter>
        <Courses />
      </MemoryRouter>
    );

    expect(
      await screen.findByText("React 19 Fundamentals")
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Enroll" }));
    await waitFor(() => {
      expect(mockEnrollmentsApi.enroll).toHaveBeenCalledWith("c1");
    });

    await user.click(screen.getByRole("button", { name: /next page/i }));
    await waitFor(() => {
      expect(mockCoursesApi.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 }),
        expect.any(Object)
      );
    });
  });

  it("allows an instructor to create a new course via CourseFormModal", async () => {
    const user = userEvent.setup();
    mockAuth.user = { id: "i1", name: "Prof. Ada", role: "instructor" };
    mockCoursesApi.list.mockResolvedValue({
      courses: [],
      pagination: {
        page: 1,
        limit: 9,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
    mockCoursesApi.create.mockResolvedValueOnce({
      course: { _id: "c2", title: "Cloud Architecture 101" },
    });

    render(
      <MemoryRouter>
        <Courses />
      </MemoryRouter>
    );

    await screen.findByText("No courses found");
    await user.click(screen.getByRole("button", { name: /new course/i }));

    await user.type(
      screen.getByLabelText(/course title/i),
      "Cloud Architecture 101"
    );
    await user.type(
      screen.getByLabelText(/description/i),
      "Learn cloud deployment patterns and scalable service design."
    );
    await user.click(screen.getByRole("button", { name: /create course/i }));

    await waitFor(() => {
      expect(mockCoursesApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Cloud Architecture 101",
          status: "Draft",
        })
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      'Course "Cloud Architecture 101" created successfully.'
    );
  });

  it("renders LessonViewer and toggles lesson completion progress", async () => {
    const user = userEvent.setup();
    mockLessonsApi.getById.mockResolvedValueOnce({
      lesson: {
        _id: "l1",
        title: "Three-Tier MERN Architecture",
        contentType: "text",
        textContent: "Presentation, API, and database persistence layers.",
        durationMinutes: 15,
        order: 1,
        completed: false,
      },
      course: { _id: "c1", title: "Full-Stack MERN" },
      enrollment: {
        progressPercent: 0,
        completedLessonsCount: 0,
        totalLessonsCount: 2,
      },
      syllabus: [
        {
          _id: "l1",
          title: "Three-Tier MERN Architecture",
          contentType: "text",
          durationMinutes: 15,
          order: 1,
          completed: false,
        },
      ],
      navigation: { prevLessonId: null, nextLessonId: null },
    });
    mockLessonsApi.updateProgress.mockResolvedValueOnce({
      message: "Lesson marked as completed",
      enrollment: {
        progressPercent: 50,
        completedLessonsCount: 1,
        totalLessonsCount: 2,
      },
    });

    render(
      <MemoryRouter initialEntries={["/courses/c1/lessons/l1"]}>
        <Routes>
          <Route
            path="/courses/:courseId/lessons/:lessonId"
            element={<LessonViewer />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", { name: "Three-Tier MERN Architecture" })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /mark as completed/i })
    );

    await waitFor(() => {
      expect(mockLessonsApi.updateProgress).toHaveBeenCalledWith("l1", true);
    });
    expect(await screen.findByText("50%")).toBeInTheDocument();
  });

  it("allows instructor evaluation on Submissions and renders AdminUsers list", async () => {
    const user = userEvent.setup();
    mockAuth.user = { id: "i1", name: "Prof. Ada", role: "instructor" };
    mockSubmissionsApi.list.mockResolvedValue({
      submissions: [
        {
          _id: "sub1",
          status: "Submitted",
          content: "Submitted REST router solution.",
          submittedAt: "2026-12-20T00:00:00.000Z",
          assignment: { _id: "a1", title: "REST Lab", maxMarks: 100 },
          course: { _id: "c1", title: "Full-Stack MERN" },
          student: { _id: "s1", name: "Alex Student", email: "alex@example.com" },
        },
      ],
      pagination: {
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
    mockSubmissionsApi.evaluate.mockResolvedValueOnce({
      submission: { _id: "sub1", status: "Graded", marks: 95 },
    });

    const { unmount } = render(
      <MemoryRouter>
        <Submissions />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole("button", { name: "Evaluate" }));
    const marksInput = screen.getByLabelText(/marks/i);
    await user.clear(marksInput);
    await user.type(marksInput, "95");
    await user.type(
      screen.getByLabelText(/instructor feedback/i),
      "Great test coverage!"
    );
    await user.click(screen.getByRole("button", { name: /save evaluation/i }));

    await waitFor(() => {
      expect(mockSubmissionsApi.evaluate).toHaveBeenCalledWith("sub1", {
        marks: 95,
        status: "Graded",
        feedback: "Great test coverage!",
      });
    });
    unmount();

    mockAuth.user = { id: "adm1", name: "Admin User", role: "admin" };
    mockAdminApi.listUsers.mockResolvedValueOnce({
      users: [
        {
          id: "adm1",
          name: "Admin User",
          email: "admin@example.com",
          role: "admin",
          isActive: true,
          coursesCount: 0,
          enrollmentsCount: 0,
        },
      ],
      pagination: {
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });

    render(
      <MemoryRouter>
        <AdminUsers />
      </MemoryRouter>
    );

    expect(await screen.findByText("Admin User")).toBeInTheDocument();
  });
});
