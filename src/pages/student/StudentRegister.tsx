import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, ShieldAlert, LogIn, Shield, Info } from 'lucide-react';

export const StudentRegister: React.FC = () => {
  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 bg-slate-50">
      <div className="w-full max-w-md space-y-8">
        {/* DAV University Branding */}
        <div className="text-center space-y-3">
          <div className="inline-flex p-3 rounded-full bg-blue-900/10 text-blue-950 border border-blue-900/20 shadow-sm">
            <GraduationCap className="w-10 h-10 text-blue-900" />
          </div>
          <h2 className="text-2xl font-bold font-serif text-slate-900 tracking-tight">
            Student Registration Notice
          </h2>
          <p className="text-xs text-slate-600 max-w-sm mx-auto">
            DAV University Medical Leave Portal • Official Account Provisioning Policy
          </p>
        </div>

        {/* Notice Card */}
        <div className="bg-white p-8 rounded-xl shadow-md border border-slate-200 space-y-6">
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-3">
            <div className="flex items-center space-x-2 text-amber-800 font-bold text-sm">
              <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
              <span>Public Self-Registration Disabled</span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              In accordance with DAV University data governance policies, student accounts are provisioned <strong>strictly by University Administration</strong> from official academic enrollment rosters.
            </p>
          </div>

          <div className="space-y-3 text-xs text-slate-600">
            <div className="flex items-start space-x-2.5">
              <Info className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" />
              <span>
                <strong>Already enrolled?</strong> Your account has been provisioned. Log in using your official University Registration Number and default password.
              </span>
            </div>
            <div className="flex items-start space-x-2.5">
              <Info className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" />
              <span>
                <strong>Need an account?</strong> Contact your Department Coordinator or the University Administrative Office for account access.
              </span>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <Link
              to="/student/login"
              className="w-full py-3 px-4 rounded-lg bg-blue-900 hover:bg-blue-950 text-white text-sm font-semibold shadow hover:shadow-md transition-all flex items-center justify-center space-x-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-amber-400" />
              <span>Go to Student Login</span>
            </Link>

            <Link
              to="/admin/login"
              className="w-full py-2.5 px-4 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200 transition-all flex items-center justify-center space-x-2 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-amber-600" />
              <span>Switch to University Admin Login</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
