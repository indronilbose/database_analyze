import { useState, useEffect } from "react";
import { Search, UserPlus, Circle, User, Shield, Trash2, Edit, Users, UserCheck, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "./ui/input";
import { useTheme } from "@/components/ui/themeProvider";
import { toast } from "sonner";
import { axiosInstance } from "@/contexts/AuthContext";
import InviteUserModal from "./modals/InviteUserModal";
import EditUserModal from "./modals/EditUserModal";
import DeleteConfirmModal from "./modals/DeleteConfirmModal";
import { Badge } from "@/components/ui/badge";
import StatCard from "./StatCard";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";

interface UserData {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: "Admin" | "User";
  status: "active" | "inactive";
  created_at: string;
  isInvitation?: boolean;
}

interface CurrentUser {
  role: "Admin" | "User";
}

interface UserManagementProps {
  currentUser?: CurrentUser;
}

const UserManagement = ({ currentUser }: UserManagementProps) => {
  const { theme } = useTheme();
  const { user: authUser, logout } = useAuth();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [users, setUsers] = useState<UserData[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [inviteData, setInviteData] = useState({
    email: "",
    role: "User" as "Admin" | "User",
  });
  const [editData, setEditData] = useState<{
    first_name: string;
    last_name: string;
    role: "Admin" | "User";
    status: "active" | "inactive";
  } | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserData | null>(null);

  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  const isCurrentUserAdmin = currentUser?.role === "Admin";

  useEffect(() => {
    fetchOrganizationUsers();
    const t = setInterval(fetchOrganizationUsers, 10000);
    return () => clearInterval(t);
  }, []);

  const fetchOrganizationUsers = async () => {
    try {
      const response = await axiosInstance.get(
        `${import.meta.env.VITE_API_AUTH_URL}/auth/organization-users`
      );
      setUsers(response.data.data || []);
    } catch (error) {
      console.error("Failed to fetch users:", error);
      toast.error("Failed to load users");
    }
  };

  const handleInviteUser = async () => {
    if (!isCurrentUserAdmin) {
      toast.error("You don't have permission to invite users");
      return;
    }

    if (!inviteData.email) {
      toast.error("Please enter an email address");
      return;
    }

    if (!inviteData.email.includes("@")) {
      toast.error("Please enter a valid email address");
      return;
    }

    setIsLoading(true);
    try {
      const response = await axiosInstance.post(
        `${import.meta.env.VITE_API_AUTH_URL}/auth/invite`,
        inviteData
      );

      toast.success("User invited successfully! Credentials sent via email.");
      setShowInviteModal(false);
      setInviteData({ email: "", role: "User" });
      fetchOrganizationUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to invite user");
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateUser = async () => {
    if (!isCurrentUserAdmin) {
      toast.error("You don't have permission to update users");
      return;
    }

    if (!selectedUser || !editData) return;

    setIsLoading(true);
    try {
      const updatePayload = {
        first_name: editData.first_name,
        last_name: editData.last_name,
        role: editData.role,
        status: editData.status,
      };

      const response = await axiosInstance.put(
        `${import.meta.env.VITE_API_AUTH_URL}/auth/users/${selectedUser.id}`,
        updatePayload
      );
      toast.success(response.data.message || "User updated successfully");
      setShowEditModal(false);
      setEditData(null);
      setSelectedUser(null);
      fetchOrganizationUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to update user");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!isCurrentUserAdmin) {
      toast.error("You don't have permission to delete users");
      return;
    }

    if (!selectedUser) return;

    setIsLoading(true);
    try {
      const response = await axiosInstance.delete(
        `${import.meta.env.VITE_API_AUTH_URL}/auth/users/${selectedUser.id}`
      );
      toast.success(response.data.message || "User deleted successfully");
      setShowDeleteModal(false);

      const deletedUserId = selectedUser.id;
      setSelectedUser(null);

      // If the deleted user is the current user, logout and redirect
      if (authUser && deletedUserId === authUser.id) {
        logout();
        navigate("/auth");
        return;
      }

      fetchOrganizationUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to delete user");
    } finally {
      setIsLoading(false);
    }
  };

  const openEditModal = (user: UserData) => {
    if (!isCurrentUserAdmin) {
      toast.error("You don't have permission to edit users");
      return;
    }

    setSelectedUser(user);
    setEditData({
      first_name: user.first_name,
      last_name: user.last_name,
      role: user.role,
      status: user.status || "active",
    });
    setShowEditModal(true);
    setShowDeleteModal(false);
  };

  const openDeleteModal = (user: UserData) => {
    if (!isCurrentUserAdmin) {
      toast.error("You don't have permission to delete users");
      return;
    }

    setSelectedUser(user);
    setShowDeleteModal(true);
    setShowEditModal(false);
  };

  const filteredUsers = users.filter(
    (user) =>
      user.first_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.last_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "Admin":
        return (
          <Badge className={`text-[10px] h-5 py-0 px-2 ${isDark ? "bg-red-500/10 text-red-400 border-red-500/20" : "bg-red-50 text-red-700 border-red-100"}`}>
            Admin
          </Badge>
        );
      case "User":
        return (
          <Badge className={`text-[10px] h-5 py-0 px-2 ${isDark ? "bg-blue-500/10 text-blue-400 border-blue-500/20" : "bg-blue-50 text-blue-700 border-blue-100"}`}>
            Member
          </Badge>
        );
      default:
        return <Badge className="text-[10px] h-5 py-0 px-2" variant="secondary">{role}</Badge>;
    }
  };

  return (
    <div className="h-full overflow-y-auto thin-scrollbar space-y-6 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 ">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className={`text-xl font-bold tracking-tight ${isDark ? "text-white" : "text-gray-900"}`}>
            User Management
          </h2>
          <p className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
            {isCurrentUserAdmin
              ? "Oversee your team's access and roles."
              : "View team members and their status."}
          </p>
        </div>

        {isCurrentUserAdmin && (
          <Button
            onClick={() => setShowInviteModal(true)}
            className="bg-[#00437A] hover:bg-[#003366] text-white flex items-center gap-2 h-9 px-4 rounded-lg shadow-sm transition-all active:scale-95 text-xs"
          >
            <UserPlus className="w-4 h-4" />
            <span>Invite New User</span>
          </Button>
        )}
      </div>

      {/* Stats Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          title="Active Members"
          value={users.filter((u) => u.status === "active").length}
          icon={UserCheck}
          colorClass={isDark ? "bg-green-500/10 text-green-400" : "bg-green-50 text-green-600"}
          borderColor="#22c55e"
          isDark={isDark}
        />
        <StatCard
          title="Administrators"
          value={users.filter((u) => u.role === "Admin").length}
          icon={ShieldCheck}
          colorClass={isDark ? "bg-blue-500/10 text-blue-400" : "bg-blue-50 text-blue-600"}
          borderColor="#3b82f6"
          isDark={isDark}
        />
        <StatCard
          title="Total Registered"
          value={users.length}
          icon={Users}
          colorClass={isDark ? "bg-purple-500/10 text-purple-400" : "bg-purple-50 text-purple-600"}
          borderColor="#a855f7"
          isDark={isDark}
        />
      </div>

      {/* Search and Table Section */}
      <div className={`rounded-xl border overflow-hidden shadow-sm ${isDark ? "bg-gray-900/20 border-gray-800" : "bg-white border-gray-100"
        }`}>
        <div className="p-4 border-b border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/30">
          <div className="relative max-w-sm">
            <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${isDark ? "text-gray-500" : "text-gray-400"
              }`} />
            <Input
              type="text"
              placeholder="Search users..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`pl-10 h-9 rounded-lg transition-all text-xs ${isDark
                ? "bg-gray-800/50 border-gray-700 text-white focus:ring-blue-500/20"
                : "bg-white border-gray-200 text-gray-900 focus:ring-[#00437A]/10"
                }`}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className={`text-[10px] uppercase tracking-wider font-semibold border-b ${isDark ? "border-gray-800 text-gray-500" : "border-gray-100 text-gray-400"}`}>
                <th className="px-5 py-2.5">User</th>
                <th className="px-5 py-2.5 hidden sm:table-cell">Role</th>
                <th className="px-5 py-2.5 hidden md:table-cell">Status</th>
                <th className="px-5 py-2.5 hidden lg:table-cell">Email</th>
                {isCurrentUserAdmin && <th className="px-5 py-2.5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {filteredUsers.map((user) => (
                <tr key={user.id} className="group hover:bg-gray-50/50 dark:hover:bg-gray-800/20 transition-colors">
                  <td className="px-5 py-2.5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-[10px] text-white bg-[#00437A] shrink-0">
                        {(user.first_name || user.email)[0]?.toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className={`font-semibold text-xs truncate ${isDark ? "text-white" : "text-gray-900"}`}>
                          {user.first_name ? `${user.first_name} ${user.last_name}` : user.email.split('@')[0]}
                        </p>
                        <p className={`text-[10px] sm:hidden ${isDark ? "text-gray-500" : "text-gray-400"} mt-0.5`}>
                          {user.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-2.5 hidden sm:table-cell">
                    {getRoleBadge(user.role)}
                  </td>
                  <td className="px-5 py-2.5 hidden md:table-cell">
                    <div className="flex items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${user.status === "active" ? "bg-green-500" : "bg-gray-400"
                        }`} />
                      <span className={`text-[11px] ${isDark ? "text-gray-300" : "text-gray-600"} capitalize`}>
                        {user.status}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-2.5 hidden lg:table-cell">
                    <span className={`text-[11px] ${isDark ? "text-gray-400" : "text-gray-600"}`}>
                      {user.email}
                    </span>
                  </td>
                  {isCurrentUserAdmin && (
                    <td className="px-5 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {!user.isInvitation && (
                          <button
                            onClick={() => openEditModal(user)}
                            className={`p-1.5 rounded-md transition-all ${isDark ? "hover:bg-gray-700 text-gray-400" : "hover:bg-gray-100 text-gray-500"
                              }`}
                            title="Edit User"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => openDeleteModal(user)}
                          className={`p-1.5 rounded-md transition-all ${isDark ? "hover:bg-red-500/10 text-red-400" : "hover:bg-red-50 text-red-500"
                            }`}
                          title={user.isInvitation ? "Cancel Invitation" : "Delete User"}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredUsers.length === 0 && (
          <div className="text-center py-12 px-6">
            <div className={`w-12 h-12 rounded-full mx-auto flex items-center justify-center mb-3 ${isDark ? "bg-gray-800 text-gray-600" : "bg-gray-50 text-gray-300"
              }`}>
              <Users className="w-6 h-6" />
            </div>
            <h3 className={`text-base font-semibold ${isDark ? "text-white" : "text-gray-900"}`}>
              No users found
            </h3>
            <p className={`text-xs mt-1 max-w-xs mx-auto ${isDark ? "text-gray-500" : "text-gray-400"}`}>
              {searchQuery
                ? "We couldn't find any users matching your current search criteria."
                : "Your organization doesn't have any users yet. Start by inviting someone."}
            </p>
          </div>
        )}
      </div>

      {/* Modals Section */}
      {isCurrentUserAdmin && (
        <>
          <InviteUserModal
            isOpen={showInviteModal}
            onClose={() => setShowInviteModal(false)}
            inviteData={inviteData}
            onInviteDataChange={setInviteData}
            onSubmit={handleInviteUser}
            isLoading={isLoading}
            isDark={isDark}
          />

          {editData && selectedUser && (
            <EditUserModal
              isOpen={showEditModal}
              onClose={() => {
                setShowEditModal(false);
                setEditData(null);
                setSelectedUser(null);
              }}
              editData={editData}
              onEditDataChange={setEditData}
              onSubmit={handleUpdateUser}
              isLoading={isLoading}
              isDark={isDark}
              userEmail={selectedUser.email}
            />
          )}

          {selectedUser && (
            <DeleteConfirmModal
              isOpen={showDeleteModal}
              onClose={() => {
                setShowDeleteModal(false);
                setSelectedUser(null);
              }}
              onConfirm={handleDeleteUser}
              isLoading={isLoading}
              isDark={isDark}
              userName={
                `${selectedUser.first_name} ${selectedUser.last_name}`.trim() ||
                selectedUser.email
              }
            />
          )}
        </>
      )}
    </div>
  );
};

export default UserManagement;