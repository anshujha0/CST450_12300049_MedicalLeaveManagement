import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { GraduationCap, Lock, LogIn, AlertCircle, Shield, Eye, EyeOff } from 'lucide-react';

export const StudentLogin: React.FC = () => {
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { loginStudent } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!registrationNumber.trim()) {
      setError('Please enter your University Registration Number.');
      return;
    }

    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await loginStudent(registrationNumber, password);
      const from = (location.state as any)?.from?.pathname || '/student/dashboard';
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check your Registration Number and Password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 bg-slate-50">
      <div className="w-full max-w-md space-y-8">
        {/* DAV University Branding Badge */}
        <div className="text-center space-y-3">
          <div className="inline-flex p-3 rounded-full bg-blue-900/10 text-blue-950 border border-blue-900/20 shadow-sm">
            <GraduationCap className="w-10 h-10 text-blue-900" />
          </div>
          <h2 className="text-2xl font-bold font-serif text-slate-900 tracking-tight">
            Student Medical Portal Login
          </h2>
          <p className="text-xs text-slate-600 max-w-sm mx-auto">
            DAV University Jalandhar • Enter your Registration Number to access the medical leave application system
          </p>
        </div>

        {/* Card */}
        <div className="bg-white p-8 rounded-xl shadow-md border border-slate-200 space-y-6">
          {error && (
            <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start space-x-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="regNo" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                University Registration Number
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <input
                  id="regNo"
                  type="text"
                  required
                  value={registrationNumber}
                  onChange={(e) => setRegistrationNumber(e.target.value)}
                  placeholder="e.g. 2026CSE001"
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 uppercase font-mono tracking-wider transition-colors"
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Enter your official DAV University registration ID
              </p>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 px-4 rounded-lg bg-blue-900 hover:bg-blue-950 text-white text-sm font-semibold shadow hover:shadow-md transition-all flex items-center justify-center space-x-2 disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Logging in...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4 text-amber-400" />
                  <span>Student Login</span>
                </>
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100 flex flex-col space-y-3 text-center text-xs">
            <p className="text-slate-500">
              Student accounts are provisioned by DAV University Administration.
              <br />
              <span className="text-slate-400 text-[11px]">Contact your Department Coordinator if you need login assistance.</span>
            </p>
            
            <div className="pt-2">
              <Link 
                to="/admin/login" 
                className="inline-flex items-center space-x-1.5 text-xs text-slate-500 hover:text-slate-800 transition-colors px-3 py-1.5 rounded bg-slate-100 border border-slate-200 hover:border-slate-300"
              >
                <Shield className="w-3.5 h-3.5 text-amber-600" />
                <span>Switch to University Admin Login</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
