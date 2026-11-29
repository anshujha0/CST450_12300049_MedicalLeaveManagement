import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { LogOut, Shield, GraduationCap, Building2, Briefcase, UserCheck, KeyRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ChangePasswordModal } from './ChangePasswordModal';

export const Header: React.FC = () => {
  const { userProfile, logout } = useAuth();
  const navigate = useNavigate();
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/student/login');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-40 shadow-md">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-blue-950 via-slate-900 to-blue-950 border-b border-blue-900/50 py-1.5 px-4 text-xs">
        <div className="max-w-7xl mx-auto flex justify-between items-center text-slate-300">
          <div className="flex items-center space-x-3">
            <span className="font-semibold text-amber-400">DAV UNIVERSITY JALANDHAR</span>
            <span className="hidden sm:inline text-slate-500">•</span>
            <span className="hidden sm:inline text-slate-300">Official Academic Medical Leave Portal</span>
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-slate-400 text-[11px]">Accredited & Established under Punjab State Act</span>
          </div>
        </div>
      </div>

      {/* Main Header Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link to="/" className="flex items-center space-x-3 group">
            <div className="w-11 h-11 rounded-lg bg-white p-1 shadow-inner flex items-center justify-center border border-amber-500/40">
              <img 
                src="/dav-logo.jpg" 
                alt="DAV University Logo" 
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                  (e.target as HTMLElement).nextElementSibling?.classList.remove('hidden');
                }}
              />
              <Building2 className="w-7 h-7 text-blue-900 hidden" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-serif text-xl font-bold tracking-tight text-white group-hover:text-amber-400 transition-colors">
                  DAV UNIVERSITY
                </span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  Medical Portal
                </span>
              </div>
              <p className="text-xs text-slate-400 font-sans">
                Official Student Medical Leave Management
              </p>
            </div>
          </Link>
        </div>

        {/* User profile & Single Unified Logout */}
        {userProfile && (
          <div className="flex items-center space-x-4">
            <div className="hidden md:flex items-center space-x-3 px-3 py-1.5 rounded-md bg-slate-800/80 border border-slate-700">
              {userProfile.role === 'admin' && <Shield className="w-4 h-4 text-amber-400" />}
              {userProfile.role === 'hod' && <UserCheck className="w-4 h-4 text-amber-400" />}
              {userProfile.role === 'dean' && <Briefcase className="w-4 h-4 text-amber-400" />}
              {userProfile.role === 'student' && <GraduationCap className="w-4 h-4 text-blue-400" />}
              
              <div className="text-left text-xs">
                <p className="font-semibold text-slate-200">
                  {userProfile.role === 'admin' && (userProfile.email || 'Administrator')}
                  {userProfile.role === 'hod' && (userProfile.name || userProfile.email || 'HOD Coordinator')}
                  {userProfile.role === 'dean' && (userProfile.name || userProfile.email || 'Dean')}
                  {userProfile.role === 'student' && (userProfile.registrationNumber ? `Reg: ${userProfile.registrationNumber}` : 'Student')}
                </p>
                <p className="text-[10px] text-amber-400 font-medium">
                  {userProfile.role === 'admin' && 'University Administrator'}
                  {userProfile.role === 'hod' && `HOD • ${userProfile.department || 'Department'}`}
                  {userProfile.role === 'dean' && `Dean • ${userProfile.deanCategory || 'Category'}`}
                  {userProfile.role === 'student' && 'Enrolled Student'}
                </p>
              </div>
            </div>

            <button
              onClick={() => setIsPasswordModalOpen(true)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 hover:border-slate-600 text-xs font-medium transition-all cursor-pointer"
              title="Change Account Password"
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Change Password</span>
            </button>

            <button
              onClick={handleLogout}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-rose-950/40 text-slate-300 hover:text-rose-300 border border-slate-700 hover:border-rose-800/50 text-xs font-medium transition-all cursor-pointer"
              title="Logout"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-400" />
              <span>Logout</span>
            </button>
          </div>
        )}
      </div>

      {/* Change Password Modal */}
      <ChangePasswordModal 
        isOpen={isPasswordModalOpen} 
        onClose={() => setIsPasswordModalOpen(false)} 
      />
    </header>
  );
};
