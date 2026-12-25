import bcrypt from "bcryptjs";
import Assignment from "../models/Assignment.js";
import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";
import Lesson from "../models/Lesson.js";
import LessonProgress from "../models/LessonProgress.js";
import Submission from "../models/Submission.js";
import User, { USER_ROLES } from "../models/User.js";
import { deleteCourseCascade } from "../utils/courseAccess.js";
import {
  buildPaginationMeta,
  buildSearchFilter,
  formatUser,
  isValidObjectId,
  parsePaginationAndSort,
  runWithOptionalTransaction,
} from "../utils/validators.js";

const BCRYPT_SALT_ROUNDS = 12;
const USER_SORT_FIELDS = ["createdAt", "name", "email", "role"];

export const getUsers = async (req, res) => {
  try {
    const { role, isActive, search } = req.query;
    const query = {};

    if (role !== undefined && role !== "") {
      if (!USER_ROLES.includes(role)) {
        return res.status(400).json({
          success: false,
          message: "Invalid role filter",
        });
      }
      query.role = role;
    }

    if (isActive !== undefined && isActive !== "") {
      if (isActive !== "true" && isActive !== "false") {
        return res.status(400).json({
          success: false,
          message: "Invalid active status filter",
        });
      }
      query.isActive = isActive === "true";
    }

    const pagination = parsePaginationAndSort(req.query, {
      allowedSortFields: USER_SORT_FIELDS,
    });
    if (pagination.error) {
      return res.status(400).json({
        success: false,
        message: pagination.error,
      });
    }

    const searchConditions = buildSearchFilter(search, ["name", "email"]);
    if (searchConditions) {
      query.$or = searchConditions;
    }

    const [total, users] = await Promise.all([
      User.countDocuments(query),
      User.find(query)
        .select("-password -__v")
        .sort(pagination.sort)
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
    ]);

    const userIds = users.map((u) => u._id);
    const [courseCounts, enrollmentCounts] =
      userIds.length > 0
        ? await Promise.all([
            Course.aggregate([
              { $match: { instructor: { $in: userIds } } },
              { $group: { _id: "$instructor", count: { $sum: 1 } } },
            ]),
            Enrollment.aggregate([
              {
                $match: {
                  student: { $in: userIds },
                  status: { $ne: "Dropped" },
                },
              },
              { $group: { _id: "$student", count: { $sum: 1 } } },
            ]),
          ])
        : [[], []];

    const courseMap = new Map(
      courseCounts.map((item) => [item._id.toString(), item.count])
    );
    const enrollmentMap = new Map(
      enrollmentCounts.map((item) => [item._id.toString(), item.count])
    );

    const enrichedUsers = users.map((user) => ({
      ...formatUser(user, true),
      coursesCount: courseMap.get(user._id.toString()) || 0,
      enrollmentsCount: enrollmentMap.get(user._id.toString()) || 0,
    }));

    return res.status(200).json({
      success: true,
      count: enrichedUsers.length,
      users: enrichedUsers,
      pagination: buildPaginationMeta(
        total,
        pagination.page,
        pagination.limit
      ),
    });
  } catch (error) {
    console.error("Admin getUsers error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch users",
    });
  }
};

export const createUser = async (req, res) => {
  try {
    const { name, email, password, role, bio, isActive } = req.validatedBody;

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role,
      bio,
      isActive,
    });

    return res.status(201).json({
      success: true,
      message: "User created successfully",
      user: {
        ...formatUser(user, true),
        coursesCount: 0,
        enrollmentsCount: 0,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }
    console.error("Admin createUser error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to create user",
    });
  }
};

export const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account not found",
      });
    }

    const updates = req.validatedBody;
    const isSelf = user._id.toString() === req.user._id.toString();

    if (isSelf && updates.isActive === false) {
      return res.status(400).json({
        success: false,
        message: "Administrators cannot deactivate their own account",
      });
    }

    if (isSelf && updates.role && updates.role !== user.role) {
      return res.status(400).json({
        success: false,
        message: "Administrators cannot change their own role",
      });
    }

    const shouldRevokeTokens =
      (updates.role !== undefined && updates.role !== user.role) ||
      (updates.isActive !== undefined && updates.isActive !== user.isActive);

    if (updates.name !== undefined) user.name = updates.name;
    if (updates.role !== undefined) user.role = updates.role;
    if (updates.isActive !== undefined) user.isActive = updates.isActive;
    if (updates.bio !== undefined) user.bio = updates.bio;

    if (shouldRevokeTokens) {
      user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "User updated successfully",
      user: formatUser(user, true),
    });
  } catch (error) {
    console.error("Admin updateUser error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update user",
    });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    if (id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "Administrators cannot delete their own account",
      });
    }

    const targetUser = await User.findById(id).select("_id");
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "User account not found",
      });
    }

    const ownedCourses = await Course.find({ instructor: targetUser._id })
      .select("_id")
      .lean();
    const ownedCourseIds = ownedCourses.map((c) => c._id);

    await runWithOptionalTransaction(async (session) => {
      const opts = session ? { session } : {};
      if (ownedCourseIds.length > 0) {
        await deleteCourseCascade(ownedCourseIds, session);
      }

      await Submission.deleteMany({ student: targetUser._id }, opts);
      await LessonProgress.deleteMany({ student: targetUser._id }, opts);
      await Enrollment.deleteMany({ student: targetUser._id }, opts);
      await User.deleteOne({ _id: targetUser._id }, opts);
    });

    return res.status(200).json({
      success: true,
      message: "User deleted successfully",
    });
  } catch (error) {
    console.error("Admin deleteUser error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete user",
    });
  }
};

export const getPlatformStats = async (_req, res) => {
  try {
    const [
      userRolesAgg,
      activeUsersCount,
      courseStatusAgg,
      totalLessons,
      enrollmentAgg,
      totalAssignments,
      submissionAgg,
    ] = await Promise.all([
      User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
      User.countDocuments({ isActive: true }),
      Course.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Lesson.countDocuments(),
      Enrollment.aggregate([
        { $match: { status: { $ne: "Dropped" } } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            completed: {
              $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] },
            },
            avgProgress: { $avg: "$progressPercent" },
          },
        },
      ]),
      Assignment.countDocuments(),
      Submission.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);

    const roleCounts = new Map(userRolesAgg.map((r) => [r._id, r.count]));
    const courseCounts = new Map(courseStatusAgg.map((c) => [c._id, c.count]));
    const submissionCounts = new Map(submissionAgg.map((s) => [s._id, s.count]));
    const enrollmentSummary = enrollmentAgg[0] || {
      total: 0,
      completed: 0,
      avgProgress: 0,
    };

    const studentsCount = roleCounts.get("student") || 0;
    const instructorsCount = roleCounts.get("instructor") || 0;
    const adminsCount = roleCounts.get("admin") || 0;
    const totalUsers = studentsCount + instructorsCount + adminsCount;

    const publishedCourses = courseCounts.get("Published") || 0;
    const draftCourses = courseCounts.get("Draft") || 0;
    const archivedCourses = courseCounts.get("Archived") || 0;
    const totalCourses = publishedCourses + draftCourses + archivedCourses;

    const pendingSubmissions = submissionCounts.get("Submitted") || 0;
    const gradedSubmissions = submissionCounts.get("Graded") || 0;
    const returnedSubmissions = submissionCounts.get("Returned") || 0;
    const totalSubmissions =
      pendingSubmissions + gradedSubmissions + returnedSubmissions;

    return res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        activeUsersCount,
        studentsCount,
        instructorsCount,
        adminsCount,
        totalCourses,
        publishedCourses,
        draftCourses,
        archivedCourses,
        totalLessons,
        totalEnrollments: enrollmentSummary.total,
        completedEnrollments: enrollmentSummary.completed,
        averageCourseCompletion: Math.round(enrollmentSummary.avgProgress || 0),
        totalAssignments,
        totalSubmissions,
        pendingSubmissions,
        gradedSubmissions,
        returnedSubmissions,
      },
    });
  } catch (error) {
    console.error("Platform stats error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to load platform statistics",
    });
  }
};
