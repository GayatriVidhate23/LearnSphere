import mongoose from "mongoose";

export const isValidObjectId = (id) =>
  typeof id === "string" && mongoose.Types.ObjectId.isValid(id);

export const escapeRegex = (text) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const buildSearchFilter = (search, fields) => {
  if (typeof search !== "string" || !search.trim()) {
    return null;
  }
  const regex = new RegExp(escapeRegex(search.trim()), "i");
  return fields.map((field) => ({ [field]: regex }));
};

export const isSafeHttpUrl = (value) => {
  if (!value) return true;
  if (typeof value !== "string") return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

const ISO_DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export const parseOptionalDate = (value, label = "date") => {
  if (value === undefined) {
    return { provided: false, valid: true, value: undefined };
  }

  if (value === null || value === "") {
    return { provided: true, valid: true, value: null };
  }

  if (typeof value !== "string" && !(value instanceof Date)) {
    return { provided: true, valid: false, value: null, error: `Invalid ${label}` };
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    const dateMatch = ISO_DATE_ONLY_REGEX.exec(trimmed);
    if (dateMatch) {
      const year = Number(dateMatch[1]);
      const month = Number(dateMatch[2]);
      const day = Number(dateMatch[3]);
      const utcDate = new Date(Date.UTC(year, month - 1, day));
      if (
        utcDate.getUTCFullYear() !== year ||
        utcDate.getUTCMonth() !== month - 1 ||
        utcDate.getUTCDate() !== day
      ) {
        return { provided: true, valid: false, value: null, error: `Invalid ${label}` };
      }
      return { provided: true, valid: true, value: utcDate };
    }
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return { provided: true, valid: false, value: null, error: `Invalid ${label}` };
  }

  return { provided: true, valid: true, value: parsed };
};

export const parsePaginationAndSort = (
  query,
  {
    allowedSortFields = ["createdAt"],
    defaultSortField = "createdAt",
    defaultSortOrder = "desc",
    defaultLimit = 10,
    maxLimit = 100,
  } = {}
) => {
  let page = 1;
  if (query.page !== undefined && query.page !== "") {
    const parsedPage = Number(query.page);
    if (!Number.isInteger(parsedPage) || parsedPage < 1) {
      return { error: "Page must be a positive integer" };
    }
    page = parsedPage;
  }

  let limit = defaultLimit;
  if (query.limit !== undefined && query.limit !== "") {
    const parsedLimit = Number(query.limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1) {
      return { error: "Limit must be a positive integer" };
    }
    limit = Math.min(parsedLimit, maxLimit);
  }

  let sortBy = defaultSortField;
  if (query.sortBy !== undefined && query.sortBy !== "") {
    if (
      typeof query.sortBy !== "string" ||
      !allowedSortFields.includes(query.sortBy)
    ) {
      return { error: "Invalid sort field" };
    }
    sortBy = query.sortBy;
  }

  let sortOrder = defaultSortOrder;
  if (query.sortOrder !== undefined && query.sortOrder !== "") {
    const normalizedOrder = String(query.sortOrder).toLowerCase();
    if (normalizedOrder !== "asc" && normalizedOrder !== "desc") {
      return { error: "Sort order must be asc or desc" };
    }
    sortOrder = normalizedOrder;
  }

  const direction = sortOrder === "asc" ? 1 : -1;
  const sort =
    sortBy === "_id"
      ? { _id: direction }
      : { [sortBy]: direction, _id: direction };

  return {
    page,
    limit,
    skip: (page - 1) * limit,
    sortBy,
    sortOrder,
    sort,
  };
};

export const buildPaginationMeta = (total, page, limit) => {
  const totalPages = Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: totalPages > 0 && page > 1,
  };
};

export const isUnsupportedTransactionError = (error) =>
  error?.code === 20 ||
  /Transaction numbers are only allowed on a replica set/i.test(
    error?.message || ""
  ) ||
  /does not support retryable writes/i.test(error?.message || "") ||
  /transactions? (?:are|is) not supported/i.test(error?.message || "");

/**
 * Executes a callback inside a MongoDB transaction when supported (replica sets / Atlas),
 * falling back cleanly to sequential execution on standalone MongoDB instances.
 */
export const runWithOptionalTransaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (txError) {
    if (!isUnsupportedTransactionError(txError)) {
      throw txError;
    }
    return await work(null);
  } finally {
    await session.endSession();
  }
};

export const formatUser = (user, includeCreatedAt = false) => {
  const formatted = {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive ?? true,
    bio: user.bio || "",
    avatar: user.avatar || "",
  };

  if (includeCreatedAt) {
    formatted.createdAt = user.createdAt;
  }

  return formatted;
};
