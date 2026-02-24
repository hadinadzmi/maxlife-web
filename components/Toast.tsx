"use client";

import { useEffect } from "react";
import { X, CheckCircle, AlertCircle } from "lucide-react";

interface ToastProps {
  message: string;
  type: "success" | "error";
  onClose: () => void;
  autoCloseDuration?: number;
}

export function Toast({ message, type, onClose, autoCloseDuration = 3000 }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(onClose, autoCloseDuration);
    return () => clearTimeout(timer);
  }, [onClose, autoCloseDuration]);

  const bgColor = type === "success" ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200";
  const textColor = type === "success" ? "text-green-800" : "text-red-800";
  const Icon = type === "success" ? CheckCircle : AlertCircle;

  return (
    <div className={`fixed top-4 right-4 ${bgColor} border rounded-lg p-4 shadow-lg z-50 flex items-start gap-3 max-w-sm animate-slideDown`}>
      <Icon className={`h-5 w-5 flex-shrink-0 mt-0.5 ${textColor}`} />
      <div className="flex-1">
        <p className={`${textColor} text-sm font-medium`}>{message}</p>
      </div>
      <button
        onClick={onClose}
        className={`${textColor} hover:opacity-75 flex-shrink-0`}
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function ToastContainer({ toasts, onRemove }: { toasts: Array<{ id: string; message: string; type: "success" | "error" }>; onRemove: (id: string) => void }) {
  return (
    <>
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          message={toast.message}
          type={toast.type}
          onClose={() => onRemove(toast.id)}
        />
      ))}
    </>
  );
}
