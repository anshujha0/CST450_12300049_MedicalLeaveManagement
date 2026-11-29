import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';
import { Shield, Lock, Mail, LogIn, AlertCircle, GraduationCap, UserCheck, Briefcase, Eye, EyeOff } from 'lucide-react';

export const AdminLogin: React.FC = () => {
  const [selectedRole, setSelectedRole] = useState<'hod' | 'dean' | 'admin'>('hod');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { loginAdminOrStaff } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await loginAdminOrStaff(email, password, selectedRole);
      
      let targetPath = '/admin/dashboard';
      if (selectedRole === 'hod') targetPath = '/hod/dashboard';
      else if (selectedRole === 'dean') targetPath = '/dean/dashboard';

      const from = (location.state as any)?.from?.pathname || targetPath;
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please verify credentials and selected role.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 bg-slate-900 text-slate-100">
      <div className="w-full max-w-md space-y-8">
        {/* DAV University Admin Badge */}
        <div className="text-center space-y-3">
          <div className="inline-flex p-3 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 shadow-inner">
            <Shield className="w-10 h-10 text-amber-400" />
          </div>
          <h2 className="text-2xl font-bold font-serif text-white tracking-tight">
            Administrative Portal
          </h2>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            DAV University Jalandhar • HOD, Dean & System Admin Approval Portal
          </p>
        </div>

        {/* Form Card */}
        <div className="bg-slate-800 p-8 rounded-xl shadow-2xl border border-slate-700 space-y-6">
          
          {/* ROLE SELECTOR */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Select Administrative Role *
            </label>
            <div className="grid grid-cols-3 gap-2 p-1 bg-slate-900 rounded-lg border border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => { setSelectedRole('hod'); setError(null); }}
                className={`py-2 px-1 rounded-md font-semibold transition-all flex flex-col items-center justify-center space-y-1 cursor-pointer ${
                  selectedRole === 'hod'
                    ? 'bg-amber-500 text-slate-950 shadow-md font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                <span>HOD / Coordinator</span>
              </button>

              <button
                type="button"
                onClick={() => { setSelectedRole('dean'); setError(null); }}
                className={`py-2 px-1 rounded-md font-semibold transition-all flex flex-col items-center justify-center space-y-1 cursor-pointer ${
                  selectedRole === 'dean'
                    ? 'bg-amber-500 text-slate-950 shadow-md font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Briefcase className="w-4 h-4" />
                <span>Dean</span>
              </button>

              <button
                type="button"
                onClick={() => { setSelectedRole('admin'); setError(null); }}
                className={`py-2 px-1 rounded-md font-semibold transition-all flex flex-col items-center justify-center space-y-1 cursor-pointer ${
                  selectedRole === 'admin'
                    ? 'bg-amber-500 text-slate-950 shadow-md font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Shield className="w-4 h-4" />
                <span>System Admin</span>
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-lg bg-rose-950/80 border border-rose-800 text-rose-200 text-xs flex items-start space-x-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                {selectedRole === 'hod' && 'HOD Email Address'}
                {selectedRole === 'dean' && 'Dean Email Address'}
                {selectedRole === 'admin' && 'Administrator Email'}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    selectedRole === 'hod' ? 'hod.cse@davuniversity.org' :
                    selectedRole === 'dean' ? 'dean.cst@davuniversity.org' : 'admin@davuniversity.org'
                  }
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition-colors"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-10 py-2.5 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 px-4 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-sm shadow hover:shadow-lg transition-all flex items-center justify-center space-x-2 disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></div>
                  <span>Verifying Role & Credentials...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4 text-slate-950" />
                  <span>Login to {selectedRole.toUpperCase()} Dashboard</span>
                </>
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-700/60 text-center">
            <Link 
              to="/student/login" 
              className="inline-flex items-center space-x-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors px-3 py-1.5 rounded bg-slate-900/60 border border-slate-700"
            >
              <GraduationCap className="w-3.5 h-3.5 text-blue-400" />
              <span>Back to Student Login</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
