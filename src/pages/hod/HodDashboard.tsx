import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getApplicationsForHod, processHodDecision } from '../../services/firestoreService';
import { downloadMedicalLeavePDF, printMedicalLeavePDF } from '../../services/pdfService';
import { MedicalApplication } from '../../types';
import { getCanonicalDepartment } from '../../utils/deanRouting';
import { formatDoctorName } from '../../utils/formatters';
import { 
  Building2, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  ExternalLink, 
  Download, 
  FileText, 
  AlertCircle, 
  Search,
  X
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const HodDashboard: React.FC = () => {
  const { userProfile, currentUser } = useAuth();
  const navigate = useNavigate();

  const hodName = userProfile?.name || 'Dr. HOD';
  const hodCanonicalDept = getCanonicalDepartment(
    userProfile?.departmentId || userProfile?.departmentName || userProfile?.department || 'CSE'
  );

  const [applications, setApplications] = useState<MedicalApplication[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'pending' | 'history'>('pending');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Selected application for detail view / approval modal
  const [selectedApp, setSelectedApp] = useState<MedicalApplication | null>(null);
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchApplications = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const data = await getApplicationsForHod({
        uid: currentUser?.uid || userProfile?.uid || '',
        departmentId: hodCanonicalDept.departmentId,
        departmentName: hodCanonicalDept.departmentName,
        department: hodCanonicalDept.departmentName
      });
      setApplications(data);
    } catch (err: any) {
      console.error('Error fetching HOD applications:', err);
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

  const pendingApps = applications.filter(a => a.status === 'hod_pending');
  const processedApps = applications.filter(a => a.status !== 'hod_pending');

  const filteredApps = (activeTab === 'pending' ? pendingApps : processedApps).filter(a =>
    a.registrationNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.diseaseName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleApprove = async (app: MedicalApplication) => {
    if (!app.id) return;
    setProcessingId(app.id);
    setActionError(null);

    const hodUid = currentUser?.uid || userProfile?.uid || '';
    try {
      await processHodDecision(
        app.id,
        'approved',
        { uid: hodUid, name: hodName },
        ''
      );

      setSelectedApp(null);
      await fetchApplications();
    } catch (err: any) {
      console.error('HOD approval error:', err);
      setActionError(err.message || 'Failed to process approval.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectConfirm = async () => {
    if (!selectedApp || !selectedApp.id) return;
    if (!rejectionReason.trim()) {
      setActionError('Please provide a reason for rejecting the application.');
      return;
    }

    setProcessingId(selectedApp.id);
    setActionError(null);

    const hodUid = currentUser?.uid || userProfile?.uid || '';
    try {
      await processHodDecision(
        selectedApp.id,
        'rejected',
        { uid: hodUid, name: hodName },
        rejectionReason.trim()
      );

      setSelectedApp(null);
      setIsRejecting(false);
      setRejectionReason('');
      await fetchApplications();
    } catch (err: any) {
      console.error('HOD rejection error:', err);
      setActionError(err.message || 'Failed to process rejection.');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl border border-blue-900/50 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 text-xs font-bold text-amber-400 uppercase tracking-widest bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
            <Building2 className="w-3.5 h-3.5" />
            <span>HOD / Department Coordinator Portal</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif tracking-tight text-white">
            Welcome, <span className="text-amber-400">{hodName}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 flex items-center space-x-2">
            <span className="font-semibold text-slate-200">Assigned Department:</span>
            <span className="bg-blue-900/60 px-2.5 py-0.5 rounded text-amber-300 font-mono text-xs border border-blue-700 font-bold">
              {hodCanonicalDept.departmentName} ({hodCanonicalDept.departmentId})
            </span>
          </p>
        </div>
      </div>

      {/* Tabs and Search Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center space-x-2">
          <button
            onClick={() => { setActiveTab('pending'); setSelectedApp(null); }}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center space-x-2 ${
              activeTab === 'pending'
                ? 'bg-blue-900 text-white shadow'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>Pending Approvals ({pendingApps.length})</span>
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
            <span>Processed History ({processedApps.length})</span>
          </button>
        </div>

        {/* Search */}
        <form 
          onSubmit={(e) => e.preventDefault()}
          className="flex items-center space-x-2 w-full sm:w-auto"
        >
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search reg no, name, disease..."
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

      {/* Main Content List */}
      {loading ? (
        <div className="bg-white rounded-xl p-12 text-center space-y-3 border border-slate-200">
          <div className="w-8 h-8 border-3 border-blue-900 border-t-amber-500 rounded-full animate-spin mx-auto"></div>
          <p className="text-xs font-medium text-slate-600">Loading {hodCanonicalDept.departmentName} applications...</p>
        </div>
      ) : filteredApps.length === 0 ? (
        <div className="bg-white rounded-xl p-12 text-center space-y-3 border border-slate-200 shadow-sm">
          <FileText className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">
            No {activeTab === 'pending' ? 'Pending' : 'Processed'} Applications Found
          </h3>
          <p className="text-xs text-slate-500">
            There are currently no medical applications matching your criteria for {hodCanonicalDept.departmentName} ({hodCanonicalDept.departmentId}).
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

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="text-[11px] text-slate-400">Department:</span>
                    <span className="font-semibold text-blue-900">{app.departmentName || app.departmentId}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="text-[11px] text-slate-400">Leave Dates:</span>
                    <span className="font-semibold text-slate-800">{app.medicalStartDate} to {app.medicalEndDate}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="text-[11px] text-slate-400">Disease / Cause:</span>
                    <span className="font-medium text-slate-800 truncate max-w-[150px]">{app.diseaseName}</span>
                  </div>
                </div>

                {/* Workflow Status Badge */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Workflow Status:</span>
                  {app.status === 'hod_pending' && (
                    <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded flex items-center space-x-1">
                      <Clock className="w-3 h-3" />
                      <span>Pending HOD Review</span>
                    </span>
                  )}
                  {app.status === 'dean_pending' && (
                    <span className="text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded flex items-center space-x-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>HOD Approved (Pending Dean)</span>
                    </span>
                  )}
                  {app.status === 'dean_approved' && (
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded flex items-center space-x-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>Fully Approved</span>
                    </span>
                  )}
                  {app.status === 'hod_rejected' && (
                    <span className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded flex items-center space-x-1">
                      <XCircle className="w-3 h-3 text-rose-600" />
                      <span>HOD Rejected</span>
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

              {/* Action Buttons */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  onClick={() => setSelectedApp(app)}
                  className="px-3 py-1.5 rounded bg-blue-900 hover:bg-blue-950 text-white font-medium text-xs cursor-pointer flex items-center space-x-1"
                >
                  <FileText className="w-3.5 h-3.5 text-amber-400" />
                  <span>Review Details</span>
                </button>

                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => downloadMedicalLeavePDF(app)}
                    className="p-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                    title="Download PDF"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  {app.medicalProofUrl && (
                    <a
                      href={app.medicalProofUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded bg-slate-100 hover:bg-slate-200 text-amber-700 cursor-pointer"
                      title="View Proof"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* APPLICATION DETAIL & APPROVAL MODAL */}
      {selectedApp && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl border border-slate-200 my-8">
            
            {/* Modal Header */}
            <div className="flex justify-between items-start border-b border-slate-200 pb-4">
              <div>
                <span className="text-xs font-bold text-amber-600 uppercase tracking-widest bg-amber-50 px-2.5 py-0.5 rounded border border-amber-200">
                  HOD Application Review
                </span>
                <h2 className="text-xl font-bold font-serif text-slate-900 mt-1">
                  Medical Leave for {selectedApp.studentName}
                </h2>
                <p className="text-xs text-slate-500 font-mono">
                  Reg No: {selectedApp.registrationNumber} • Dept: {selectedApp.departmentName} ({selectedApp.departmentId})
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

            {/* Modal Content */}
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[11px] text-slate-400">Programme & Sem:</span>
                  <p className="font-semibold text-slate-800">{selectedApp.programme} (Sem {selectedApp.semester})</p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400">Medical Leave Period:</span>
                  <p className="font-semibold text-amber-800">{selectedApp.medicalStartDate} to {selectedApp.medicalEndDate}</p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400">Doctor Name:</span>
                  <p className="font-medium text-slate-800">{formatDoctorName(selectedApp.doctorName)}</p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400">Hospital / Clinic:</span>
                  <p className="font-medium text-slate-800">{selectedApp.hospitalName}</p>
                </div>
                <div className="col-span-2">
                  <span className="text-[11px] text-slate-400">Disease / Reason:</span>
                  <p className="font-semibold text-slate-900">{selectedApp.diseaseName}</p>
                </div>
              </div>

              {/* Proof Link & PDF actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-blue-50 rounded-xl border border-blue-100">
                <div className="flex items-center space-x-2">
                  <ExternalLink className="w-4 h-4 text-amber-600" />
                  <span className="font-semibold text-blue-950">Medical Proof Document:</span>
                </div>
                
                <div className="flex items-center space-x-2">
                  {selectedApp.medicalProofUrl ? (
                    <a
                      href={selectedApp.medicalProofUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded bg-blue-900 text-white font-medium text-xs hover:bg-blue-950 transition-colors"
                    >
                      View Cloudinary Proof Certificate ↗
                    </a>
                  ) : (
                    <span className="text-slate-400">No URL uploaded</span>
                  )}
                  <button
                    onClick={() => downloadMedicalLeavePDF(selectedApp)}
                    className="px-3 py-1.5 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 font-medium text-xs"
                  >
                    PDF Form
                  </button>
                </div>
              </div>

              {/* HOD Status / Decision Record */}
              {selectedApp.hodApproval && selectedApp.hodApproval.decision && (
                <div className={`p-4 rounded-xl border ${
                  selectedApp.hodApproval.decision === 'approved' 
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950' 
                    : 'bg-rose-50 border-rose-200 text-rose-950'
                }`}>
                  <p className="font-bold flex items-center space-x-2 text-sm">
                    {selectedApp.hodApproval.decision === 'approved' ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>HOD Approved</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-600" />
                        <span>HOD Rejected</span>
                      </>
                    )}
                  </p>
                  <p className="mt-1 text-xs opacity-90">
                    By: {selectedApp.hodApproval.approvedByName || 'HOD'} on {new Date(selectedApp.hodApproval.approvedAt || '').toLocaleString()}
                  </p>
                  {selectedApp.hodApproval.reason && (
                    <p className="mt-1 text-xs font-medium">Rejection Reason: {selectedApp.hodApproval.reason}</p>
                  )}
                </div>
              )}

              {/* Rejection Input Box if HOD clicked Reject */}
              {isRejecting && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-3">
                  <label className="block font-semibold text-rose-950 text-xs">
                    Please enter the official reason for rejecting this application: *
                  </label>
                  <textarea
                    rows={3}
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="e.g. Medical proof does not meet university criteria / dates conflict with examination."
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

            {/* Modal Actions */}
            {selectedApp.status === 'hod_pending' && !isRejecting && (
              <div className="pt-4 border-t border-slate-200 flex items-center justify-end space-x-3">
                <button
                  onClick={() => setIsRejecting(true)}
                  className="px-5 py-2.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-900 font-bold text-xs transition-all cursor-pointer flex items-center space-x-1.5"
                >
                  <XCircle className="w-4 h-4 text-rose-700" />
                  <span>Reject Application</span>
                </button>

                <button
                  onClick={() => handleApprove(selectedApp)}
                  disabled={processingId === selectedApp.id}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow hover:shadow-lg transition-all cursor-pointer flex items-center space-x-1.5 disabled:opacity-60"
                >
                  {processingId === selectedApp.id ? (
                    <span>Processing Approval...</span>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-white" />
                      <span>Approve & Forward to Dean</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
