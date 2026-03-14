import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/ui/themeProvider";
import { axiosInstance, useAuth } from "@/contexts/AuthContext";
import { Database, Pencil, Settings as SettingsIcon, User, Users } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import DatabaseConnectionSettings from "./DatabaseConnections";
import ForgetPassword from "./ForgetPassword";
import { Input } from "./ui/input";
import UserManagement from "./UserManagement";

type FormErrorsUser = {
  firstName?: string;
  lastName?: string;
  email?: string;
  phn_number?: string;
};

type TabType = "account" | "database" | "users";

const Settings = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user, updateUser }: any = useAuth();
  const navigate = useNavigate();
  const { theme } = useTheme();

  // States
  const [activeTab, setActiveTab] = useState<TabType>("account");
  const [isUpdatingUser, setIsUpdatingUser] = useState(false);
  const [userEditMode, setUserEditMode] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phn_number, setPhn_number] = useState("");
  const [errorsUser, setErrorsUser] = useState<FormErrorsUser>({});
  const [isLoadingToken, setIsLoadingToken] = useState(false);
  const [tokenUsage, setTokenUsage] = useState(null);

  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  const tabs = [
    {
      id: "account" as TabType,
      label: "Account",
      icon: User,
      description: "Manage your profile and account settings",
    },
    {
      id: "database" as TabType,
      label: "Database Connections",
      icon: Database,
      description: "Manage your database connections",
    },
    {
      id: "users" as TabType,
      label: "Users",
      icon: Users,
      description: "",
    },
  ];

  useEffect(() => {
    if (user) {
      setFirstName(user.first_name || "");
      setLastName(user.last_name || "");
      setEmail(user.email || "");
      setPhn_number(user.phn_number || "");
    }
  }, [user]);

  const validateFormUser = () => {
    const newErrorsUser: FormErrorsUser = {};
    if (!firstName.trim()) newErrorsUser.firstName = "First name is required";
    if (!lastName.trim()) newErrorsUser.lastName = "Last name is required";
    if (!email.trim()) {
      newErrorsUser.email = "Email is required";
    } else if (!/^\S+@\S+\.\S+$/.test(email)) {
      newErrorsUser.email = "Email format is invalid";
    }
    return newErrorsUser;
  };

  const handleUserEditClick = () => {
    setUserEditMode(true);
  };

  const handleImageClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const imageURL = URL.createObjectURL(file);
      setPreviewImage(imageURL);
      console.log("Selected image:", file);
    }
  };

  const handleUpdateUserProfile = async () => {
    const validationErrors = validateFormUser();
    if (Object.keys(validationErrors).length > 0) {
      setErrorsUser(validationErrors);
      toast.error("Please fix the validation errors in user settings");
      return;
    }

    setIsUpdatingUser(true);

    try {
      const payload = {
        id: user?.id,
        firstName,
        lastName,
        email,
        phn_number,
      };

      const response = await axiosInstance.put(
        `${import.meta.env.VITE_API_AUTH_URL}/auth/users-update`,
        payload
      );
      const updatedUserData = response?.data?.data;
      if (updatedUserData) {
        updateUser({
          ...user,
          first_name: updatedUserData.firstName || firstName,
          last_name: updatedUserData.lastName || lastName,
          email: updatedUserData.email || email,
          firstName: updatedUserData.firstName || firstName,
          lastName: updatedUserData.lastName || lastName,
          phn_number: updatedUserData.phn_number || phn_number,
        });
        setFirstName(updatedUserData.firstName || firstName);
        setLastName(updatedUserData.lastName || lastName);
        setEmail(updatedUserData.email || email);
        setPhn_number(updatedUserData.phn_number || phn_number);
        toast.success("User profile updated successfully!");
      }
      setUserEditMode(false);
      setPreviewImage(null);
      setErrorsUser({});
    } catch (error) {
      console.error("Error updating user profile:", error);
      toast.error("Failed to update user profile. Please try again.");
    } finally {
      setIsUpdatingUser(false);
    }
  };

  const handleCancelUserEdit = () => {
    setFirstName(user?.first_name || "");
    setLastName(user?.last_name || "");
    setEmail(user?.email || "");
    setPhn_number(user?.phn_number || "");
    setPreviewImage(null);
    setErrorsUser({});
    setUserEditMode(false);
  };

  const renderAccountTab = () => (
    <div className="space-y-4">
      {/* Profile Section */}
      <div
        className={`rounded-2xl p-4 ${isDark
          ? "bg-gray-900/50 border-gray-700/50"
          : "bg-white/50 border-gray-200/50"
          } backdrop-blur-sm border`}
      >
        <div className="flex flex-col gap-4 mb-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex items-center gap-4">
              <div className="relative w-14 h-14 flex-shrink-0">
                <img
                  src={
                    previewImage ||
                    "https://images.unsplash.com/photo-1633332755192-727a05c4013d?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8OHx8cGVyc29uYXxlbnwwfHwwfHx8MA%3D%3D"
                  }
                  alt="Profile"
                  onClick={userEditMode ? handleImageClick : undefined}
                  className={`w-full h-full object-cover rounded-full border-2 ${isDark ? "border-gray-600" : "border-gray-300"
                    } ${userEditMode
                      ? "cursor-pointer hover:opacity-80 transition-opacity"
                      : "cursor-default"
                    }`}
                />
                {userEditMode && (
                  <div
                    onClick={handleImageClick}
                    className={`absolute bottom-0 right-0 rounded-full p-2 shadow-lg cursor-pointer transition-all hover:scale-110 ${isDark
                      ? "bg-gray-700 hover:bg-gray-600 border-gray-600"
                      : "bg-white hover:bg-gray-50 border-gray-300"
                      } border`}
                  >
                    <Pencil
                      className={`w-4 h-4 ${isDark ? "text-gray-300" : "text-gray-600"
                        }`}
                    />
                  </div>
                )}
              </div>
              {userEditMode && (
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  style={{ display: "none" }}
                />
              )}
            </div>

            <div className="flex-1">
              <h3
                className={`text-base font-bold mb-0.5 ${isDark ? "text-white" : "text-gray-900"
                  }`}
              >
                {user?.first_name} {user?.last_name}
              </h3>
              <p
                className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"
                  }`}
              >
                {user?.email}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              {userEditMode ? (
                <>
                  <Button
                    variant="outline"
                    onClick={handleCancelUserEdit}
                    disabled={isUpdatingUser}
                    className={`h-9 px-4 text-xs ${isDark
                      ? "border-gray-600 text-gray-300 hover:bg-gray-800"
                      : "border-gray-300 text-gray-700 hover:bg-gray-50"
                      }`}
                  >
                    Cancel
                  </Button>
                  <Button
                    className="bg-[#00437A] hover:bg-[#003366] text-white h-9 px-4 text-xs"
                    onClick={handleUpdateUserProfile}
                    disabled={isUpdatingUser}
                  >
                    {isUpdatingUser ? "Saving..." : "Update Profile"}
                  </Button>
                </>
              ) : (
                <Button
                  className="bg-[#00437A] hover:bg-[#003366] text-white h-9 px-4 text-xs"
                  onClick={handleUserEditClick}
                >
                  Edit Profile
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Form Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              className={`block text-[11px] font-medium ${isDark ? "text-gray-300" : "text-gray-700"
                }`}
            >
              First Name <span className="text-red-500">*</span>
            </label>
            <Input
              id="firstName"
              placeholder="Enter first name"
              value={firstName}
              onChange={(e) => {
                setFirstName(e.target.value);
                if (errorsUser.firstName)
                  setErrorsUser((prev) => ({ ...prev, firstName: undefined }));
              }}
              disabled={!userEditMode}
              className={`${isDark
                ? "bg-gray-800 border-gray-600 text-white"
                : "bg-gray-50 border-gray-300 text-gray-900"
                } transition-all`}
            />
            {errorsUser.firstName && (
              <p className="text-red-500 text-xs mt-1">
                {errorsUser.firstName}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              className={`block text-[11px] font-medium ${isDark ? "text-gray-300" : "text-gray-700"
                }`}
            >
              Last Name <span className="text-red-500">*</span>
            </label>
            <Input
              id="lastName"
              placeholder="Enter last name"
              value={lastName}
              onChange={(e) => {
                setLastName(e.target.value);
                if (errorsUser.lastName)
                  setErrorsUser((prev) => ({ ...prev, lastName: undefined }));
              }}
              disabled={!userEditMode}
              className={`${isDark
                ? "bg-gray-800 border-gray-600 text-white"
                : "bg-gray-50 border-gray-300 text-gray-900"
                } transition-all`}
            />
            {errorsUser.lastName && (
              <p className="text-red-500 text-xs mt-1">{errorsUser.lastName}</p>
            )}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label
              className={`block text-[11px] font-medium ${isDark ? "text-gray-300" : "text-gray-700"
                }`}
            >
              Email Address <span className="text-red-500">*</span>
            </label>
            <Input
              id="email"
              type="email"
              placeholder="Enter email address"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errorsUser.email)
                  setErrorsUser((prev) => ({ ...prev, email: undefined }));
              }}
              disabled={!userEditMode}
              className={`${isDark
                ? "bg-gray-800 border-gray-600 text-white"
                : "bg-gray-50 border-gray-300 text-gray-900"
                } transition-all`}
            />
            {errorsUser.email && (
              <p className="text-red-500 text-xs mt-1">{errorsUser.email}</p>
            )}
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label
              className={`block text-[11px] font-medium ${isDark ? "text-gray-300" : "text-gray-700"
                }`}
            >
              Phone Number <span className="text-red-500">*</span>
            </label>
            <Input
              id="phn_number"
              type="tel"
              placeholder="Enter phone number"
              value={phn_number}
              onChange={(e) => {
                setPhn_number(e.target.value);
                if (errorsUser.phn_number)
                  setErrorsUser((prev) => ({ ...prev, phn_number: undefined }));
              }}
              disabled={!userEditMode}
              className={`${isDark
                ? "bg-gray-800 border-gray-600 text-white"
                : "bg-gray-50 border-gray-300 text-gray-900"
                } transition-all`}
            />
            {errorsUser.phn_number && (
              <p className="text-red-500 text-xs mt-1">
                {errorsUser.phn_number}
              </p>
            )}
          </div>
        </div>
      </div>
      <ForgetPassword />
      {/* <Button
        className="bg-[#00437A] hover:bg-[#003366] text-white h-9 px-4 text-xs"
        onClick={handleFetchUserTokenCount}
        disabled={isLoadingToken}
      >
        {isLoadingToken ? "Loading..." : "Get Token Usage"}
      </Button> */}

      {tokenUsage && (
        <div
          className={`rounded-2xl p-4 mt-4 backdrop-blur-sm border ${isDark
            ? "bg-gray-900/50 border-gray-700/50 text-gray-200"
            : "bg-white/50 border-gray-200/50 text-gray-900"
            }`}
        >
          <h3 className="text-base font-semibold mb-2">Token Usage</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col items-center justify-center p-3 rounded-xl bg-gradient-to-br from-blue-100/30 to-purple-100/30 dark:from-blue-800/30 dark:to-purple-800/30">
              <p className="text-xs font-medium">Total Tokens</p>
              <p className="text-lg font-bold">{tokenUsage.total_tokens}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const handleFetchUserTokenCount = async () => {
    try {
      if (!user?.id) {
        toast.error("User ID not found");
        return;
      }

      setIsLoadingToken(true);

      const payload = {
        user_id: user.id,
      };

      console.log("Sending payload to fetch token count:", payload);

      const response = await axiosInstance.post(
        `${import.meta.env.VITE_API_AUTH_URL}/userToken`,
        payload
      );

      const tokenData = response?.data;

      console.log(" Token count API response:", tokenData);

      if (tokenData?.status) {
        toast.success("Token usage fetched successfully!");
        // You can update state with token usage details
        setTokenUsage(tokenData.token_usage);
      } else {
        toast.error("Failed to fetch token usage");
      }
    } catch (error) {
      console.error(" Error fetching token usage:", error);
      toast.error("Failed to fetch token usage. Please try again.");
    } finally {
      setIsLoadingToken(false);
    }
  };

  return (
    <div
      className={`w-full h-full min-h-screen transition-all duration-300 ${isDark ? "bg-black" : "bg-gray-50"
        }`}
    >
      {/* Header */}
      <div
        className={`sticky top-0 z-40 backdrop-blur-xl border-b ${isDark
          ? "bg-black/80 border-gray-700/50"
          : "bg-white/80 border-gray-200/50"
          }`}
      >
        <div className="p-3">
          <div className="flex items-center gap-4 mb-6">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center ${isDark
                ? "bg-gradient-to-br from-blue-900/50 to-purple-900/50"
                : "bg-gradient-to-br from-blue-100 to-purple-100"
                }`}
            >
              <SettingsIcon
                className={`w-6 h-6 ${isDark ? "text-blue-400" : "text-blue-600"
                  }`}
              />
            </div>
            <div>
              <h1
                className={`text-xl font-bold ${isDark ? "text-white" : "text-gray-900"
                  }`}
              >
                Settings
              </h1>
              {/* <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                Manage your account, database connections, and user settings
              </p> */}
            </div>
          </div>

          {/* Tab Navigation */}
          <div
            className="flex gap-1 rounded-xl backdrop-blur-sm border w-full"
            style={{
              background: isDark
                ? "linear-gradient(145deg, rgba(17, 24, 39, 0.8), rgba(31, 41, 55, 0.4))"
                : "linear-gradient(145deg, rgba(255, 255, 255, 0.8), rgba(249, 250, 251, 0.4))",
              borderColor: isDark
                ? "rgba(75, 85, 99, 0.3)"
                : "rgba(229, 231, 235, 0.5)",
            }}
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;

              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-medium text-sm transition-all duration-300 flex-1
          ${isActive
                      ? "bg-[#00437A] text-white shadow-md"
                      : isDark
                        ? "text-gray-400 hover:text-white hover:bg-gray-800/40"
                        : "text-gray-600 hover:text-gray-900 hover:bg-gray-100/40"
                    }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? "text-white" : ""}`} />
                  <span className="hidden sm:block">{tab.label}</span>

                  {isActive && (
                    <div className="absolute inset-0 rounded-lg bg-[#00437A]/20 animate-pulse" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="p-3">
        <div className="max-w-6xl mx-auto">
          <div className="animate-fade-in">
            {activeTab === "account" && renderAccountTab()}
            {activeTab === "database" && <DatabaseConnectionSettings />}
            {activeTab === "users" && (
              <UserManagement currentUser={{ role: user?.role }} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
