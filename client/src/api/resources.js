import api from "./axios";

export const dashboardApi = {
  getStats: (config = {}) =>
    api.get("/dashboard", config).then((res) => res.data),
};

export const coursesApi = {
  list: (params = {}, config = {}) =>
    api.get("/courses", { params, ...config }).then((res) => res.data),
  getById: (id, config = {}) =>
    api.get(`/courses/${id}`, config).then((res) => res.data),
  create: (payload) =>
    api.post("/courses", payload).then((res) => res.data),
  update: (id, payload) =>
    api.put(`/courses/${id}`, payload).then((res) => res.data),
  remove: (id) =>
    api.delete(`/courses/${id}`).then((res) => res.data),
};

export const lessonsApi = {
  listByCourse: (courseId, config = {}) =>
    api.get(`/lessons/course/${courseId}`, config).then((res) => res.data),
  getById: (id, config = {}) =>
    api.get(`/lessons/${id}`, config).then((res) => res.data),
  create: (payload) =>
    api.post("/lessons", payload).then((res) => res.data),
  update: (id, payload) =>
    api.put(`/lessons/${id}`, payload).then((res) => res.data),
  reorder: (courseId, lessonIds) =>
    api
      .put(`/lessons/course/${courseId}/reorder`, { lessonIds })
      .then((res) => res.data),
  remove: (id) =>
    api.delete(`/lessons/${id}`).then((res) => res.data),
  updateProgress: (id, completed) =>
    api.post(`/lessons/${id}/progress`, { completed }).then((res) => res.data),
};

export const enrollmentsApi = {
  listMine: (params = {}, config = {}) =>
    api.get("/enrollments/my", { params, ...config }).then((res) => res.data),
  enroll: (courseId) =>
    api.post("/enrollments", { courseId }).then((res) => res.data),
  unenroll: (courseId) =>
    api.delete(`/enrollments/${courseId}`).then((res) => res.data),
  listCourseStudents: (courseId, params = {}, config = {}) =>
    api
      .get(`/enrollments/course/${courseId}/students`, { params, ...config })
      .then((res) => res.data),
};

export const assignmentsApi = {
  list: (params = {}, config = {}) =>
    api.get("/assignments", { params, ...config }).then((res) => res.data),
  getById: (id, config = {}) =>
    api.get(`/assignments/${id}`, config).then((res) => res.data),
  create: (payload) =>
    api.post("/assignments", payload).then((res) => res.data),
  update: (id, payload) =>
    api.put(`/assignments/${id}`, payload).then((res) => res.data),
  remove: (id) =>
    api.delete(`/assignments/${id}`).then((res) => res.data),
};

export const submissionsApi = {
  list: (params = {}, config = {}) =>
    api.get("/submissions", { params, ...config }).then((res) => res.data),
  getById: (id, config = {}) =>
    api.get(`/submissions/${id}`, config).then((res) => res.data),
  submit: (payload) =>
    api.post("/submissions", payload).then((res) => res.data),
  evaluate: (id, payload) =>
    api.patch(`/submissions/${id}/evaluate`, payload).then((res) => res.data),
};

export const adminApi = {
  getStats: (config = {}) =>
    api.get("/admin/stats", config).then((res) => res.data),
  listUsers: (params = {}, config = {}) =>
    api.get("/admin/users", { params, ...config }).then((res) => res.data),
  createUser: (payload) =>
    api.post("/admin/users", payload).then((res) => res.data),
  updateUser: (id, payload) =>
    api.patch(`/admin/users/${id}`, payload).then((res) => res.data),
  deleteUser: (id) =>
    api.delete(`/admin/users/${id}`).then((res) => res.data),
};
