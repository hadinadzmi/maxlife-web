"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ToastContainer } from "@/components/Toast";

type ToastItem = { id: string; message: string; type: "success" | "error" };

export default function SettingsPage() {
  const router = useRouter();
  const { isAuthenticated, isInitializing, user: currentUser } = useAuth();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = (message: string, type: ToastItem["type"]) => {
    const id = Math.random().toString(36).slice(2, 10);
    setToasts((prev) => [...prev, { id, message, type }]);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  };

  const isFormValid = useMemo(() => {
    if (!oldPassword || !newPassword || !confirmPassword) return false;
    return newPassword === confirmPassword && newPassword.length >= 6;
  }, [oldPassword, newPassword, confirmPassword]);

  useEffect(() => {
    if (isInitializing) return;
    if (!isAuthenticated) {
      router.push("/login");
    }
  }, [isInitializing, isAuthenticated, router]);

  if (isInitializing || !isAuthenticated) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentUser?.id) {
      addToast("Missing user information. Please sign in again.", "error");
      return;
    }

    if (!oldPassword || !newPassword || !confirmPassword) {
      addToast("Please fill in all fields.", "error");
      return;
    }

    if (newPassword !== confirmPassword) {
      addToast("New password and confirmation do not match.", "error");
      return;
    }

    if (newPassword.length < 6) {
      addToast("Password must be at least 6 characters.", "error");
      return;
    }

    try {
      setIsSubmitting(true);

      await apiRequest(`/admin/change/password/${currentUser.id}`, {
        method: "PUT",
        body: JSON.stringify({
          oldPassword,
          newPassword,
          confirmPassword,
        }),
      });

      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      addToast("Password updated successfully.", "success");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to update password.";
      addToast(message, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <AppHeader />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Security Settings</CardTitle>
            <CardDescription>Update your password for this account.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <label htmlFor="oldPassword" className="text-sm font-medium text-gray-700">
                  Current Password
                </label>
                <Input
                  id="oldPassword"
                  type="password"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  placeholder="Enter current password"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="newPassword" className="text-sm font-medium text-gray-700">
                  New Password
                </label>
                <Input
                  id="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="confirmPassword" className="text-sm font-medium text-gray-700">
                  Confirm New Password
                </label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                />
              </div>

              <div className="flex items-center gap-3">
                <Button type="submit" disabled={!isFormValid || isSubmitting}>
                  {isSubmitting ? "Updating..." : "Update Password"}
                </Button>
                <span className="text-xs text-muted-foreground">Minimum 6 characters.</span>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </div>
  );
}
