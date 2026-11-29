import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { isLiveFirebaseConfigured } from '../../config/firebase';
import { uploadToCloudinary, validateMedicalProofFile } from '../../config/cloudinary';
import { 
  createMedicalApplication, 
  resolveHodForDepartment, 
  getStoredDeanCategories,
  getActiveDeansMap,
  getStudentApplications,
  calculateStudentSemesterConsumedDays,
  ResolvedHodResult,
  DeanRoutingInfo
} from '../../services/firestoreService';
import { downloadMedicalLeavePDF, printMedicalLeavePDF } from '../../services/pdfService';
import { MedicalApplication } from '../../types';
import { 
  getCanonicalDepartment, 
  getCanonicalDeanCategory, 
  CANONICAL_DEAN_CATEGORIES,
  CanonicalDeanCategory
} from '../../utils/deanRouting';
import { formatDoctorName } from '../../utils/formatters';
import { 
  FileText, 
  Upload, 
  User, 
  Stethoscope, 
  AlertCircle, 
  CheckCircle2, 
  Download, 
  Printer, 
  ArrowLeft,
  FileCheck,
  Clock,
  UserCheck,
  Briefcase,
  Building2,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const MedicalLeaveForm: React.FC = () => {
  const { userProfile, currentUser } = useAuth();
  const navigate = useNavigate();

  // Authoritative Department from Student Profile
  const studentDepartment = getCanonicalDepartment(
    userProfile?.departmentId || userProfile?.departmentName || userProfile?.department || 'CSE'
  );

  // Form Fields
  const [studentName, setStudentName] = useState(userProfile?.name || '');
  const [programme, setProgramme] = useState('');
  const [semester, setSemester] = useState('1');
  const [medicalStartDate, setMedicalStartDate] = useState('');
  const [medicalEndDate, setMedicalEndDate] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [hospitalName, setHospitalName] = useState('');
  const [diseaseName, setDiseaseName] = useState('');
  const [medicalProofFile, setMedicalProofFile] = useState<File | null>(null);

  // Dean selection and Assigned HOD routing states
  const [deanCategories, setDeanCategories] = useState<CanonicalDeanCategory[]>(CANONICAL_DEAN_CATEGORIES);
  const [selectedDeanCategoryId, setSelectedDeanCategoryId] = useState<string>('CST');
  const [deansMap, setDeansMap] = useState<Record<string, DeanRoutingInfo>>({});
  const [deansLoading, setDeansLoading] = useState(true);
  const [assignedHod, setAssignedHod] = useState<ResolvedHodResult | null>(null);
  const [assignedHodLoading, setAssignedHodLoading] = useState(true);
  const [existingApps, setExistingApps] = useState<MedicalApplication[]>([]);

  // Status & Success state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStep, setSubmitStep] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [submittedApp, setSubmittedApp] = useState<MedicalApplication | null>(null);

  const registrationNumber = userProfile?.registrationNumber || '2026CSE001';

  // Load available Dean categories and resolve assigned HOD on mount
  useEffect(() => {
    // 1. Resolve Assigned HOD for student's department
    setAssignedHodLoading(true);
    resolveHodForDepartment(studentDepartment.departmentId)
      .then((res) => {
        setAssignedHod(res);
      })
      .catch((err) => {
        console.warn('Could not resolve department HOD:', err);
        setAssignedHod({
          uid: '',
          name: `HOD (${studentDepartment.departmentName})`,
          found: false
        });
      })
      .finally(() => setAssignedHodLoading(false));

    // 2. Load Dean categories and set recommended default
    getStoredDeanCategories()
      .then((cats) => {
        if (cats && cats.length > 0) {
          setDeanCategories(cats);
          const defaultCat = getCanonicalDeanCategory(studentDepartment.departmentId);
          const matched = cats.find((c) => c.deanCategoryId === defaultCat.deanCategoryId);
          setSelectedDeanCategoryId(matched ? matched.deanCategoryId : cats[0].deanCategoryId);
        }
      })
      .catch(console.error);

    // 3. Load Dean profiles to display Dean names along with categories
    setDeansLoading(true);
    getActiveDeansMap()
      .then((map) => {
        setDeansMap(map);
      })
      .catch((err) => {
        console.warn('Could not load Deans directory map:', err);
      })
      .finally(() => setDeansLoading(false));

    // 4. Load student's existing applications to display semester quota usage
    const uid = currentUser?.uid || userProfile?.uid;
    if (uid) {
      getStudentApplications(uid)
        .then(apps => setExistingApps(apps))
        .catch(err => console.warn('Could not load student apps for quota:', err));
    }
  }, [studentDepartment.departmentId, currentUser?.uid, userProfile?.uid]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      const val = validateMedicalProofFile(selected);
      if (!val.isValid) {
        setError(val.error || 'Invalid file');
        setMedicalProofFile(null);
        e.target.value = '';
        return;
      }
      setMedicalProofFile(selected);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Form Validations
    if (!studentName.trim()) {
      setError('Student Name is required.');
      return;
    }
    if (!programme.trim()) {
      setError('Programme is required.');
      return;
    }
    if (!semester) {
      setError('Semester selection is required.');
      return;
    }
    if (!medicalStartDate) {
      setError('Medical Leave Start Date is required.');
      return;
    }
    if (!medicalEndDate) {
      setError('Medical Leave End Date is required.');
      return;
    }

    if (new Date(medicalEndDate) < new Date(medicalStartDate)) {
      setError('Medical Leave End Date cannot be earlier than Start Date.');
      return;
    }

    if (!doctorName.trim()) {
      setError('MBBS Doctor Name is required.');
      return;
    }
    if (!hospitalName.trim()) {
      setError('Hospital or Clinic Name is required.');
      return;
    }
    if (!diseaseName.trim()) {
      setError('Disease or Medical Cause Name is required.');
      return;
    }
    if (!medicalProofFile) {
      setError('Medical Proof file upload is required.');
      return;
    }

    const uid = currentUser?.uid || userProfile?.uid;
    if (isLiveFirebaseConfigured && !uid) {
      setError('Please log in with your student account before submitting an application.');
      return;
    }

    setIsSubmitting(true);

    try {
      // Step 1: Upload to Cloudinary
      setSubmitStep('Uploading medical proof certificate to Cloudinary...');
      const cloudinaryResult = await uploadToCloudinary(medicalProofFile);

      // Step 2: Save to Firestore & Resolve HOD & Dean routing
      setSubmitStep('Resolving HOD & Dean routing, saving application...');
      const effectiveUid = uid || 'student_demo_uid';

      const chosenDean = deanCategories.find(c => c.deanCategoryId === selectedDeanCategoryId)
        || getCanonicalDeanCategory(selectedDeanCategoryId || studentDepartment.departmentId);

      const consumedDays = calculateStudentSemesterConsumedDays(existingApps, semester);
      const isSpecialCase = consumedDays >= 15;

      const createdApp = await createMedicalApplication({
        studentUid: effectiveUid,
        registrationNumber: registrationNumber.toUpperCase(),
        studentName: (studentName || userProfile?.name || 'Student Name').trim(),
        programme: programme.trim(),
        semester,
        departmentId: studentDepartment.departmentId,
        departmentName: studentDepartment.departmentName,
        assignedHodUid: assignedHod?.uid || '',
        assignedHodName: assignedHod?.name || `HOD (${studentDepartment.departmentName})`,
        assignedDeanCategoryId: chosenDean.deanCategoryId,
        assignedDeanCategoryName: chosenDean.deanCategoryName,
        assignedDeanName: deansMap[chosenDean.deanCategoryId]?.name || '',
        deanCategory: chosenDean.deanCategoryName,
        medicalStartDate,
        medicalEndDate,
        doctorName: formatDoctorName(doctorName),
        hospitalName: hospitalName.trim(),
        diseaseName: diseaseName.trim(),
        medicalProofUrl: cloudinaryResult.url,
        cloudinaryPublicId: cloudinaryResult.publicId,
        status: 'hod_pending',
        isSpecialCase
      });

      // Step 3: Success state
      setSubmitStep('Generating official DAV University PDF application...');
      setSubmittedApp(createdApp);
    } catch (err: any) {
      console.error('Submission error:', err);
      setError(err.message || 'Failed to submit medical leave application. Please try again.');
    } finally {
      setIsSubmitting(false);
      setSubmitStep('');
    }
  };

  if (submittedApp) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-6 sm:p-8 text-center space-y-4">
          <div className="inline-flex p-3 rounded-full bg-emerald-100 text-emerald-700">
            <FileCheck className="w-10 h-10" />
          </div>
          <h2 className="text-2xl font-bold font-serif text-slate-900">
            Medical Leave Application Submitted Successfully!
          </h2>
          <p className="text-sm text-slate-600 max-w-lg mx-auto">
            Your application has been routed to the <strong>{submittedApp.departmentName} ({submittedApp.departmentId}) HOD / Coordinator</strong>.
          </p>

          <div className="p-4 bg-white rounded-xl border border-emerald-200 text-xs text-left max-w-md mx-auto space-y-2">
            <div className="flex items-center space-x-2 font-bold text-slate-800 border-b pb-1.5">
              <Clock className="w-4 h-4 text-amber-600" />
              <span>Current Workflow Routing Info</span>
            </div>
            <p><strong>Department:</strong> {submittedApp.departmentName} ({submittedApp.departmentId})</p>
            <p><strong>Assigned Reviewing HOD:</strong> <span className="text-blue-900 font-bold">{submittedApp.assignedHodName || 'HOD Coordinator'}</span></p>
            <p><strong>Selected Dean for Final Review:</strong> <span className="text-amber-900 font-bold">{submittedApp.assignedDeanName ? `${submittedApp.assignedDeanName} (${submittedApp.assignedDeanCategoryName || submittedApp.deanCategory})` : (submittedApp.assignedDeanCategoryName || submittedApp.deanCategory)}</span></p>
            <p className="text-amber-800 font-semibold pt-1">⏳ Status: hod_pending (Pending HOD Review)</p>
          </div>

          {submittedApp.isSpecialCase && (
            <div className="p-4 bg-purple-50 border border-purple-300 rounded-xl text-left space-y-1.5 max-w-md mx-auto text-xs text-purple-950">
              <div className="flex items-center space-x-1.5 font-bold text-purple-900">
                <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
                <span>Special Case Medical Application:</span>
              </div>
              <p className="leading-relaxed">
                Your standard 15-day semester medical quota has been exhausted. This application has been flagged for <strong>Special Case Discretionary Review by the Dean</strong>.
              </p>
              <p className="text-purple-800 font-semibold">
                Your leave can be considered as a special leave only after approval by the Dean. This process may take a few extra days to accept.
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={() => downloadMedicalLeavePDF(submittedApp)}
              className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-blue-900 hover:bg-blue-950 text-white font-semibold text-sm shadow flex items-center justify-center space-x-2 cursor-pointer"
            >
              <Download className="w-4 h-4 text-amber-400" />
              <span>Download A4 PDF Application</span>
            </button>

            <button
              onClick={() => printMedicalLeavePDF(submittedApp)}
              className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-sm shadow flex items-center justify-center space-x-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Application Directly</span>
            </button>
          </div>

          <div className="pt-2">
            <button
              onClick={() => navigate('/student/dashboard')}
              className="inline-flex items-center space-x-1.5 text-xs text-blue-900 font-bold hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Go to Student Dashboard to Track Approval Progress</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-200">
        <div>
          <button
            onClick={() => navigate('/student/dashboard')}
            className="inline-flex items-center space-x-1 text-xs font-semibold text-slate-600 hover:text-blue-900 mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </button>
          <h1 className="text-2xl font-bold font-serif text-slate-900">
            Medical Leave Application Form
          </h1>
          <p className="text-xs text-slate-500">
            DAV University Digital HOD & Dean Approval Portal • Fill required fields accurately
          </p>
        </div>

        <div className="px-3 py-1.5 rounded-lg bg-blue-900/10 border border-blue-900/20 text-blue-950 text-xs font-mono font-bold">
          Reg No: {registrationNumber}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Form Validation Error</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Form Container */}
      <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden divide-y divide-slate-100">
        
        {/* SECTION 1: STUDENT INFORMATION */}
        <div className="p-6 space-y-4">
          <div className="flex items-center space-x-2 text-blue-950 font-serif font-bold text-base pb-2 border-b border-slate-100">
            <User className="w-5 h-5 text-amber-600" />
            <span>1. Student & Department Information</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Student Full Name (Auto-filled from Profile)
              </label>
              <input
                type="text"
                disabled
                value={studentName || userProfile?.name || 'Student Name'}
                className="w-full px-3 py-2 bg-slate-100 border border-slate-300 rounded-lg text-sm text-slate-700 font-semibold cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                University Registration Number (Auto-filled)
              </label>
              <input
                type="text"
                disabled
                value={registrationNumber}
                className="w-full px-3 py-2 bg-slate-100 border border-slate-300 rounded-lg text-sm text-slate-600 font-mono font-semibold cursor-not-allowed uppercase"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Academic Department (Auto-filled from Student Profile)
              </label>
              <input
                type="text"
                disabled
                value={`${studentDepartment.departmentName} (${studentDepartment.departmentId})`}
                className="w-full px-3 py-2 bg-slate-100 border border-slate-300 rounded-lg text-sm text-slate-700 font-semibold cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Programme / Course *
              </label>
              <input
                type="text"
                required
                value={programme}
                onChange={(e) => setProgramme(e.target.value)}
                placeholder="e.g. B.Tech Computer Science & Engineering"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Semester *
              </label>
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              >
                {['1', '2', '3', '4', '5', '6', '7', '8'].map((sem) => (
                  <option key={sem} value={sem}>
                    Semester {sem}
                  </option>
                ))}
              </select>

              {(() => {
                const consumed = calculateStudentSemesterConsumedDays(existingApps, semester);
                const remaining = Math.max(0, 15 - consumed);
                return (
                  <div className="space-y-2 mt-2">
                    <div className={`p-2.5 rounded-lg border text-[11px] flex items-center justify-between ${
                      remaining === 0 
                        ? 'bg-purple-50 border-purple-200 text-purple-950 font-medium' 
                        : remaining <= 5
                          ? 'bg-amber-50 border-amber-200 text-amber-900'
                          : 'bg-blue-50/60 border-blue-200 text-blue-900'
                    }`}>
                      <span>Semester {semester} Quota: <strong>{consumed} of 15 Days</strong> used</span>
                      <span className={`font-bold px-2 py-0.5 rounded border ${
                        remaining === 0 ? 'bg-purple-200 text-purple-900 border-purple-300' : 'bg-white border-current'
                      }`}>
                        {remaining === 0 ? 'Quota Reached (Special Case)' : `${remaining} Days Left`}
                      </span>
                    </div>

                    {remaining === 0 && (
                      <div className="p-3 bg-purple-50/80 border border-purple-200 rounded-lg text-xs text-purple-950 space-y-1">
                        <div className="flex items-center space-x-1.5 font-bold text-purple-900">
                          <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
                          <span>Special Case Medical Notice:</span>
                        </div>
                        <p className="text-[11px] leading-relaxed text-purple-900">
                          Because your 15-day semester quota is exhausted, this leave request will be routed as a <strong>Special Case Medical Leave</strong>.
                        </p>
                        <p className="text-[11px] font-semibold text-purple-800">
                          ⚠️ It can be considered as a special leave only after approval by the Dean. So, this may take a few days to accept.
                        </p>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>

        {/* SECTION 2: APPROVAL AUTHORITIES (ASSIGNED HOD & DEAN SELECTION) */}
        <div className="p-6 space-y-4 bg-slate-50/60 border-t border-slate-100">
          <div className="flex items-center space-x-2 text-blue-950 font-serif font-bold text-base pb-2 border-b border-slate-200">
            <Building2 className="w-5 h-5 text-amber-600" />
            <span>2. Approval Authorities & Dean Selection</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* CARD A: Assigned HOD display */}
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
                  <UserCheck className="w-4 h-4 text-emerald-600" />
                  <span>Assigned Reviewing HOD</span>
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                  Initial Review
                </span>
              </div>

              <div className="pt-1 space-y-1">
                <p className="font-bold text-slate-900 text-sm">
                  {assignedHodLoading ? 'Looking up department HOD...' : (assignedHod?.name || `HOD (${studentDepartment.departmentName})`)}
                </p>
                <p className="text-xs text-slate-500">
                  Department: <strong className="text-slate-700">{studentDepartment.departmentName}</strong>
                </p>
                <p className="text-[11px] text-emerald-800 mt-2 bg-emerald-50 p-2.5 rounded-lg border border-emerald-100 flex items-start space-x-1.5 leading-snug">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Your medical leave application will be automatically routed to this Head of Department for initial verification.</span>
                </p>
              </div>
            </div>

            {/* CARD B: Dean selection dropdown */}
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
                  <Briefcase className="w-4 h-4 text-amber-600" />
                  <span>Select Dean for Final Approval *</span>
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                  Final Authority
                </span>
              </div>

              <div className="pt-1 space-y-1">
                <p className="font-bold text-slate-900 text-sm">
                  {deansLoading ? 'Looking up Dean...' : (deansMap[selectedDeanCategoryId]?.name || 'Dean of Faculty')}
                </p>
                <p className="text-xs text-slate-500">
                  Category: <strong className="text-slate-700">{deanCategories.find(c => c.deanCategoryId === selectedDeanCategoryId)?.deanCategoryName || selectedDeanCategoryId}</strong>
                </p>

                <div className="pt-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Select Faculty / Dean Authority:
                  </label>
                  <select
                    value={selectedDeanCategoryId}
                    onChange={(e) => setSelectedDeanCategoryId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                  >
                    {deanCategories.map((c) => {
                      const deanName = deansMap[c.deanCategoryId]?.name;
                      return (
                        <option key={c.deanCategoryId} value={c.deanCategoryId}>
                          {c.deanCategoryName} {deanName ? `(${deanName})` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <p className="text-[11px] text-slate-500 mt-2">
                  Once your HOD approves, your application will advance directly to <strong className="text-slate-700">{deansMap[selectedDeanCategoryId]?.name || 'the selected Dean'}</strong> for final granting of medical leave.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 3: MEDICAL LEAVE INFORMATION */}
        <div className="p-6 space-y-4">
          <div className="flex items-center space-x-2 text-blue-950 font-serif font-bold text-base pb-2 border-b border-slate-100">
            <Stethoscope className="w-5 h-5 text-amber-600" />
            <span>3. Medical Leave Details</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Medical Leave Start Date *
              </label>
              <input
                type="date"
                required
                value={medicalStartDate}
                onChange={(e) => setMedicalStartDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Medical Leave End Date *
              </label>
              <input
                type="date"
                required
                value={medicalEndDate}
                onChange={(e) => setMedicalEndDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                MBBS Doctor Name *
              </label>
              <input
                type="text"
                required
                value={doctorName}
                onChange={(e) => setDoctorName(e.target.value)}
                placeholder="e.g. Dr. Rajesh Kumar (MBBS, MD)"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Hospital / Clinic Name *
              </label>
              <input
                type="text"
                required
                value={hospitalName}
                onChange={(e) => setHospitalName(e.target.value)}
                placeholder="e.g. Civil Hospital Jalandhar"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Disease / Medical Cause Name *
              </label>
              <input
                type="text"
                required
                value={diseaseName}
                onChange={(e) => setDiseaseName(e.target.value)}
                placeholder="e.g. Viral Typhoid Fever with Severe Dehydration"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              />
            </div>
          </div>
        </div>

        {/* SECTION 4: MEDICAL PROOF UPLOAD */}
        <div className="p-6 space-y-4 bg-slate-50/50">
          <div className="flex items-center space-x-2 text-blue-950 font-serif font-bold text-base pb-2 border-b border-slate-200">
            <Upload className="w-5 h-5 text-amber-600" />
            <span>4. Upload Medical Proof Certificate</span>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
              Medical Certificate / Doctor Prescription File *
            </label>

            <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center hover:border-blue-900 transition-colors bg-white">
              <input
                type="file"
                id="medicalProofInput"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />
              <label
                htmlFor="medicalProofInput"
                className="cursor-pointer flex flex-col items-center justify-center space-y-2"
              >
                <div className="p-3 rounded-full bg-blue-50 text-blue-900">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    {medicalProofFile ? medicalProofFile.name : 'Click to select or drop medical proof certificate'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Allowed formats: JPG, PNG, WEBP, PDF (Max size: 10MB)
                  </p>
                </div>
                {medicalProofFile && (
                  <span className="inline-flex items-center space-x-1 text-xs text-emerald-700 font-medium bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>File Selected ({(medicalProofFile.size / (1024 * 1024)).toFixed(2)} MB)</span>
                  </span>
                )}
              </label>
            </div>
          </div>
        </div>

        {/* SUBMIT BUTTON BAR */}
        <div className="p-6 bg-white flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-slate-500">
            Submitting will route the application directly to your department ({studentDepartment.departmentId}) HOD for review.
          </p>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto px-8 py-3 rounded-lg bg-blue-900 hover:bg-blue-950 text-white font-semibold text-sm shadow hover:shadow-md transition-all flex items-center justify-center space-x-2 disabled:opacity-60 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>{submitStep || 'Processing Application...'}</span>
              </>
            ) : (
              <>
                <FileText className="w-4 h-4 text-amber-400" />
                <span>Submit & Route to HOD</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
