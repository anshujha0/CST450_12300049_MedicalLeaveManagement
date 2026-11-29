import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getStudentApplications, calculateStudentSemesterConsumedDays } from '../../services/firestoreService';
import { downloadMedicalLeavePDF, printMedicalLeavePDF } from '../../services/pdfService';
import { MedicalApplication, ApplicationWorkflowStatus } from '../../types';
import { formatDoctorName, formatDisplayDate } from '../../utils/formatters';
import { 
  PlusCircle, 
  FileText, 
  Download, 
  Printer, 
  ExternalLink, 
  Calendar, 
  User, 
  Building2, 
  Clock, 
  CheckCircle2,
  XCircle,
  AlertCircle,
  GraduationCap,
  ShieldCheck,
  Activity,
  Sparkles
} from 'lucide-react';
import { Link } from 'react-router-dom';

export const StudentDashboard: React.FC = () => {
  const { userProfile, currentUser } = useAuth();
  const [applications, setApplications] = useState<MedicalApplication[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSemester, setSelectedSemester] = useState<string>('1');

  const regNo = userProfile?.registrationNumber || '2026CSE001';
  const studentUid = currentUser?.uid || userProfile?.uid || '';

  const fetchApps = async () => {
    setLoading(true);
    setError(null);
    try {
      if (studentUid) {
        const data = await getStudentApplications(studentUid);
        setApplications(data);
        if (data.length > 0 && data[0]?.semester) {
          setSelectedSemester(String(data[0].semester));
        }
      }
    } catch (err: any) {
      console.error('Error fetching student applications:', err);
      setError(err.message || 'Failed to load medical leave applications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApps();
  }, [studentUid]);

  const renderTimeline = (app: MedicalApplication) => {
    const status: ApplicationWorkflowStatus = app.status || 'hod_pending';
    const submittedDateStr = new Date(app.createdAt).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const isHodApproved = status === 'dean_pending' || status === 'dean_approved' || status === 'dean_rejected';
    const isHodRejected = status === 'hod_rejected';
    const isHodPending = status === 'submitted' || status === 'hod_pending';

    const isDeanApproved = status === 'dean_approved';
    const isDeanRejected = status === 'dean_rejected';
    const isDeanPending = status === 'dean_pending';

    return (
      <div className="bg-slate-50 p-4 sm:p-5 rounded-xl border border-slate-200 space-y-4 text-xs">
        <div className="flex justify-between items-center border-b border-slate-200 pb-2">
          <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
            Approval Workflow Timeline
          </span>
          <span className="font-mono text-[10px] text-slate-400">ID: {app.id || 'ML-APP'}</span>
        </div>

        {/* STEPPER CONTAINER */}
        <div className="space-y-4">
          
          {/* STEP 1: Application Submitted */}
          <div className="flex items-start space-x-3">
            <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold shrink-0 mt-0.5">
              ✓
            </div>
            <div>
              <p className="font-bold text-slate-900">Application Submitted</p>
              <p className="text-[11px] text-slate-500">{submittedDateStr}</p>
            </div>
          </div>

          {/* STEP 2: HOD / Coordinator Review */}
          <div className="flex items-start space-x-3">
            {isHodApproved && (
              <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold shrink-0 mt-0.5">
                ✓
              </div>
            )}
            {isHodRejected && (
              <div className="w-6 h-6 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center font-bold shrink-0 mt-0.5">
                ✕
              </div>
            )}
            {isHodPending && (
              <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold shrink-0 mt-0.5 animate-pulse">
                ⏳
              </div>
            )}

            <div>
              <p className="font-bold text-slate-900">
                HOD / Coordinator Review
                {isHodApproved && <span className="text-emerald-700 ml-1.5 font-normal">(Approved)</span>}
                {isHodRejected && <span className="text-rose-700 ml-1.5 font-normal">(Rejected)</span>}
                {isHodPending && <span className="text-amber-700 ml-1.5 font-normal">(Pending)</span>}
              </p>

              {isHodApproved && (
                <div className="text-[11px] text-slate-600 mt-0.5">
                  <p>Approved by: <strong>{app.hodApproval?.approvedByName || 'HOD'}</strong> ({app.department})</p>
                  <p className="text-slate-400">Date: {new Date(app.hodApproval?.approvedAt || '').toLocaleDateString()}</p>
                </div>
              )}

              {isHodRejected && (
                <div className="text-[11px] text-rose-800 bg-rose-50 p-2 rounded border border-rose-200 mt-1 space-y-0.5">
                  <p className="font-bold">Reason for Rejection:</p>
                  <p>{app.hodApproval?.reason || 'Medical proof does not meet requirements.'}</p>
                </div>
              )}

              {isHodPending && (
                <div className="text-[11px] text-amber-800 mt-1 space-y-0.5">
                  <p className="font-semibold text-slate-900">
                    Assigned HOD: <span className="text-blue-900 font-bold">{app.assignedHodName || `HOD (${app.departmentName || app.department})`}</span>
                  </p>
                  <p className="text-slate-500">Awaiting department verification and approval</p>
                </div>
              )}
            </div>
          </div>

          {/* STEP 3: Dean Review */}
          <div className="flex items-start space-x-3">
            {isDeanApproved && (
              <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold shrink-0 mt-0.5">
                ✓
              </div>
            )}
            {isDeanRejected && (
              <div className="w-6 h-6 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center font-bold shrink-0 mt-0.5">
                ✕
              </div>
            )}
            {isDeanPending && (
              <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold shrink-0 mt-0.5 animate-pulse">
                ⏳
              </div>
            )}
            {(isHodPending || isHodRejected) && (
              <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-400 flex items-center justify-center font-bold shrink-0 mt-0.5">
                ○
              </div>
            )}

            <div>
              <p className="font-bold text-slate-900">
                Dean Review
                {isDeanApproved && <span className="text-emerald-700 ml-1.5 font-normal">(Approved)</span>}
                {isDeanRejected && <span className="text-rose-700 ml-1.5 font-normal">(Rejected)</span>}
                {isDeanPending && <span className="text-amber-700 ml-1.5 font-normal">(Pending)</span>}
                {isHodRejected && <span className="text-slate-400 ml-1.5 font-normal">(Not Required)</span>}
                {isHodPending && <span className="text-slate-400 ml-1.5 font-normal">(Waiting for HOD)</span>}
              </p>

              {isDeanApproved && (
                <div className="text-[11px] text-slate-600 mt-0.5 space-y-1">
                  <p>Approved by: <strong>{app.deanApproval?.approvedByName || 'Dean'}</strong> ({app.assignedDeanCategoryName || app.deanCategory})</p>
                  <p className="text-slate-400">Date: {new Date(app.deanApproval?.approvedAt || '').toLocaleDateString()}</p>
                  {(app.isSpecialCase || app.deanApproval?.isSpecialCase) && (
                    <p className="font-bold text-purple-900 bg-purple-50 px-2 py-0.5 rounded border border-purple-200 inline-block text-[10px]">
                      ★ Granted under Dean Special Discretionary Powers (Special Case)
                    </p>
                  )}
                  {app.deanApproval?.reason && (
                    <p className="text-slate-600 italic mt-0.5">Dean Remarks: "{app.deanApproval.reason}"</p>
                  )}
                </div>
              )}

              {isDeanRejected && (
                <div className="text-[11px] text-rose-800 bg-rose-50 p-2 rounded border border-rose-200 mt-1 space-y-0.5">
                  <p className="font-bold">Reason for Rejection:</p>
                  <p>{app.deanApproval?.reason || 'Medical leave cannot be granted for the submitted dates.'}</p>
                </div>
              )}

              {isDeanPending && (
                <div className="text-[11px] text-amber-800 mt-1 space-y-1">
                  <p className="font-semibold text-slate-900">
                    Selected Dean: <span className="text-amber-900 font-bold">{app.assignedDeanName ? `${app.assignedDeanName} (${app.assignedDeanCategoryName || app.deanCategory})` : (app.assignedDeanCategoryName || app.deanCategory || 'Dean of Faculty')}</span>
                  </p>
                  {app.isSpecialCase ? (
                    <div className="p-2 bg-purple-50 border border-purple-200 rounded text-purple-950 text-[11px] space-y-0.5">
                      <p className="font-bold flex items-center space-x-1 text-purple-900">
                        <Sparkles className="w-3.5 h-3.5 text-purple-600 inline shrink-0" />
                        <span>Special Case Medical Review</span>
                      </p>
                      <p>Standard 15-day quota is exhausted. This leave can be considered as a special leave only after approval by the Dean, which may take a few days to accept.</p>
                    </div>
                  ) : (
                    <p className="text-slate-500">Forwarded for final medical leave approval</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* STEP 4: Final Decision */}
          <div className="flex items-start space-x-3">
            {isDeanApproved && (
              <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0 mt-0.5 shadow">
                ✓
              </div>
            )}
            {(isHodRejected || isDeanRejected) && (
              <div className="w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center font-bold shrink-0 mt-0.5 shadow">
                ✕
              </div>
            )}
            {!isDeanApproved && !isHodRejected && !isDeanRejected && (
              <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-400 flex items-center justify-center font-bold shrink-0 mt-0.5">
                ○
              </div>
            )}

            <div>
              <p className="font-bold text-slate-900">
                Final Decision
              </p>
              {isDeanApproved && (
                <div className="mt-0.5 space-y-1">
                  <span className="inline-block font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                    Medical Leave Granted {(app.deanApproval?.approvedDates || app.approvedDates)?.length ? `(${(app.deanApproval?.approvedDates || app.approvedDates)?.length} Days)` : ''}
                  </span>
                </div>
              )}
              {isHodRejected && (
                <span className="inline-block mt-0.5 font-bold text-rose-800 bg-rose-100 px-2 py-0.5 rounded border border-rose-300">
                  Application Rejected by HOD
                </span>
              )}
              {isDeanRejected && (
                <span className="inline-block mt-0.5 font-bold text-rose-800 bg-rose-100 px-2 py-0.5 rounded border border-rose-300">
                  Application Rejected by Dean
                </span>
              )}
              {!isDeanApproved && !isHodRejected && !isDeanRejected && (
                <p className="text-[11px] text-slate-500 font-medium">In Progress</p>
              )}
            </div>
          </div>

        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Welcome Hero Banner */}
      <div className="bg-gradient-to-r from-blue-950 via-slate-900 to-blue-950 rounded-2xl p-6 sm:p-8 text-white shadow-xl border border-blue-900/50 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 text-xs font-bold text-amber-400 uppercase tracking-widest bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Student Dashboard</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif tracking-tight text-white">
            Welcome, Reg. No: <span className="text-amber-400 font-mono">{regNo}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
            DAV University Digital Approval Portal • Submit medical leave forms, upload doctor proofs, track digital HOD & Dean workflow progress, and download official PDF applications.
          </p>
        </div>

        <Link
          to="/student/medical-leave"
          className="shrink-0 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-lg hover:shadow-amber-500/20 transition-all flex items-center space-x-2 cursor-pointer"
        >
          <PlusCircle className="w-5 h-5 text-slate-950" />
          <span>Apply For Medical Leave</span>
        </Link>
      </div>

      {/* SEMESTER MEDICAL LEAVE QUOTA CARD */}
      {(() => {
        const consumedDays = calculateStudentSemesterConsumedDays(applications, selectedSemester);
        const remainingDays = Math.max(0, 15 - consumedDays);
        const percentUsed = Math.min(100, Math.round((consumedDays / 15) * 100));
        const approvedCountInSemester = applications.filter(
          a => String(a.semester || '1').trim() === selectedSemester && a.status === 'dean_approved'
        ).length;

        return (
          <div className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 bg-blue-50 text-blue-900 rounded-xl border border-blue-100">
                  <ShieldCheck className="w-5 h-5 text-blue-900" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-serif font-bold text-slate-900 flex items-center space-x-2">
                    <span>Semester Medical Leave Quota</span>
                    <span className="text-[11px] font-sans font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full border border-amber-300">
                      Max 15 Days
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500">
                    Official limit of Dean-approved medical leaves permitted per academic semester
                  </p>
                </div>
              </div>

              {/* Semester Selector Pills */}
              <div className="flex items-center space-x-1.5 overflow-x-auto py-1">
                <span className="text-xs font-semibold text-slate-600 mr-1 shrink-0">Semester:</span>
                {['1', '2', '3', '4', '5', '6', '7', '8'].map((sem) => {
                  const hasApps = applications.some(a => String(a.semester || '1').trim() === sem);
                  const isSelected = selectedSemester === sem;
                  return (
                    <button
                      key={sem}
                      onClick={() => setSelectedSemester(sem)}
                      className={`inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-blue-900 text-white shadow-sm'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                      }`}
                      title={hasApps ? `Semester ${sem} (Has applications)` : `Semester ${sem}`}
                    >
                      <span>Sem {sem}</span>
                      {hasApps && (
                        <span 
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isSelected ? 'bg-amber-400 ring-2 ring-blue-900' : 'bg-amber-500'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quota Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Semester Allowance</p>
                <div className="mt-1 flex items-baseline space-x-2">
                  <span className="text-2xl font-bold font-serif text-slate-900">15</span>
                  <span className="text-xs font-medium text-slate-500">Days Maximum</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">Official DAV Academic Guideline</p>
              </div>

              <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200">
                <p className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider">Approved Days Consumed</p>
                <div className="mt-1 flex items-baseline space-x-2">
                  <span className="text-2xl font-bold font-serif text-emerald-900">{consumedDays}</span>
                  <span className="text-xs font-medium text-emerald-700">of 15 Days Used</span>
                </div>
                <p className="text-[10px] text-emerald-700 mt-1 font-medium">
                  {approvedCountInSemester} Dean-approved application{approvedCountInSemester === 1 ? '' : 's'} in Semester {selectedSemester}
                </p>
              </div>

              <div className={`p-4 rounded-xl border ${
                remainingDays === 0
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : remainingDays <= 5
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-blue-50/60 border-blue-200 text-blue-900'
              }`}>
                <p className={`text-[11px] font-semibold uppercase tracking-wider ${
                  remainingDays === 0 ? 'text-rose-800' : remainingDays <= 5 ? 'text-amber-800' : 'text-blue-800'
                }`}>
                  Remaining Leave Balance
                </p>
                <div className="mt-1 flex items-baseline space-x-2">
                  <span className="text-2xl font-bold font-serif">{remainingDays}</span>
                  <span className="text-xs font-medium">Days Left</span>
                </div>
                <p className="text-[10px] mt-1 font-medium opacity-80">
                  {remainingDays === 0 ? 'Quota fully exhausted for this semester' : 'Available for further medical approval'}
                </p>
              </div>
            </div>

            {/* Visual Progress Bar */}
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-600 font-medium">
                  Quota Utilization for Semester {selectedSemester}:
                </span>
                <span className="font-bold text-slate-900">
                  {percentUsed}% ({consumedDays} / 15 Days)
                </span>
              </div>
              <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200 p-0.5">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    consumedDays >= 15
                      ? 'bg-rose-500'
                      : consumedDays >= 10
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                  }`}
                  style={{ width: `${percentUsed}%` }}
                ></div>
              </div>
            </div>

            {remainingDays === 0 && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="font-medium">
                  Maximum Quota Reached: You have consumed the full 15 days of Dean-approved medical leaves for Semester {selectedSemester}.
                </span>
              </div>
            )}
          </div>
        );
      })()}

      {/* Applications Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold font-serif text-slate-900">
              Your Submitted Medical Leave Applications
            </h2>
            <p className="text-xs text-slate-500">
              {applications.length} {applications.length === 1 ? 'application' : 'applications'} submitted
            </p>
          </div>

          <Link
            to="/student/medical-leave"
            className="text-xs font-semibold text-blue-900 hover:text-blue-950 underline flex items-center space-x-1"
          >
            <span>+ New Application</span>
          </Link>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between shadow-sm">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => fetchApps()}
              className="text-xs font-semibold text-rose-900 underline hover:no-underline cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-xl p-8 border border-slate-200 text-center space-y-3">
            <div className="w-8 h-8 border-3 border-blue-900 border-t-amber-500 rounded-full animate-spin mx-auto"></div>
            <p className="text-xs font-medium text-slate-600">Loading your medical applications...</p>
          </div>
        ) : applications.length === 0 ? (
          <div className="bg-white rounded-xl p-10 border border-slate-200 text-center space-y-4 shadow-sm">
            <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
              <FileText className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-800">No Medical Applications Found</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                You have not submitted any medical leave applications yet. Click the button below to start a new application.
              </p>
            </div>
            <div className="pt-2">
              <Link
                to="/student/medical-leave"
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-lg bg-blue-900 hover:bg-blue-950 text-white font-semibold text-xs shadow"
              >
                <PlusCircle className="w-4 h-4 text-amber-400" />
                <span>Fill Medical Leave Form</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {applications.map((app) => (
              <div 
                key={app.id} 
                className="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all p-6 space-y-5 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex justify-between items-start border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-900 bg-blue-50 px-2.5 py-0.5 rounded border border-blue-100">
                          {app.programme} • Sem {app.semester}
                        </span>
                        {(app.isSpecialCase || app.deanApproval?.isSpecialCase) && (
                          <span className="text-[10px] font-bold text-purple-900 bg-purple-100 px-2 py-0.5 rounded border border-purple-300 flex items-center space-x-1">
                            <Sparkles className="w-3 h-3 text-purple-600 inline shrink-0" />
                            <span>Special Case Medical</span>
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold font-serif text-slate-900 mt-1.5">
                        {app.diseaseName}
                      </h3>
                    </div>
                    <span className="text-[11px] text-slate-400 flex items-center space-x-1">
                      <Clock className="w-3 h-3" />
                      <span>{new Date(app.createdAt).toLocaleDateString()}</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1">
                      <span className="text-[11px] text-slate-400 flex items-center space-x-1">
                        <Calendar className="w-3.5 h-3.5 text-amber-600" />
                        <span>Leave Period</span>
                      </span>
                      <p className="font-semibold text-slate-800">
                        {app.medicalStartDate} to {app.medicalEndDate}
                      </p>
                      {app.status === 'dean_approved' && (app.deanApproval?.approvedDates || app.approvedDates) && (
                        <span className="inline-block text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          Dean Approved: {(app.deanApproval?.approvedDates || app.approvedDates)?.length} Days
                        </span>
                      )}
                    </div>

                    <div className="space-y-1">
                      <span className="text-[11px] text-slate-400 flex items-center space-x-1">
                        <User className="w-3.5 h-3.5 text-blue-600" />
                        <span>Consulting Doctor</span>
                      </span>
                      <p className="font-semibold text-slate-800 truncate" title={formatDoctorName(app.doctorName)}>
                        {formatDoctorName(app.doctorName)}
                      </p>
                    </div>
                  </div>

                  {/* VISUAL STEPPER TIMELINE */}
                  {renderTimeline(app)}

                  {/* DEDICATED APPROVED DAYS SECTION */}
                  {app.status === 'dean_approved' && ((app.deanApproval?.approvedDates && app.deanApproval.approvedDates.length > 0) || (app.approvedDates && app.approvedDates.length > 0)) && (
                    <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="font-bold text-emerald-950 text-xs">
                            Approved Medical Days by Dean:
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-emerald-800 bg-white px-2 py-0.5 rounded-full border border-emerald-300">
                          {(app.deanApproval?.approvedDates || app.approvedDates || []).length} Days Granted
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {(app.deanApproval?.approvedDates || app.approvedDates || []).map((date) => (
                          <span
                            key={date}
                            className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-white text-emerald-900 border border-emerald-300 shadow-2xs"
                          >
                            {formatDisplayDate(date)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Actions */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  {app.medicalProofUrl && (
                    <a
                      href={app.medicalProofUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center space-x-1 text-slate-600 hover:text-blue-900 font-medium bg-slate-100 px-2.5 py-1.5 rounded hover:bg-slate-200 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-amber-600" />
                      <span>View Medical Proof</span>
                    </a>
                  )}

                  <div className="flex items-center space-x-2 ml-auto">
                    <button
                      onClick={() => downloadMedicalLeavePDF(app)}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded bg-blue-900 hover:bg-blue-950 text-white font-medium text-xs cursor-pointer shadow-sm"
                      title="Download PDF"
                    >
                      <Download className="w-3.5 h-3.5 text-amber-400" />
                      <span>PDF</span>
                    </button>

                    <button
                      onClick={() => printMedicalLeavePDF(app)}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs cursor-pointer shadow-sm"
                      title="Print PDF"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
