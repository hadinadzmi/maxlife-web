"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Activity, User, Lock, Eye, EyeOff } from "lucide-react";
import Image from "next/image";
import Logo from "../public/images/itmax-life-icon.png";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { login, isAuthenticated, user } = useAuth();


  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role === "admin") {
        router.push("/dashboard");
      } else if (user.role === "user") {
        router.push("/dashboard");
      }
    }
  }, [isAuthenticated, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const success = await login(username, password);
      if (success) {
        // user will be redirected by useEffect
      } else {
        setError("Invalid username or password. Please try again.");
      }
    } catch (err) {
      setError("Unable to connect to the server. Please check your connection.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-slate-50 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Animated GPS Route Lines Background */}
      <svg className="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="routeGradient1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style={{ stopColor: '#3b82f6', stopOpacity: 0 }} />
            <stop offset="50%" style={{ stopColor: '#3b82f6', stopOpacity: 0.3 }} />
            <stop offset="100%" style={{ stopColor: '#3b82f6', stopOpacity: 0 }} />
          </linearGradient>
          <linearGradient id="routeGradient2" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" style={{ stopColor: '#06b6d4', stopOpacity: 0 }} />
            <stop offset="50%" style={{ stopColor: '#06b6d4', stopOpacity: 0.25 }} />
            <stop offset="100%" style={{ stopColor: '#06b6d4', stopOpacity: 0 }} />
          </linearGradient>
          <linearGradient id="routeGradient3" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" style={{ stopColor: '#2563eb', stopOpacity: 0 }} />
            <stop offset="50%" style={{ stopColor: '#2563eb', stopOpacity: 0.2 }} />
            <stop offset="100%" style={{ stopColor: '#2563eb', stopOpacity: 0 }} />
          </linearGradient>
        </defs>
        <path d="M -200 300 Q 200 200, 600 400 T 1400 300" fill="none" stroke="url(#routeGradient1)" strokeWidth="3" strokeDasharray="20 15">
          <animate attributeName="stroke-dashoffset" from="0" to="70" dur="3s" repeatCount="indefinite" />
        </path>
        <path d="M 1600 200 Q 1200 350, 800 250 T 0 400" fill="none" stroke="url(#routeGradient2)" strokeWidth="2.5" strokeDasharray="15 20">
          <animate attributeName="stroke-dashoffset" from="0" to="-70" dur="4s" repeatCount="indefinite" />
        </path>
        <path d="M 300 -100 Q 500 300, 700 500 T 900 900" fill="none" stroke="url(#routeGradient3)" strokeWidth="2" strokeDasharray="10 25">
          <animate attributeName="stroke-dashoffset" from="0" to="70" dur="5s" repeatCount="indefinite" />
        </path>
        <path d="M -100 600 Q 400 550, 800 650 T 1500 600" fill="none" stroke="url(#routeGradient1)" strokeWidth="2.5" strokeDasharray="18 12" opacity="0.6">
          <animate attributeName="stroke-dashoffset" from="0" to="60" dur="4.5s" repeatCount="indefinite" />
        </path>
        <path d="M 1200 -50 Q 900 200, 600 100 T 200 300" fill="none" stroke="url(#routeGradient2)" strokeWidth="2" strokeDasharray="12 18" opacity="0.5">
          <animate attributeName="stroke-dashoffset" from="0" to="-60" dur="6s" repeatCount="indefinite" />
        </path>
        <circle cx="20%" cy="30%" r="4" fill="#3b82f6" opacity="0.4">
          <animate attributeName="opacity" values="0.4;0.8;0.4" dur="2s" repeatCount="indefinite" />
        </circle>
        <circle cx="80%" cy="70%" r="4" fill="#06b6d4" opacity="0.4">
          <animate attributeName="opacity" values="0.4;0.9;0.4" dur="2.5s" repeatCount="indefinite" />
        </circle>
        <circle cx="60%" cy="20%" r="3" fill="#2563eb" opacity="0.3">
          <animate attributeName="opacity" values="0.3;0.7;0.3" dur="3s" repeatCount="indefinite" />
        </circle>
        <circle cx="30%" cy="80%" r="3" fill="#3b82f6" opacity="0.35">
          <animate attributeName="opacity" values="0.35;0.75;0.35" dur="2.8s" repeatCount="indefinite" />
        </circle>
        <circle cx="90%" cy="40%" r="3" fill="#06b6d4" opacity="0.3">
          <animate attributeName="opacity" values="0.3;0.65;0.3" dur="3.2s" repeatCount="indefinite" />
        </circle>
      </svg>

      <div className="w-full max-w-md relative z-10">
        {/* Logo and Header */}
        <div className="text-center mb-8">
          <Image src={Logo} alt="MaxLife Logo" width={300} height={300} className="mx-auto mb-4" />
          <p
            className="text-2xl font-extrabold mb-2 tracking-tight bg-clip-text text-transparent animate-gradient-move"
            style={{
              backgroundImage: 'linear-gradient(270deg, #00A7E9, #0091D7, #0077C0, #00A7E9)',
              backgroundSize: '200% auto',
            }}
          >
            Emergency Medical Services
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-xl border border-slate-200 p-8">
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Welcome Back</h2>
          <p className="text-slate-600 mb-6">Sign in to access the MaxLife EMS</p>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Username Field */}
            <div>
              <label htmlFor="username" className="block text-sm font-semibold text-slate-700 mb-2">
                Username
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username"
                  className="w-full pl-11 pr-4 py-3 border-2 border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label htmlFor="password" className="block text-sm font-semibold text-slate-700 mb-2">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-11 pr-12 py-3 border-2 border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Eye className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3">
                <p className="text-sm text-red-600 text-center">{error}</p>
              </div>
            )}

            {/* Remember Me & Forgot Password */}
            <div className="flex items-center justify-between">
              <label className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-2 focus:ring-blue-500/20"
                />
                <span className="ml-2 text-sm text-slate-700">Remember me</span>
              </label>
              <button
                type="button"
                className="text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors"
              >
                Forgot password?
              </button>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="group relative w-full overflow-hidden rounded-xl py-3.5 font-medium tracking-tight text-white transition-all duration-300 active:scale-[0.98] disabled:opacity-70"
              style={{
                background: `linear-gradient(135deg, #00A7E9 0%, #0091D7 50%, #0077C0 100%)`,
                boxShadow: '0 4px 15px -3px rgba(0, 145, 215, 0.3)'
              }}
            >
              {/* Animated Shimmer Overlay */}
              <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-1000 group-hover:translate-x-full" />

              <div className="relative flex items-center justify-center gap-3">
                {isLoading ? (
                  <div className="flex items-center gap-3">
                    {/* Minimalist Ring Spinner */}
                    <div className="relative h-5 w-5">
                      <div className="absolute inset-0 rounded-full border-2 border-white/20"></div>
                      <div className="absolute inset-0 rounded-full border-2 border-t-white animate-spin"></div>
                    </div>
                    <span className="opacity-90">Processing...</span>
                  </div>
                ) : (
                  <>
                    <span>Sign In</span>
                    {/* Minimalist Arrow - subtle premium touch */}
                    <svg
                      className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1"
                      fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5"
                    >
                      <path d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                    </svg>
                  </>
                )}
              </div>
            </button>
          </form>
        </div>

        {/* Footer */}
        <div className="text-center mt-6">
          <p className="text-sm text-slate-500">
            Need help? <a href="#" className="text-blue-600 hover:text-blue-700 font-semibold">Contact Support</a>
          </p>
          <p className="text-xs text-slate-400 mt-2">
            © 2026 MaxLife Emergency Medical System. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}
