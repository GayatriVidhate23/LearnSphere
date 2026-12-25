import { useState } from "react";
import { getErrorMessage } from "../api/axios";
import { adminApi } from "../api/resources";
import { formatRoleLabel, USER_ROLES } from "../utils/formatters";
import Modal from "./Modal";

const AdminUserFormContent = ({ targetUser, currentUserId, onClose, onSaved }) => {
  const isEditing = Boolean(targetUser?.id);
  const isSelf = targetUser?.id === currentUserId;

  const [name, setName] = useState(targetUser?.name || "");
  const [email, setEmail] = useState(targetUser?.email || "");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState(targetUser?.role || "student");
  const [bio, setBio] = useState(targetUser?.bio || "");
  const [isActive, setIsActive] = useState(targetUser?.isActive ?? true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 50) {
      setError("Name must contain between 2 and 50 characters.");
      return;
    }

    if (!isEditing && password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setSubmitting(true);
    try {
      const data = isEditing
        ? await adminApi.updateUser(targetUser.id, {
            name: trimmedName,
            role,
            bio: bio.trim(),
            isActive,
          })
        : await adminApi.createUser({
            name: trimmedName,
            email: email.trim(),
            password,
            role,
            bio: bio.trim(),
            isActive,
          });

      onSaved?.(data.user);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save user"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      <div>
        <label
          htmlFor="admin-user-name"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Full Name
        </label>
        <input
          id="admin-user-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      {!isEditing && (
        <>
          <div>
            <label
              htmlFor="admin-user-email"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Email Address
            </label>
            <input
              id="admin-user-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-user-password"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Initial Password
            </label>
            <input
              id="admin-user-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              required
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>
        </>
      )}

      <div>
        <label
          htmlFor="admin-user-role"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Role
        </label>
        <select
          id="admin-user-role"
          value={role}
          disabled={isSelf}
          onChange={(e) => setRole(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        >
          {USER_ROLES.map((item) => (
            <option key={item} value={item}>
              {formatRoleLabel(item)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor="admin-user-bio"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Bio (optional)
        </label>
        <textarea
          id="admin-user-bio"
          rows={2}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <label className="flex items-center gap-2.5 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={isActive}
          disabled={isSelf}
          onChange={(e) => setIsActive(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-50"
        />
        <span>Account active (can sign in)</span>
      </label>

      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {submitting
            ? "Saving..."
            : isEditing
              ? "Save User"
              : "Create User"}
        </button>
      </div>
    </form>
  );
};

const AdminUserModal = ({
  isOpen,
  onClose,
  targetUser = null,
  currentUserId,
  onSaved,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={targetUser?.id ? "Edit User Account" : "Create User Account"}
      subtitle="Assign platform roles and manage account activation."
      maxWidth="max-w-md"
    >
      {isOpen && (
        <AdminUserFormContent
          key={targetUser?.id || "new"}
          targetUser={targetUser}
          currentUserId={currentUserId}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
};

export default AdminUserModal;
