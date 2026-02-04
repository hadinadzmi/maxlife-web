import { useState } from 'react';
import { Activity, User, Lock, Eye, EyeOff } from 'lucide-react';

interface LoginProps {
  onLogin: () => void;
}

export function Login({ onLogin }: LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    // Simple validation - in real app, this would be API call
    setTimeout(() => {
      if (username && password) {
        onLogin();
      } else {
        setError('Please enter both username and password');
        setIsLoading(false);
      }
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-slate-50 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Animated GPS Route Lines Background */}
      <svg className="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          {/* Gradient for routes */}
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

        {/* Route Line 1 */}
        <path
          d="M -200 300 Q 200 200, 600 400 T 1400 300"
          fill="none"
          stroke="url(#routeGradient1)"
          strokeWidth="3"
          strokeDasharray="20 15"
        >
          <animate
            attributeName="stroke-dashoffset"
            from="0"
            to="70"
            dur="3s"
            repeatCount="indefinite"
          />
        </path>

        {/* Route Line 2 */}
        <path
          d="M 1600 200 Q 1200 350, 800 250 T 0 400"
          fill="none"
          stroke="url(#routeGradient2)"
          strokeWidth="2.5"
          strokeDasharray="15 20"
        >
          <animate
            attributeName="stroke-dashoffset"
            from="0"
            to="-70"
            dur="4s"
            repeatCount="indefinite"
          />
        </path>

        {/* Route Line 3 */}
        <path
          d="M 300 -100 Q 500 300, 700 500 T 900 900"
          fill="none"
          stroke="url(#routeGradient3)"
          strokeWidth="2"
          strokeDasharray="10 25"
        >
          <animate
            attributeName="stroke-dashoffset"
            from="0"
            to="70"
            dur="5s"
            repeatCount="indefinite"
          />
        </path>

        {/* Route Line 4 */}
        <path
          d="M -100 600 Q 400 550, 800 650 T 1500 600"
          fill="none"
          stroke="url(#routeGradient1)"
          strokeWidth="2.5"
          strokeDasharray="18 12"
          opacity="0.6"
        >
          <animate
            attributeName="stroke-dashoffset"
            from="0"
            to="60"
            dur="4.5s"
            repeatCount="indefinite"
          />
        </path>

        {/* Route Line 5 */}
        <path
          d="M 1200 -50 Q 900 200, 600 100 T 200 300"
          fill="none"
          stroke="url(#routeGradient2)"
          strokeWidth="2"
          strokeDasharray="12 18"
          opacity="0.5"
        >
          <animate
            attributeName="stroke-dashoffset"
            from="0"
            to="-60"
            dur="6s"
            repeatCount="indefinite"
          />
        </path>

        {/* GPS Pins/Nodes */}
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
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl mb-4 shadow-lg relative">
            <Activity className="w-8 h-8 text-white" />
            {/* Pulse ring */}
            <div className="absolute inset-0 rounded-2xl bg-blue-600 animate-ping opacity-20"></div>
          </div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">MaxLife</h1>
          <p className="text-slate-600">Emergency Response Command Center</p>
        </div>

        {/* Login Card */}
        <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-xl border border-slate-200 p-8">
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Welcome Back</h2>
          <p className="text-slate-600 mb-6">Sign in to access the command center</p>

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
              className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 disabled:from-blue-400 disabled:to-blue-500 text-white font-semibold py-3 rounded-xl transition-all shadow-lg hover:shadow-xl disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Signing in...
                </>
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          {/* Demo Credentials Hint */}
          <div className="mt-6 p-4 bg-blue-50 rounded-xl border border-blue-200">
            <p className="text-xs font-semibold text-blue-900 mb-1">Demo Access:</p>
            <p className="text-xs text-blue-700">Enter any username and password to access the system</p>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center mt-6">
          <p className="text-sm text-slate-500">
            Need help? <a href="#" className="text-blue-600 hover:text-blue-700 font-semibold">Contact Support</a>
          </p>
          <p className="text-xs text-slate-400 mt-2">
            © 2026 MaxLife Emergency Response System. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}
