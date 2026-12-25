import "dotenv/config";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import app, { createApp } from "../src/app.js";
import Assignment from "../src/models/Assignment.js";
import Course from "../src/models/Course.js";
import Enrollment from "../src/models/Enrollment.js";
import Lesson from "../src/models/Lesson.js";
import LessonProgress from "../src/models/LessonProgress.js";
import Submission from "../src/models/Submission.js";
import User from "../src/models/User.js";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET =
  process.env.JWT_SECRET || "learnsphere-test-secret-key-at-least-32-chars";

const CONFIGURED_TEST_URI =
  process.env.TEST_MONGODB_URI || process.env.MONGODB_URI;
const TEST_DB_NAME =
  process.env.TEST_MONGODB_DB_NAME || "learnsphere_automated_test";

const FORBIDDEN_DB_NAMES = new Set([
  "learnsphere",
  "devtrack",
  "prod",
  "production",
  "main",
  "admin",
  "local",
  "config",
]);

const assertSafeTestDatabase = () => {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("Refusing destructive test setup outside NODE_ENV=test");
  }

  if (
    !TEST_DB_NAME ||
    !TEST_DB_NAME.endsWith("_test") ||
    FORBIDDEN_DB_NAMES.has(TEST_DB_NAME.toLowerCase())
  ) {
    throw new Error(
      `Unsafe test database name "${TEST_DB_NAME}". Test database must end with "_test".`
    );
  }
};

const clearTestCollections = async () => {
  assertSafeTestDatabase();
  if (mongoose.connection.name !== TEST_DB_NAME) {
    throw new Error(
      `Safety stop: connected database "${mongoose.connection.name}" does not match "${TEST_DB_NAME}".`
    );
  }

  await Promise.all([
    User.deleteMany({}),
    Course.deleteMany({}),
    Lesson.deleteMany({}),
    Enrollment.deleteMany({}),
    LessonProgress.deleteMany({}),
    Assignment.deleteMany({}),
    Submission.deleteMany({}),
  ]);
};

let mongoMemoryServer;
let server;
let baseUrl;

let studentA;
let studentB;
let instructorA;
let instructorB;
let adminSession;
let adminId;

let publishedCourseId;
let draftCourseId;
let lessonOneId;
let lessonTwoId;
let assignmentId;
let submissionId;

const applySetCookies = (jar, response) => {
  const rawCookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [];

  for (const header of rawCookies) {
    const [pair, ...attrs] = header.split(";").map((part) => part.trim());
    const idx = pair.indexOf("=");
    if (idx <= 0) continue;
    const name = pair.slice(0, idx);
    const value = pair.slice(idx + 1);
    const isCleared =
      value === "" ||
      attrs.some(
        (attr) =>
          attr.toLowerCase() === "max-age=0" ||
          attr.toLowerCase().includes("1970")
      );
    if (isCleared) {
      jar.delete(name);
    } else {
      jar.set(name, value);
    }
  }
};

const createSessionClient = (targetBaseUrl = baseUrl) => {
  const jar = new Map();

  const request = async (
    path,
    {
      method = "GET",
      body,
      rawBody,
      headers: extraHeaders = {},
      useCsrf = true,
    } = {}
  ) => {
    const isMutating = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
    if (isMutating && useCsrf && !jar.has("learnsphere_csrf")) {
      const csrfRes = await fetch(`${targetBaseUrl}/auth/csrf-token`);
      applySetCookies(jar, csrfRes);
    }

    const headers = { "Content-Type": "application/json", ...extraHeaders };
    if (jar.size > 0) {
      headers.Cookie = [...jar.entries()]
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
    }
    if (
      isMutating &&
      useCsrf &&
      jar.has("learnsphere_csrf") &&
      !headers["X-CSRF-Token"]
    ) {
      headers["X-CSRF-Token"] = jar.get("learnsphere_csrf");
    }

    const payload =
      rawBody !== undefined
        ? rawBody
        : body !== undefined
          ? JSON.stringify(body)
          : undefined;

    const response = await fetch(`${targetBaseUrl}${path}`, {
      method,
      headers,
      body: payload,
    });

    applySetCookies(jar, response);
    const data = await response.json().catch(() => ({}));
    return {
      status: response.status,
      data,
      setCookies:
        typeof response.headers.getSetCookie === "function"
          ? response.headers.getSetCookie()
          : [],
    };
  };

  return {
    request,
    getCookie: (name) => jar.get(name),
  };
};

const apiRequest = async (path, options = {}) => {
  const client = createSessionClient();
  return client.request(path, options);
};

describe("LearnSphere API Integration Tests", () => {
  before(
    async () => {
      assertSafeTestDatabase();

      let connectionUri = CONFIGURED_TEST_URI;
      if (!connectionUri) {
        const { MongoMemoryServer } = await import("mongodb-memory-server");
        mongoMemoryServer = await MongoMemoryServer.create({
          instance: { launchTimeout: 60000 },
        });
        connectionUri = mongoMemoryServer.getUri();
      }

      await mongoose.connect(connectionUri, { dbName: TEST_DB_NAME });
      await clearTestCollections();

      await new Promise((resolve) => {
        server = app.listen(0, () => {
          const { port } = server.address();
          baseUrl = `http://127.0.0.1:${port}/api`;
          resolve();
        });
      });
    },
    { timeout: 120000 }
  );

  after(async () => {
    if (mongoose.connection.readyState === 1) {
      await clearTestCollections();
      await mongoose.disconnect();
    }

    if (mongoMemoryServer) {
      await mongoMemoryServer.stop();
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("returns welcome and healthy database status", async () => {
    const rootRes = await fetch(baseUrl.replace(/\/api$/, "/"));
    assert.equal(rootRes.status, 200);
    const rootJson = await rootRes.json();
    assert.match(rootJson.message, /LearnSphere/i);

    const res = await apiRequest("/health");
    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);
    assert.equal(res.data.database, "connected");
  });

  it("rejects unauthenticated and expired JWT requests across private routes", async () => {
    for (const path of [
      "/auth/me",
      "/dashboard",
      "/courses",
      "/enrollments/my",
      "/assignments",
      "/submissions",
      "/admin/users",
    ]) {
      const res = await apiRequest(path);
      assert.equal(res.status, 401, `Expected 401 on ${path}`);
    }

    const fakeUserId = new mongoose.Types.ObjectId().toString();
    const expiredToken = jwt.sign(
      { userId: fakeUserId, tokenVersion: 0, role: "student" },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const expiredRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Cookie: `learnsphere_token=${expiredToken}` },
    });
    assert.equal(expiredRes.status, 401);
  });

  it("registers students and instructors, blocks public admin signup, hides passwords/tokens, and sets HttpOnly cookies", async () => {
    const badSignup = await apiRequest("/auth/register", {
      method: "POST",
      body: { name: "A", email: "bad-email", password: "123" },
    });
    assert.equal(badSignup.status, 400);

    const adminSignupAttempt = await apiRequest("/auth/register", {
      method: "POST",
      body: {
        name: "Sneaky Admin",
        email: "sneaky@example.com",
        password: "Password123!",
        role: "admin",
      },
    });
    assert.equal(adminSignupAttempt.status, 400);

    studentA = createSessionClient();
    const regStudentA = await studentA.request("/auth/register", {
      method: "POST",
      body: {
        name: "Student Alice",
        email: "alice.student@example.com",
        password: "Password123!",
        role: "student",
      },
    });
    assert.equal(regStudentA.status, 201);
    assert.equal(regStudentA.data.token, undefined);
    assert.equal(regStudentA.data.user.password, undefined);
    assert.equal(regStudentA.data.user.role, "student");
    assert.ok(studentA.getCookie("learnsphere_token"));
    const authCookie = regStudentA.setCookies.find((c) =>
      c.startsWith("learnsphere_token=")
    );
    assert.ok(authCookie?.includes("HttpOnly"));

    const dupEmail = await apiRequest("/auth/register", {
      method: "POST",
      body: {
        name: "Duplicate Alice",
        email: "ALICE.STUDENT@example.com",
        password: "Password123!",
      },
    });
    assert.equal(dupEmail.status, 409);

    studentB = createSessionClient();
    const regStudentB = await studentB.request("/auth/register", {
      method: "POST",
      body: {
        name: "Student Bob",
        email: "bob.student@example.com",
        password: "Password123!",
      },
    });
    assert.equal(regStudentB.status, 201);

    instructorA = createSessionClient();
    const regInstructorA = await instructorA.request("/auth/register", {
      method: "POST",
      body: {
        name: "Prof. Ada",
        email: "ada.instructor@example.com",
        password: "Password123!",
        role: "instructor",
      },
    });
    assert.equal(regInstructorA.status, 201);
    assert.equal(regInstructorA.data.user.role, "instructor");

    instructorB = createSessionClient();
    const regInstructorB = await instructorB.request("/auth/register", {
      method: "POST",
      body: {
        name: "Prof. Grace",
        email: "grace.instructor@example.com",
        password: "Password123!",
        role: "instructor",
      },
    });
    assert.equal(regInstructorB.status, 201);

    // Verify dashboards operate cleanly on an empty database with zero courses/enrollments
    const emptyStudentDash = await studentA.request("/dashboard");
    assert.equal(emptyStudentDash.status, 200);
    assert.equal(emptyStudentDash.data.stats.enrolledCourses, 0);
    assert.equal(emptyStudentDash.data.stats.averageProgress, 0);
    assert.deepEqual(emptyStudentDash.data.recentEnrollments, []);

    const emptyInstructorDash = await instructorA.request("/dashboard");
    assert.equal(emptyInstructorDash.status, 200);
    assert.equal(emptyInstructorDash.data.stats.totalCourses, 0);
    assert.equal(emptyInstructorDash.data.stats.uniqueStudentsCount, 0);
  });

  it("enforces CSRF protection, rejects MongoDB operator payloads, and rejects malformed JSON", async () => {
    const missingCsrf = await instructorA.request("/courses", {
      method: "POST",
      useCsrf: false,
      body: {
        title: "No CSRF Course",
        description: "This request lacks a CSRF header.",
      },
    });
    assert.equal(missingCsrf.status, 403);

    const mismatchedCsrf = await instructorA.request("/courses", {
      method: "POST",
      headers: { "X-CSRF-Token": "0".repeat(64) },
      body: {
        title: "Wrong CSRF Course",
        description: "This request has an invalid CSRF header.",
      },
    });
    assert.equal(mismatchedCsrf.status, 403);

    const operatorInjection = await apiRequest("/auth/login", {
      method: "POST",
      body: { email: { $ne: "" }, password: "Password123!" },
    });
    assert.equal(operatorInjection.status, 400);

    const malformedJson = await instructorA.request("/courses", {
      method: "POST",
      rawBody: '{"title": "broken"',
    });
    assert.equal(malformedJson.status, 400);
  });

  it("supports login, profile update, and password rotation revoking prior JWTs", async () => {
    const wrongPass = await apiRequest("/auth/login", {
      method: "POST",
      body: { email: "alice.student@example.com", password: "WrongPassword!" },
    });
    assert.equal(wrongPass.status, 401);

    const badProfile = await studentA.request("/auth/profile", {
      method: "PUT",
      body: { name: "A" },
    });
    assert.equal(badProfile.status, 400);

    const profileRes = await studentA.request("/auth/profile", {
      method: "PUT",
      body: { name: "Alice Mercer", bio: "Passionate MERN learner" },
    });
    assert.equal(profileRes.status, 200);
    assert.equal(profileRes.data.user.name, "Alice Mercer");
    assert.equal(profileRes.data.user.bio, "Passionate MERN learner");

    const reuseRes = await studentA.request("/auth/password", {
      method: "PUT",
      body: { currentPassword: "Password123!", newPassword: "Password123!" },
    });
    assert.equal(reuseRes.status, 400);

    const wrongCurrent = await studentA.request("/auth/password", {
      method: "PUT",
      body: { currentPassword: "WrongPassword!", newPassword: "NewPassword456!" },
    });
    assert.equal(wrongCurrent.status, 401);

    const staleToken = studentA.getCookie("learnsphere_token");
    const changeRes = await studentA.request("/auth/password", {
      method: "PUT",
      body: { currentPassword: "Password123!", newPassword: "NewPassword456!" },
    });
    assert.equal(changeRes.status, 200);

    const staleCheck = await fetch(`${baseUrl}/auth/me`, {
      headers: { Cookie: `learnsphere_token=${staleToken}` },
    });
    assert.equal(staleCheck.status, 401);

    const freshCheck = await studentA.request("/auth/me");
    assert.equal(freshCheck.status, 200);
  });

  it("enforces role permissions on courses, supports course CRUD, pagination, sorting, and isolation", async () => {
    const studentCreateForbidden = await studentA.request("/courses", {
      method: "POST",
      body: {
        title: "Unauthorized Course",
        description: "Students cannot create courses.",
      },
    });
    assert.equal(studentCreateForbidden.status, 403);

    const unsafeThumbnail = await instructorA.request("/courses", {
      method: "POST",
      body: {
        title: "XSS Thumbnail Course",
        description: "Validating thumbnail protocol filtering.",
        thumbnail: "javascript:alert(1)",
      },
    });
    assert.equal(unsafeThumbnail.status, 400);

    const pubCourse = await instructorA.request("/courses", {
      method: "POST",
      body: {
        title: "React & Express Mastery (v2)",
        description: "Build secure full-stack web apps with React 19 and Express 5.",
        category: "Web Development",
        level: "Intermediate",
        status: "Published",
        estimatedHours: 20,
      },
    });
    assert.equal(pubCourse.status, 201);
    publishedCourseId = pubCourse.data.course._id;

    const draftCourse = await instructorA.request("/courses", {
      method: "POST",
      body: {
        title: "Alpha Draft Architecture",
        description: "Draft course that must remain hidden from students.",
        category: "Software Engineering",
        level: "Advanced",
        status: "Draft",
        estimatedHours: 10,
      },
    });
    assert.equal(draftCourse.status, 201);
    draftCourseId = draftCourse.data.course._id;

    // Instructor B cannot edit Instructor A's course
    const hijackEdit = await instructorB.request(
      `/courses/${publishedCourseId}`,
      {
        method: "PUT",
        body: { title: "Hijacked Title" },
      }
    );
    assert.equal(hijackEdit.status, 403);

    // Student cannot inspect draft course or request ?status=Draft
    assert.equal((await studentA.request(`/courses/${draftCourseId}`)).status, 404);
    assert.equal((await studentA.request("/courses?status=Draft")).status, 403);

    // Regex-escaped search works cleanly for "(v2)"
    const searchRes = await studentA.request("/courses?search=(v2)");
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.data.courses.length, 1);
    assert.equal(searchRes.data.courses[0]._id, publishedCourseId);

    // Pagination & sorting check for Instructor A (2 courses)
    const sortedPage1 = await instructorA.request(
      "/courses?page=1&limit=1&sortBy=title&sortOrder=asc"
    );
    assert.equal(sortedPage1.status, 200);
    assert.equal(sortedPage1.data.courses.length, 1);
    assert.equal(sortedPage1.data.courses[0].title, "Alpha Draft Architecture");
    assert.equal(sortedPage1.data.pagination.total, 2);
    assert.equal(sortedPage1.data.pagination.hasNextPage, true);

    assert.equal((await instructorA.request("/courses?page=0")).status, 400);
    assert.equal(
      (await instructorA.request("/courses?sortBy=__proto__")).status,
      400
    );
  });

  it("supports lesson creation (text, video, mixed), reordering, validation, and enrollment gating", async () => {
    const invalidLesson = await instructorA.request("/lessons", {
      method: "POST",
      body: {
        course: publishedCourseId,
        title: "Broken Video Lesson",
        contentType: "video",
        videoUrl: "javascript:alert(1)",
      },
    });
    assert.equal(invalidLesson.status, 400);

    const missingText = await instructorA.request("/lessons", {
      method: "POST",
      body: {
        course: publishedCourseId,
        title: "Empty Text Lesson",
        contentType: "text",
        textContent: "",
      },
    });
    assert.equal(missingText.status, 400);

    const l1 = await instructorA.request("/lessons", {
      method: "POST",
      body: {
        course: publishedCourseId,
        title: "Lesson 1: REST Architecture",
        contentType: "text",
        textContent: "Understanding three-tier REST design and modular Express routers.",
        durationMinutes: 15,
      },
    });
    assert.equal(l1.status, 201);
    lessonOneId = l1.data.lesson._id;

    const l2 = await instructorA.request("/lessons", {
      method: "POST",
      body: {
        course: publishedCourseId,
        title: "Lesson 2: Video Security Walkthrough",
        contentType: "mixed",
        textContent: "Securing cookies, CSRF headers, and RBAC routes.",
        videoUrl: "https://www.youtube.com/watch?v=7Q17ubqLfaM",
        durationMinutes: 20,
      },
    });
    assert.equal(l2.status, 201);
    lessonTwoId = l2.data.lesson._id;

    // Instructor B cannot add or reorder lessons on Instructor A's course
    const hijackLesson = await instructorB.request("/lessons", {
      method: "POST",
      body: {
        course: publishedCourseId,
        title: "Unauthorized Lesson",
        contentType: "text",
        textContent: "Blocked content",
      },
    });
    assert.equal(hijackLesson.status, 403);

    // Reorder lessons cleanly and restore
    const reordered = await instructorA.request(
      `/lessons/course/${publishedCourseId}/reorder`,
      {
        method: "PUT",
        body: { lessonIds: [lessonTwoId, lessonOneId] },
      }
    );
    assert.equal(reordered.status, 200);
    assert.equal(reordered.data.lessons[0]._id, lessonTwoId);
    assert.equal(reordered.data.lessons[0].order, 1);

    await instructorA.request(`/lessons/course/${publishedCourseId}/reorder`, {
      method: "PUT",
      body: { lessonIds: [lessonOneId, lessonTwoId] },
    });

    // Unenrolled Student A cannot access full lesson reader
    const gatedLesson = await studentA.request(`/lessons/${lessonOneId}`);
    assert.equal(gatedLesson.status, 403);
    const gatedList = await studentA.request(
      `/lessons/course/${publishedCourseId}`
    );
    assert.equal(gatedList.status, 403);
  });

  it("supports enrollment, duplicate guard, lesson completion, and live progress recalculation", async () => {
    const enrollDraft = await studentA.request("/enrollments", {
      method: "POST",
      body: { courseId: draftCourseId },
    });
    assert.equal(enrollDraft.status, 404);

    const enrolled = await studentA.request("/enrollments", {
      method: "POST",
      body: { courseId: publishedCourseId },
    });
    assert.equal(enrolled.status, 201);
    assert.equal(enrolled.data.enrollment.progressPercent, 0);
    assert.equal(enrolled.data.enrollment.totalLessonsCount, 2);

    const dupEnroll = await studentA.request("/enrollments", {
      method: "POST",
      body: { courseId: publishedCourseId },
    });
    assert.equal(dupEnroll.status, 409);

    // Access lesson reader now that Student A is enrolled
    const lessonView = await studentA.request(`/lessons/${lessonOneId}`);
    assert.equal(lessonView.status, 200);
    assert.equal(lessonView.data.navigation.nextLessonId, lessonTwoId);

    // Complete 1 of 2 lessons -> 50% Active
    const prog1 = await studentA.request(`/lessons/${lessonOneId}/progress`, {
      method: "POST",
      body: { completed: true },
    });
    assert.equal(prog1.status, 200);
    assert.equal(prog1.data.enrollment.progressPercent, 50);
    assert.equal(prog1.data.enrollment.status, "Active");

    // Complete 2 of 2 lessons -> 100% Completed
    const prog2 = await studentA.request(`/lessons/${lessonTwoId}/progress`, {
      method: "POST",
      body: { completed: true },
    });
    assert.equal(prog2.status, 200);
    assert.equal(prog2.data.enrollment.progressPercent, 100);
    assert.equal(prog2.data.enrollment.status, "Completed");

    // Uncomplete lesson 2 -> reverts cleanly to 50% Active, then complete again
    const revertProg = await studentA.request(`/lessons/${lessonTwoId}/progress`, {
      method: "POST",
      body: { completed: false },
    });
    assert.equal(revertProg.status, 200);
    assert.equal(revertProg.data.enrollment.progressPercent, 50);
    assert.equal(revertProg.data.enrollment.status, "Active");

    await studentA.request(`/lessons/${lessonTwoId}/progress`, {
      method: "POST",
      body: { completed: true },
    });

    // Instructor A can see Student A in course roster; Instructor B and Students cannot
    const roster = await instructorA.request(
      `/enrollments/course/${publishedCourseId}/students`
    );
    assert.equal(roster.status, 200);
    assert.equal(roster.data.students.length, 1);
    assert.equal(roster.data.students[0].progressPercent, 100);

    assert.equal(
      (
        await instructorB.request(
          `/enrollments/course/${publishedCourseId}/students`
        )
      ).status,
      403
    );
    assert.equal(
      (
        await studentA.request(
          `/enrollments/course/${publishedCourseId}/students`
        )
      ).status,
      403
    );
  });

  it("supports assignment creation, student submission, instructor evaluation, and strict boundaries", async () => {
    const badDateAssignment = await instructorA.request("/assignments", {
      method: "POST",
      body: {
        course: publishedCourseId,
        title: "Bad Date Assignment",
        description: "Testing calendar rollover rejection.",
        dueDate: "2026-02-30",
      },
    });
    assert.equal(badDateAssignment.status, 400);

    const createdAssign = await instructorA.request("/assignments", {
      method: "POST",
      body: {
        course: publishedCourseId,
        title: "Build Role-Protected API",
        description: "Submit your architecture notes and endpoint breakdown.",
        instructions: "Include middleware flow and link to repo.",
        dueDate: "2026-12-31",
        maxMarks: 100,
      },
    });
    assert.equal(createdAssign.status, 201);
    assignmentId = createdAssign.data.assignment._id;

    // Unenrolled Student B cannot view or submit assignment
    assert.equal(
      (await studentB.request(`/assignments/${assignmentId}`)).status,
      403
    );
    const unenrolledSubmit = await studentB.request("/submissions", {
      method: "POST",
      body: {
        assignmentId,
        content: "Attempting submission without enrollment.",
      },
    });
    assert.equal(unenrolledSubmit.status, 403);

    // Enrolled Student A submits work
    const submitRes = await studentA.request("/submissions", {
      method: "POST",
      body: {
        assignmentId,
        content: "Implemented JWT cookies, CSRF protection, and Zod schemas.",
        submissionUrl: "https://github.com/example/learnsphere-lab",
      },
    });
    assert.equal(submitRes.status, 201);
    submissionId = submitRes.data.submission._id;
    assert.equal(submitRes.data.submission.status, "Submitted");

    // Student B cannot view Student A's submission
    assert.equal(
      (await studentB.request(`/submissions/${submissionId}`)).status,
      403
    );

    // Student A cannot evaluate own submission, and Instructor B cannot evaluate
    assert.equal(
      (
        await studentA.request(`/submissions/${submissionId}/evaluate`, {
          method: "PATCH",
          body: { marks: 100, feedback: "Self grade" },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await instructorB.request(`/submissions/${submissionId}/evaluate`, {
          method: "PATCH",
          body: { marks: 80, feedback: "Other instructor" },
        })
      ).status,
      403
    );

    // Instructor A cannot assign marks > maxMarks
    const overMarks = await instructorA.request(
      `/submissions/${submissionId}/evaluate`,
      {
        method: "PATCH",
        body: { marks: 150, feedback: "Too high" },
      }
    );
    assert.equal(overMarks.status, 400);

    // Instructor A grades submission cleanly
    const graded = await instructorA.request(
      `/submissions/${submissionId}/evaluate`,
      {
        method: "PATCH",
        body: {
          marks: 92,
          feedback: "Excellent security middleware design and test assertions.",
          status: "Graded",
        },
      }
    );
    assert.equal(graded.status, 200);
    assert.equal(graded.data.submission.marks, 92);
    assert.equal(graded.data.submission.status, "Graded");

    // Graded submission cannot be overwritten by student
    const overwriteGraded = await studentA.request("/submissions", {
      method: "POST",
      body: {
        assignmentId,
        content: "Trying to change graded work.",
      },
    });
    assert.equal(overwriteGraded.status, 400);
  });

  it("computes role-specific MongoDB dashboard statistics for student, instructor, and admin", async () => {
    const studentDash = await studentA.request("/dashboard");
    assert.equal(studentDash.status, 200);
    assert.equal(studentDash.data.role, "student");
    assert.equal(studentDash.data.stats.enrolledCourses, 1);
    assert.equal(studentDash.data.stats.completedCourses, 1);
    assert.equal(studentDash.data.stats.lessonsCompleted, 2);
    assert.equal(studentDash.data.stats.gradedSubmissions, 1);
    assert.equal(studentDash.data.stats.averageScorePercent, 92);

    const instructorDash = await instructorA.request("/dashboard");
    assert.equal(instructorDash.status, 200);
    assert.equal(instructorDash.data.role, "instructor");
    assert.equal(instructorDash.data.stats.totalCourses, 2);
    assert.equal(instructorDash.data.stats.publishedCourses, 1);
    assert.equal(instructorDash.data.stats.draftCourses, 1);
    assert.equal(instructorDash.data.stats.totalLessons, 2);
    assert.equal(instructorDash.data.stats.uniqueStudentsCount, 1);
    assert.equal(instructorDash.data.stats.gradedSubmissions, 1);

    // Create an Admin directly in the test DB and authenticate via cookie login
    const adminPasswordHash = await bcrypt.hash("AdminPass123!", 12);
    const adminUser = await User.create({
      name: "Platform Admin",
      email: "admin@example.com",
      password: adminPasswordHash,
      role: "admin",
    });
    adminId = adminUser._id.toString();

    adminSession = createSessionClient();
    const adminLogin = await adminSession.request("/auth/login", {
      method: "POST",
      body: { email: "admin@example.com", password: "AdminPass123!" },
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.user.role, "admin");

    const adminDash = await adminSession.request("/dashboard");
    assert.equal(adminDash.status, 200);
    assert.equal(adminDash.data.role, "admin");
    assert.equal(adminDash.data.stats.totalUsers, 5);
    assert.equal(adminDash.data.stats.totalCourses, 2);
    assert.equal(adminDash.data.stats.totalEnrollments, 1);
  });

  it("enforces admin RBAC, user management, deactivation session revocation, and cascade deletion", async () => {
    assert.equal((await studentA.request("/admin/users")).status, 403);
    assert.equal((await instructorA.request("/admin/users")).status, 403);

    const userList = await adminSession.request("/admin/users?role=student");
    assert.equal(userList.status, 200);
    assert.equal(userList.data.users.length, 2);

    // Admin cannot deactivate or delete themselves
    const selfDeactivate = await adminSession.request(`/admin/users/${adminId}`, {
      method: "PATCH",
      body: { isActive: false },
    });
    assert.equal(selfDeactivate.status, 400);

    const selfDelete = await adminSession.request(`/admin/users/${adminId}`, {
      method: "DELETE",
    });
    assert.equal(selfDelete.status, 400);

    // Admin creates and deactivates a temporary user, verifying session block
    const tempClient = createSessionClient();
    const createdByAdmin = await adminSession.request("/admin/users", {
      method: "POST",
      body: {
        name: "Temp Learner",
        email: "temp.learner@example.com",
        password: "Password123!",
        role: "student",
      },
    });
    assert.equal(createdByAdmin.status, 201);
    const tempUserId = createdByAdmin.data.user.id;

    const tempLogin = await tempClient.request("/auth/login", {
      method: "POST",
      body: { email: "temp.learner@example.com", password: "Password123!" },
    });
    assert.equal(tempLogin.status, 200);

    const deactivated = await adminSession.request(`/admin/users/${tempUserId}`, {
      method: "PATCH",
      body: { isActive: false },
    });
    assert.equal(deactivated.status, 200);
    assert.equal((await tempClient.request("/auth/me")).status, 403);

    const deletedTemp = await adminSession.request(`/admin/users/${tempUserId}`, {
      method: "DELETE",
    });
    assert.equal(deletedTemp.status, 200);

    // Deleting a course cascades cleanly to lessons, assignments, enrollments, and submissions
    const delCourse = await instructorA.request(`/courses/${publishedCourseId}`, {
      method: "DELETE",
    });
    assert.equal(delCourse.status, 200);
    assert.equal((await studentA.request(`/lessons/${lessonOneId}`)).status, 404);
    assert.equal((await studentA.request(`/assignments/${assignmentId}`)).status, 404);
    assert.equal((await studentA.request(`/submissions/${submissionId}`)).status, 404);
  });

  it("invalidates JWT cookies on logout and enforces auth rate limiting (429)", async () => {
    const preLogoutToken = studentA.getCookie("learnsphere_token");
    assert.ok(preLogoutToken);

    const logoutRes = await studentA.request("/auth/logout", { method: "POST" });
    assert.equal(logoutRes.status, 200);
    assert.equal(studentA.getCookie("learnsphere_token"), undefined);

    const replayed = await fetch(`${baseUrl}/auth/me`, {
      headers: { Cookie: `learnsphere_token=${preLogoutToken}` },
    });
    assert.equal(replayed.status, 401);

    const limitedApp = createApp({ authRateLimitMax: 2 });
    let limitedServer;
    let limitedBaseUrl;

    await new Promise((resolve) => {
      limitedServer = limitedApp.listen(0, () => {
        const { port } = limitedServer.address();
        limitedBaseUrl = `http://127.0.0.1:${port}/api`;
        resolve();
      });
    });

    try {
      const client = createSessionClient(limitedBaseUrl);
      const a1 = await client.request("/auth/login", {
        method: "POST",
        body: { email: "nobody@example.com", password: "WrongPassword" },
      });
      assert.equal(a1.status, 401);

      const a2 = await client.request("/auth/login", {
        method: "POST",
        body: { email: "nobody@example.com", password: "WrongPassword" },
      });
      assert.equal(a2.status, 401);

      const a3 = await client.request("/auth/login", {
        method: "POST",
        body: { email: "nobody@example.com", password: "WrongPassword" },
      });
      assert.equal(a3.status, 429);
    } finally {
      await new Promise((resolve) => limitedServer.close(resolve));
    }
  });
});
