import React from 'react';
import { ShieldCheck, FileText, CheckCircle2 } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-slate-900 border-t border-slate-800 text-slate-400 text-xs py-8 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pb-6 border-b border-slate-800">
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-slate-200 font-serif">DAV University Office of Academic Affairs</h4>
            <p className="text-slate-400 text-xs leading-relaxed">
              Medical leave applications submitted through this portal generate an official DAV University form. Physical hard copy submission with medical certificate is required for offline approval.
            </p>
          </div>
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-slate-200 font-serif">Submission Instructions</h4>
            <ul className="space-y-1 text-slate-400 text-xs">
              <li className="flex items-center space-x-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>Fill online medical leave form completely</span>
              </li>
              <li className="flex items-center space-x-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>Upload valid doctor certificate proof</span>
              </li>
              <li className="flex items-center space-x-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>Print generated A4 PDF and submit at university office</span>
              </li>
            </ul>
          </div>
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-slate-200 font-serif">Portal Guidelines</h4>
            <p className="text-slate-400 text-xs leading-relaxed">
              No online approval status is issued. Medical leave decisions are processed offline by the university office upon verification of original physical documents.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-between items-center text-slate-500 text-[11px] space-y-2 sm:space-y-0">
          <p>© {new Date().getFullYear()} DAV University, Jalandhar. All rights reserved.</p>
          <div className="flex items-center space-x-4">
            <span className="flex items-center space-x-1 text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Cloudinary Proof Storage</span>
            </span>
            <span className="flex items-center space-x-1 text-slate-400">
              <FileText className="w-3.5 h-3.5 text-amber-400" />
              <span>A4 PDF Application Format</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
