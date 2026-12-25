import { useEffect, useState } from "react";
import axios from "axios";
import { Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { getErrorMessage } from "../api/axios";
import { adminApi } from "../api/resources";
import { useAuth } from "../context/AuthContext";
import AdminUserModal from "../components/AdminUserModal";
import AlertBanner from "../components/AlertBanner";
import Badge from "../components/Badge";
import ConfirmModal from "../components/ConfirmModal";
import LoadingSpinner from "../components/LoadingSpinner";
import Pagination from "../components/Pagination";
import { formatDate, formatRoleLabel, USER_ROLES } from "../utils/formatters";

const PAGE_SIZE = 10;

const AdminUsers = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [deletingUser, setDeletingUser] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const reloadUsers = () => setRefreshKey((prev) => prev + 1);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = { page, limit: PAGE_SIZE };
        if (search.trim()) params.search = search.trim();
        if (roleFilter) params.role = roleFilter;
        if (activeFilter) params.isActive = activeFilter;

        const data = await adminApi.listUsers(params, {
          signal: controller.signal,
        });
        if (active) {
          setError("");
          setUsers(data.users || []);
          setPagination(data.pagination || null);
        }
      } catch (err) {
        if (active && !axios.isCancel(err)) {
          setError(getErrorMessage(err, "Failed to load users"));
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, roleFilter, activeFilter, page, refreshKey]);

  const handleConfirmDelete = async () => {
    if (!deletingUser) return;
    setDeleteLoading(true);
    try {
      await adminApi.deleteUser(deletingUser.id);
      setDeletingUser(null);
      setSuccessMessage(`User "${deletingUser.name}" deleted successfully.`);
      reloadUsers();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete user"));
      setDeletingUser(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <AlertBanner
        variant="success"
        message={successMessage}
        onDismiss={() => setSuccessMessage("")}
      />
      {error && (
        <AlertBanner
          variant="error"
          message={error}
          onDismiss={() => setError("")}
          onRetry={reloadUsers}
        />
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative min-w-[14rem] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="admin-user-search"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search users by name or email..."
              aria-label="Search users"
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <select
            id="admin-role-filter"
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Roles</option>
            {USER_ROLES.map((role) => (
              <option key={role} value={role}>
                {formatRoleLabel(role)}
              </option>
            ))}
          </select>

          <select
            id="admin-active-filter"
            aria-label="Filter by status"
            value={activeFilter}
            onChange={(e) => {
              setActiveFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Accounts</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingUser(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          <span>Create User</span>
        </button>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading platform users..." />
      ) : users.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <Users className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-2 text-sm text-slate-500">No users matched your filters.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">User</th>
                  <th className="px-6 py-3">Role</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Activity</th>
                  <th className="px-6 py-3">Joined</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((account) => {
                  const isSelf = account.id === currentUser?.id;
                  return (
                    <tr key={account.id}>
                      <td className="px-6 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {account.name}
                          {isSelf && (
                            <span className="ml-2 text-xs font-normal text-indigo-600">
                              (You)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">{account.email}</p>
                      </td>
                      <td className="px-6 py-3.5">
                        <Badge
                          value={account.role}
                          label={formatRoleLabel(account.role)}
                        />
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            account.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {account.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-600">
                        {account.role === "instructor"
                          ? `${account.coursesCount ?? 0} ${
                              (account.coursesCount ?? 0) === 1
                                ? "course"
                                : "courses"
                            }`
                          : `${account.enrollmentsCount ?? 0} ${
                              (account.enrollmentsCount ?? 0) === 1
                                ? "enrollment"
                                : "enrollments"
                            }`}
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-500">
                        {formatDate(account.createdAt, "—")}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUser(account);
                              setModalOpen(true);
                            }}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                            aria-label={`Edit ${account.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setDeletingUser(account)}
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
                            aria-label={`Delete ${account.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination
        pagination={pagination}
        onPageChange={(nextPage) => setPage(nextPage)}
        loading={loading}
      />

      <AdminUserModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        targetUser={editingUser}
        currentUserId={currentUser?.id}
        onSaved={(saved) => {
          setSuccessMessage(
            editingUser
              ? `Updated user "${saved.name}".`
              : `Created user "${saved.name}".`
          );
          reloadUsers();
        }}
      />

      <ConfirmModal
        isOpen={Boolean(deletingUser)}
        onClose={() => setDeletingUser(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteLoading}
        title="Delete User Account"
        message={`Permanently delete "${deletingUser?.name}" (${deletingUser?.email}) and their associated courses or enrollments?`}
      />
    </div>
  );
};

export default AdminUsers;
