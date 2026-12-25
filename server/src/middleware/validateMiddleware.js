/**
 * Express middleware that validates req.body against a Zod schema and exposes
 * the parsed, trimmed payload on req.validatedBody.
 */
export const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body || {});
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    return res.status(400).json({
      success: false,
      message: firstIssue?.message || "Invalid request payload",
      errors: result.error.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message,
      })),
    });
  }

  req.validatedBody = result.data;
  return next();
};
