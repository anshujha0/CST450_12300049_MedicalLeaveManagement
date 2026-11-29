import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getApplicationsForDean, processDeanDecision, calculateStudentSemesterConsumedDays } from '../../services/firestoreService';
import { downloadMedicalLeavePDF } from '../../services/pdfService';
import { MedicalApplication } from '../../types';
import { getCanonicalDeanCategory, DeanCategory } from '../../utils/deanRouting';
import { formatDoctorName, getDatesInRange, formatDisplayDate } from '../../utils/formatters';
import { 
  Briefcase, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  ExternalLink, 
  Download, 
  FileText, 
  AlertCircle, 
  Search,
  Calendar,
  CheckSquare,
  Square,
  ShieldCheck,
  Sparkles,
  X
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const DeanDashboard: React.FC = () => {
  const { userProfile, currentUser } = useAuth();
  const navigate = useNavigate();

  const deanName = userProfile?.name || 'Dr. Dean';
  const canonicalDean = getCanonicalDeanCategory(
    userProfile?.deanCategoryId || userProfile?.deanCategoryName || userProfile?.deanCategory || 'Computer Science & Technology'
  );
  const deanCategory = canonicalDean.deanCategoryName as DeanCategory;

  const [applications, setApplications] = useState<MedicalApplication[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'pending' | 'special' | 'history'>('pending');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Selected application for detail modal
  const [selectedApp, setSelectedApp] = useState<MedicalApplication | null>(null);
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Multi-day selection approval states
  const [approvingApp, setApprovingApp] = useState<MedicalApplication | null>(null);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [approvalRemarks, setApprovalRemarks] = useState('');

  const fetchApplications = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const data = await getApplicationsForDean({
        uid: currentUser?.uid || userProfile?.uid || '',
        deanCategoryId: canonicalDean.deanCategoryId,
        deanCategoryName: canonicalDean.deanCategoryName,
        deanCategory: deanCategory
      });
      setApplications(data);
    } catch (err: any) {
      console.error('Error fetching Dean applications:', err);
      setFetchError(err.message || 'Failed to load applications from database.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userProfile) {
      fetchApplications();
    }
  }, [userProfile]);

  const getStudentRemainingQuota = (app: MedicalApplication): { alreadyConsumed: number; remainingQuota: number } => {
    const studentApps = applications.filter(a => 
      (a.studentUid === app.studentUid || a.registrationNumber === app.registrationNumber) &&
      String(a.semester || '1').trim() === String(app.semester || '1').trim()
    );
    const alreadyConsumed = calculateStudentSemesterConsumedDays(studentApps, app.semester || '1', app.id);
    const remainingQuota = Math.max(0, 15 - alreadyConsumed);
    return { alreadyConsumed, remainingQuota };
  };

  const isSpecialCaseApp = (app: MedicalApplication): boolean => {
    if (app.isSpecialCase || app.deanApproval?.isSpecialCase) return true;
    const { alreadyConsumed } = getStudentRemainingQuota(app);
    return alreadyConsumed >= 15;
  };

  // Dean applications grouped by workflow and special cases
  const pendingApps = applications.filter(a => a.status === 'dean_pending');
  const specialCaseApps = pendingApps.filter(a => isSpecialCaseApp(a));
  const standardPendingApps = pendingApps.filter(a => !isSpecialCaseApp(a));
  const processedApps = applications.filter(a => a.status === 'dean_approved' || a.status === 'dean_rejected');

  const currentTabApps = activeTab === 'pending'
    ? standardPendingApps
    : activeTab === 'special'
      ? specialCaseApps
      : processedApps;

  const filteredApps = currentTabApps.filter(a =>
    a.registrationNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.diseaseName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (a.departmentName || a.department || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const openApprovalModal = (app: MedicalApplication) => {
    setApprovingApp(app);
    const { alreadyConsumed, remainingQuota } = getStudentRemainingQuota(app);
    const isSpecial = alreadyConsumed >= 15 || Boolean(app.isSpecialCase);
    const range = getDatesInRange(app.medicalStartDate, app.medicalEndDate);
    if (isSpecial) {
      setSelectedDates(range);
    } else {
      setSelectedDates(range.slice(0, remainingQuota));
    }
    setApprovalRemarks('');
    setActionError(null);
  };

  const handleDateToggle = (dateStr: string) => {
    if (!approvingApp) return;
    const { alreadyConsumed, remainingQuota } = getStudentRemainingQuota(approvingApp);
    const isSpecial = alreadyConsumed >= 15 || Boolean(approvingApp.isSpecialCase);

    setSelectedDates(prev => {
      if (prev.includes(dateStr)) {
        return prev.filter(d => d !== dateStr);
      } else {
        if (!isSpecial && prev.length >= remainingQuota) {
          setActionError(`Cannot select more than ${remainingQuota} day(s). Student has already used ${alreadyConsumed} of the standard 15-day semester quota.`);
          return prev;
        }
        setActionError(null);
        return [...prev, dateStr].sort();
      }
    });
  };

  const handleSelectAllDates = () => {
    if (!approvingApp) return;
    const { alreadyConsumed, remainingQuota } = getStudentRemainingQuota(approvingApp);
    const isSpecial = alreadyConsumed >= 15 || Boolean(approvingApp.isSpecialCase);
    const range = getDatesInRange(approvingApp.medicalStartDate, approvingApp.medicalEndDate);

    if (isSpecial) {
      setSelectedDates(range);
      setActionError(null);
    } else {
      setSelectedDates(range.slice(0, remainingQuota));
      if (range.length > remainingQuota) {
        setActionError(`Pre-selected the maximum available ${remainingQuota} day(s) allowed by the 15-day semester quota.`);
      } else {
        setActionError(null);
      }
    }
  };

  const handleClearAllDates = () => {
    setSelectedDates([]);
  };

  const handleConfirmApproval = async () => {
    if (!approvingApp || !approvingApp.id) return;
    if (selectedDates.length === 0) {
      setActionError('Please select at least one day to approve for medical leave.');
      return;
    }

    const { alreadyConsumed, remainingQuota } = getStudentRemainingQuota(approvingApp);
    const isSpecial = alreadyConsumed >= 15 || Boolean(approvingApp.isSpecialCase);

    if (!isSpecial && selectedDates.length > remainingQuota) {
      setActionError(`Cannot approve ${selectedDates.length} days. Maximum allowed for student this semester is ${remainingQuota} days.`);
      return;
    }

    setProcessingId(approvingApp.id);
    setActionError(null);

    const deanUid = currentUser?.uid || userProfile?.uid || '';
    try {
      await processDeanDecision(
        approvingApp.id,
        'approved',
        { uid: deanUid, name: deanName },
        approvalRemarks.trim(),
        selectedDates,
        isSpecial
      );

      setApprovingApp(null);
      setSelectedApp(null);
      await fetchApplications();
    } catch (err: any) {
      console.error('Dean approval error:', err);
      setActionError(err.message || 'Failed to process Dean approval.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectConfirm = async () => {
    if (!selectedApp || !selectedApp.id) return;
    if (!rejectionReason.trim()) {
      setActionError('Please enter a valid rejection reason.');
      return;
    }

    setProcessingId(selectedApp.id);
    setActionError(null);

    const deanUid = currentUser?.uid || userProfile?.uid || '';
    try {
      await processDeanDecision(
        selectedApp.id,
        'rejected',
        { uid: deanUid, name: deanName },
        rejectionReason.trim()
      );

      setSelectedApp(null);
      setIsRejecting(false);
      setRejectionReason('');
      await fetchApplications();
    } catch (err: any) {
      console.error('Dean rejection error:', err);
      setActionError(err.message || 'Failed to process Dean rejection.');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-950 via-slate-900 to-blue-950 rounded-2xl p-6 sm:p-8 text-white shadow-xl border border-blue-900/50 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 text-xs font-bold text-amber-400 uppercase tracking-widest bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
            <Briefcase className="w-3.5 h-3.5" />
            <span>Dean Final Approval Portal</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif tracking-tight text-white">
            Welcome, <span className="text-amber-400">{deanName}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 flex items-center space-x-2">
            <span className="font-semibold text-slate-200">Assigned Dean Category:</span>
            <span className="bg-amber-500/20 text-amber-300 font-mono text-xs px-2.5 py-0.5 rounded border border-amber-500/30 font-bold">
              {canonicalDean.deanCategoryName} ({canonicalDean.deanCategoryId})
            </span>
          </p>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => { setActiveTab('pending'); setSelectedApp(null); }}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center space-x-2 ${
              activeTab === 'pending'
                ? 'bg-blue-900 text-white shadow'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>Awaiting Dean Approval ({standardPendingApps.length})</span>
          </button>

          <button
            onClick={() => { setActiveTab('special'); setSelectedApp(null); }}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center space-x-2 ${
              activeTab === 'special'
                ? 'bg-purple-900 text-white shadow'
                : 'bg-purple-50 text-purple-900 hover:bg-purple-100 border border-purple-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
            <span>Special Case Medicals ({specialCaseApps.length})</span>
          </button>

          <button
            onClick={() => { setActiveTab('history'); setSelectedApp(null); }}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center space-x-2 ${
              activeTab === 'history'
                ? 'bg-blue-900 text-white shadow'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-amber-400" />
            <span>Processed Decisions ({processedApps.length})</span>
          </button>
        </div>

        <form 
          onSubmit={(e) => e.preventDefault()}
          className="flex items-center space-x-2 w-full sm:w-auto"
        >
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search student, reg no, department..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="px-3 py-2 bg-blue-900 hover:bg-blue-950 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer shrink-0 flex items-center space-x-1 shadow-sm"
            title="Search"
          >
            <Search className="w-3.5 h-3.5 text-amber-400" />
            <span>Search</span>
          </button>
        </form>
      </div>

      {/* Fetch Error Alert */}
      {fetchError && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between shadow-sm">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{fetchError}</span>
          </div>
          <button
            onClick={() => fetchApplications()}
            className="text-xs font-semibold text-rose-900 underline hover:no-underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main List */}
      {loading ? (
        <div className="bg-white rounded-xl p-12 text-center space-y-3 border border-slate-200">
          <div className="w-8 h-8 border-3 border-blue-900 border-t-amber-500 rounded-full animate-spin mx-auto"></div>
          <p className="text-xs font-medium text-slate-600">Loading {canonicalDean.deanCategoryName} applications...</p>
        </div>
      ) : filteredApps.length === 0 ? (
        <div className="bg-white rounded-xl p-12 text-center space-y-3 border border-slate-200 shadow-sm">
          <FileText className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">
            No {activeTab === 'pending' ? 'Pending Dean' : 'Processed'} Applications Found
          </h3>
          <p className="text-xs text-slate-500">
            There are currently no applications awaiting Dean approval in {canonicalDean.deanCategoryName} ({canonicalDean.deanCategoryId}).
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredApps.map((app) => (
            <div
              key={app.id}
              className="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all p-5 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex justify-between items-start border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-900 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                      {app.programme} • Sem {app.semester}
                    </span>
                    <h3 className="text-sm font-bold font-serif text-slate-900 mt-1">
                      {app.studentName}
                    </h3>
                    <p className="text-xs font-mono font-semibold text-amber-700">
                      Reg: {app.registrationNumber}
                    </p>
                  </div>

                  <span className="text-[11px] text-slate-400 flex items-center space-x-1">
                    <Clock className="w-3 h-3" />
                    <span>{new Date(app.createdAt).toLocaleDateString()}</span>
                  </span>
                </div>

                {/* HOD Approval Badge */}
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs space-y-0.5">
                  <div className="flex items-center space-x-1.5 font-bold text-[11px] text-emerald-800">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>HOD Approved</span>
                  </div>
                  <p className="text-[10px] text-emerald-900">
                    Approved by: <span className="font-semibold">{app.hodApproval?.approvedByName || 'HOD'}</span> ({app.departmentName || app.departmentId})
                  </p>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="text-[11px] text-slate-400">Leave Period:</span>
                    <span className="font-semibold text-slate-800">{app.medicalStartDate} to {app.medicalEndDate}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="text-[11px] text-slate-400">Disease / Cause:</span>
                    <span className="font-medium text-slate-800 truncate max-w-[140px]">{app.diseaseName}</span>
                  </div>
                </div>

                {/* Status Badge */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Final Status:</span>
                  {app.status === 'dean_pending' && (
                    <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded flex items-center space-x-1">
                      <Clock className="w-3 h-3" />
                      <span>Pending Dean</span>
                    </span>
                  )}
                  {app.status === 'dean_approved' && (
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded flex items-center space-x-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>
                        Granted ({(app.deanApproval?.approvedDates || app.approvedDates)?.length || 'All'} Days)
                      </span>
                    </span>
                  )}
                  {app.status === 'dean_rejected' && (
                    <span className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded flex items-center space-x-1">
                      <XCircle className="w-3 h-3 text-rose-600" />
                      <span>Dean Rejected</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  onClick={() => setSelectedApp(app)}
                  className="px-3 py-1.5 rounded bg-blue-900 hover:bg-blue-950 text-white font-medium text-xs cursor-pointer flex items-center space-x-1"
                >
                  <FileText className="w-3.5 h-3.5 text-amber-400" />
                  <span>Review & Decide</span>
                </button>

                <button
                  onClick={() => downloadMedicalLeavePDF(app)}
                  className="p-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  title="Download PDF"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* DEAN DETAIL & APPROVAL MODAL */}
      {selectedApp && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl border border-slate-200 my-8">
            
            {/* Header */}
            <div className="flex justify-between items-start border-b border-slate-200 pb-4">
              <div>
                <span className="text-xs font-bold text-amber-600 uppercase tracking-widest bg-amber-50 px-2.5 py-0.5 rounded border border-amber-200">
                  Dean Approval Review
                </span>
                <h2 className="text-xl font-bold font-serif text-slate-900 mt-1">
                  Medical Leave for {selectedApp.studentName}
                </h2>
                <p className="text-xs text-slate-500 font-mono">
                  Reg No: {selectedApp.registrationNumber} • Category: {selectedApp.assignedDeanCategoryName} ({selectedApp.assignedDeanCategoryId})
                </p>
              </div>

              <button
                onClick={() => { setSelectedApp(null); setIsRejecting(false); setRejectionReason(''); setActionError(null); }}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1 rounded-full hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            {actionError && (
              <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{actionError}</span>
              </div>
            )}

            <div className="space-y-4 text-xs">
              {/* HOD Verification Box */}
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-1">
                <div className="flex items-center space-x-2 font-bold text-emerald-900 text-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Verified & Approved by Relevant HOD</span>
                </div>
                <p className="text-xs">
                  HOD Name: <strong>{selectedApp.hodApproval?.approvedByName || 'HOD'}</strong>
                </p>
                <p className="text-xs">
                  Department: <strong>{selectedApp.departmentName} ({selectedApp.departmentId})</strong>
                </p>
                <p className="text-[11px] text-emerald-800">
                  Approved Date: {new Date(selectedApp.hodApproval?.approvedAt || '').toLocaleString()}
                </p>
              </div>

              {/* Student Application Summary */}
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[11px] text-slate-400">Programme:</span>
                  <p className="font-semibold text-slate-800">{selectedApp.programme} (Sem {selectedApp.semester})</p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400">Medical Dates:</span>
                  <p className="font-semibold text-amber-800">{selectedApp.medicalStartDate} to {selectedApp.medicalEndDate}</p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400">Doctor & Hospital:</span>
                  <p className="font-medium text-slate-800">{formatDoctorName(selectedApp.doctorName)} ({selectedApp.hospitalName})</p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400">Disease / Cause:</span>
                  <p className="font-semibold text-slate-900">{selectedApp.diseaseName}</p>
                </div>
              </div>

              {/* Proof Link */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-blue-50 rounded-xl border border-blue-100">
                <span className="font-semibold text-blue-950">Medical Proof Certificate:</span>
                {selectedApp.medicalProofUrl ? (
                  <a
                    href={selectedApp.medicalProofUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded bg-blue-900 text-white font-medium text-xs hover:bg-blue-950 transition-colors"
                  >
                    Open Cloudinary Document ↗
                  </a>
                ) : (
                  <span className="text-slate-400">Not Uploaded</span>
                )}
              </div>

              {/* Existing Dean Decision status */}
              {selectedApp.deanApproval && selectedApp.deanApproval.decision && (
                <div className={`p-4 rounded-xl border ${
                  selectedApp.deanApproval.decision === 'approved' 
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950' 
                    : 'bg-rose-50 border-rose-200 text-rose-950'
                }`}>
                  <p className="font-bold flex items-center space-x-2 text-sm">
                    {selectedApp.deanApproval.decision === 'approved' ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Dean Approved (Medical Leave Granted)</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-600" />
                        <span>Dean Rejected</span>
                      </>
                    )}
                  </p>
                  <p className="mt-1 text-xs opacity-90">
                    By: {selectedApp.deanApproval.approvedByName || 'Dean'} on {new Date(selectedApp.deanApproval.approvedAt || '').toLocaleString()}
                  </p>
                  {selectedApp.deanApproval.reason && (
                    <p className="mt-1 text-xs font-medium">Remarks: {selectedApp.deanApproval.reason}</p>
                  )}
                  {selectedApp.deanApproval.decision === 'approved' && (selectedApp.deanApproval.approvedDates || selectedApp.approvedDates) && (
                    <div className="mt-3 pt-2.5 border-t border-emerald-200/60">
                      <p className="text-[11px] font-bold text-emerald-900 mb-1.5 flex items-center justify-between">
                        <span>Selected & Approved Days:</span>
                        <span className="bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-bold">
                          {(selectedApp.deanApproval.approvedDates || selectedApp.approvedDates || []).length} Days Granted
                        </span>
                      </p>
                      <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1 bg-white/70 rounded-lg border border-emerald-200">
                        {(selectedApp.deanApproval.approvedDates || selectedApp.approvedDates || []).map((date) => (
                          <span
                            key={date}
                            className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-900 border border-emerald-300"
                          >
                            {formatDisplayDate(date)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Rejection Prompt */}
              {isRejecting && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-3">
                  <label className="block font-semibold text-rose-950 text-xs">
                    Please enter the official reason for Dean rejection: *
                  </label>
                  <textarea
                    rows={3}
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="e.g. Medical leave cannot be granted for the submitted dates."
                    className="w-full p-2.5 bg-white border border-rose-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  />
                  <div className="flex items-center justify-end space-x-2">
                    <button
                      onClick={() => setIsRejecting(false)}
                      className="px-3 py-1.5 rounded bg-slate-200 text-slate-700 font-medium text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleRejectConfirm}
                      disabled={processingId === selectedApp.id}
                      className="px-4 py-1.5 rounded bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs cursor-pointer shadow"
                    >
                      {processingId === selectedApp.id ? 'Saving Rejection...' : 'Confirm Rejection'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Actions */}
            {selectedApp.status === 'dean_pending' && !isRejecting && (
              <div className="pt-4 border-t border-slate-200 flex items-center justify-end space-x-3">
                <button
                  onClick={() => setIsRejecting(true)}
                  className="px-5 py-2.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-900 font-bold text-xs transition-all cursor-pointer flex items-center space-x-1.5"
                >
                  <XCircle className="w-4 h-4 text-rose-700" />
                  <span>Reject Application</span>
                </button>

                <button
                  onClick={() => openApprovalModal(selectedApp)}
                  disabled={processingId === selectedApp.id}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow hover:shadow-lg transition-all cursor-pointer flex items-center space-x-1.5 disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4 text-white" />
                  <span>Select Days & Approve Leave</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {/* DEAN MULTI-DAY SELECTION APPROVAL MODAL */}
      {approvingApp && (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 sm:p-7 space-y-5 shadow-2xl border border-slate-200 my-8">
            {/* Header */}
            <div className="flex justify-between items-start border-b border-slate-200 pb-3">
              <div>
                <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-widest bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
                  Select Days for Approval
                </span>
                <h2 className="text-lg font-bold font-serif text-slate-900 mt-1">
                  Approve Medical Days for {approvingApp.studentName}
                </h2>
                <p className="text-xs text-slate-500 font-mono">
                  Reg No: {approvingApp.registrationNumber} • {approvingApp.departmentName}
                </p>
              </div>

              <button
                onClick={() => { setApprovingApp(null); setActionError(null); }}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {actionError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{actionError}</span>
              </div>
            )}

            {/* Requested Range Overview */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block font-semibold">Requested Leave Period:</span>
                <span className="font-bold text-slate-800">
                  {formatDisplayDate(approvingApp.medicalStartDate)} to {formatDisplayDate(approvingApp.medicalEndDate)}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 block font-semibold">Total Requested:</span>
                <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                  {getDatesInRange(approvingApp.medicalStartDate, approvingApp.medicalEndDate).length} Days
                </span>
              </div>
            </div>

            {/* Semester Quota Status & Special Case Banner */}
            {(() => {
              const { alreadyConsumed, remainingQuota } = getStudentRemainingQuota(approvingApp);
              const isSpecial = alreadyConsumed >= 15 || Boolean(approvingApp.isSpecialCase);

              if (isSpecial) {
                return (
                  <div className="p-4 bg-purple-50 border border-purple-300 rounded-xl space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-purple-950 flex items-center space-x-1.5">
                        <Sparkles className="w-4 h-4 text-purple-700 shrink-0" />
                        <span>Special Case Medical Request (Quota Full: {alreadyConsumed}/15 Days Used)</span>
                      </span>
                      <span className="text-[10px] font-bold text-purple-900 bg-purple-200/80 px-2.5 py-0.5 rounded-full border border-purple-300">
                        Dean Discretionary Review
                      </span>
                    </div>
                    <p className="text-purple-900 leading-relaxed">
                      This student has reached their standard 15-day semester quota for Semester {approvingApp.semester || '1'}. As Faculty Dean, you may exercise discretionary authority to select and grant medical leave days for this special case.
                    </p>
                  </div>
                );
              }

              return (
                <div className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                  remainingQuota <= 5
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-blue-50/60 border-blue-200 text-blue-900'
                }`}>
                  <div className="flex items-center space-x-2">
                    <ShieldCheck className="w-4 h-4 shrink-0 text-blue-900" />
                    <div>
                      <span className="font-bold block">
                        Semester {approvingApp.semester || '1'} Medical Quota (Max 15 Days):
                      </span>
                      <span className="text-[11px] opacity-80">
                        {alreadyConsumed} day(s) previously approved in this semester
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="font-bold text-xs bg-white px-2.5 py-1 rounded-md border border-current shadow-2xs">
                      {remainingQuota} Day{remainingQuota === 1 ? '' : 's'} Remaining
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Selection Instruction & Quick Actions */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-800">
                    Click on days to selectively grant or exclude:
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    You can select any random days within the requested medical leave window.
                  </p>
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleSelectAllDates}
                    className="text-[11px] font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded border border-blue-200 cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={handleClearAllDates}
                    className="text-[11px] font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded border border-slate-200 cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              {/* Date Chips Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto p-1 border border-slate-200 rounded-xl bg-slate-50/50">
                {getDatesInRange(approvingApp.medicalStartDate, approvingApp.medicalEndDate).map((dateStr) => {
                  const isSelected = selectedDates.includes(dateStr);
                  return (
                    <button
                      key={dateStr}
                      type="button"
                      onClick={() => handleDateToggle(dateStr)}
                      className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer flex items-center space-x-2 ${
                        isSelected
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-950 shadow-2xs font-semibold'
                          : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300 opacity-75'
                      }`}
                    >
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span className="text-xs truncate">
                        {formatDisplayDate(dateStr)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Count Summary Badge */}
            <div className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
              selectedDates.length > 0 
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950' 
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}>
              <span className="font-semibold">
                {selectedDates.length > 0 ? 'Selected for Official Approval:' : 'No Days Selected:'}
              </span>
              <span className="font-bold px-2 py-0.5 rounded bg-white border border-current">
                {selectedDates.length} of {getDatesInRange(approvingApp.medicalStartDate, approvingApp.medicalEndDate).length} Days Approved
              </span>
            </div>

            {/* Optional Remarks */}
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-slate-700">
                Approval Remarks / Note for Student (Optional):
              </label>
              <input
                type="text"
                value={approvalRemarks}
                onChange={(e) => setApprovalRemarks(e.target.value)}
                placeholder="e.g. Approved specific days as recommended by doctor certificate"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            {/* Modal Actions */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={() => setApprovingApp(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmApproval}
                disabled={selectedDates.length === 0 || processingId === approvingApp.id}
                className={`px-5 py-2 rounded-xl font-bold text-xs shadow hover:shadow-lg transition-all cursor-pointer flex items-center space-x-1.5 disabled:opacity-50 disabled:cursor-not-allowed ${
                  (approvingApp.isSpecialCase || getStudentRemainingQuota(approvingApp).alreadyConsumed >= 15)
                    ? 'bg-purple-700 hover:bg-purple-600 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                {processingId === approvingApp.id ? (
                  <span>Processing Approval...</span>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-white" />
                    <span>
                      {(approvingApp.isSpecialCase || getStudentRemainingQuota(approvingApp).alreadyConsumed >= 15)
                        ? `Confirm Special Case Approval (${selectedDates.length} Days)`
                        : `Confirm Approval (${selectedDates.length} Days)`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
