export const COURSE_CATEGORIES = [
  "Web Development",
  "Data Science",
  "Cloud & DevOps",
  "Mobile Development",
  "UI/UX Design",
  "Cybersecurity",
  "Software Engineering",
  "Other",
];

export const COURSE_LEVELS = ["Beginner", "Intermediate", "Advanced"];
export const COURSE_STATUSES = ["Draft", "Published", "Archived"];
export const LESSON_CONTENT_TYPES = ["text", "video", "mixed"];
export const SUBMISSION_STATUSES = ["Submitted", "Graded", "Returned"];
export const USER_ROLES = ["student", "instructor", "admin"];

export const BADGE_STYLES = {
  Published: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Draft: "bg-slate-100 text-slate-700 border-slate-200",
  Archived: "bg-amber-50 text-amber-700 border-amber-200",
  Beginner: "bg-sky-50 text-sky-700 border-sky-200",
  Intermediate: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Advanced: "bg-purple-50 text-purple-700 border-purple-200",
  Active: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Dropped: "bg-rose-50 text-rose-700 border-rose-200",
  Submitted: "bg-amber-50 text-amber-700 border-amber-200",
  Graded: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Returned: "bg-rose-50 text-rose-700 border-rose-200",
  student: "bg-indigo-50 text-indigo-700 border-indigo-200",
  instructor: "bg-violet-50 text-violet-700 border-violet-200",
  admin: "bg-amber-50 text-amber-800 border-amber-200",
  text: "bg-slate-100 text-slate-700 border-slate-200",
  video: "bg-sky-50 text-sky-700 border-sky-200",
  mixed: "bg-indigo-50 text-indigo-700 border-indigo-200",
};

export const formatDate = (value, fallback = "No due date") => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
};

export const toDateInputValue = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().split("T")[0];
};

export const getInitials = (name = "") => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "LS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const formatRoleLabel = (role = "") => {
  if (!role) return "User";
  return role.charAt(0).toUpperCase() + role.slice(1);
};

/**
 * Safely normalizes YouTube, Vimeo, or direct MP4/WebM URLs for lesson video playback.
 */
export const getVideoEmbedInfo = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase();

  // YouTube standard, short, or embed URLs
  if (host.includes("youtube.com")) {
    if (parsed.pathname.startsWith("/embed/")) {
      return { kind: "iframe", src: parsed.toString() };
    }
    const videoId = parsed.searchParams.get("v");
    if (videoId) {
      return {
        kind: "iframe",
        src: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}`,
      };
    }
  }

  if (host === "youtu.be") {
    const videoId = parsed.pathname.replace("/", "").trim();
    if (videoId) {
      return {
        kind: "iframe",
        src: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}`,
      };
    }
  }

  // Vimeo URLs
  if (host.includes("vimeo.com")) {
    const parts = parsed.pathname.split("/").filter(Boolean);
    const id = parts[parts.length - 1];
    if (id && /^\d+$/.test(id)) {
      return {
        kind: "iframe",
        src: `https://player.vimeo.com/video/${id}`,
      };
    }
  }

  if (/\.(mp4|webm|ogg)$/i.test(parsed.pathname)) {
    return { kind: "video", src: parsed.toString() };
  }

  return { kind: "link", src: parsed.toString() };
};
