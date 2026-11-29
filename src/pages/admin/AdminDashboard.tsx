import React, { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { useAuth } from '../../context/AuthContext';
import { 
  getAllMedicalApplicationsForAdmin, 
  updateMedicalApplicationInFirestore, 
  deleteMedicalApplicationFromFirestore,
  getAllUserProfilesFromFirestore,
  updateUserProfileInFirestore,
  deleteUserProfileFromFirestore,
  getMockUsers,
  getStoredDeanCategories,
  saveStoredDeanCategories
} from '../../services/firestoreService';
import { downloadMedicalLeavePDF, printMedicalLeavePDF, getDefaultApplicationLetterText } from '../../services/pdfService';
import { MedicalApplication, UserProfile } from '../../types';
import { 
  DEAN_CATEGORIES, 
  STANDARD_DEPARTMENTS, 
  DeanCategory, 
  getCanonicalDepartment, 
  getCanonicalDeanCategory,
  CANONICAL_DEAN_CATEGORIES,
  CanonicalDeanCategory
} from '../../utils/deanRouting';
import { formatDoctorName } from '../../utils/formatters';
import { 
  Shield, 
  FileText, 
  Search, 
  Eye, 
  EyeOff,
  Trash2, 
  ExternalLink, 
  Download, 
  Printer, 
  X, 
  Check, 
  AlertTriangle,
  RefreshCw,
  User,
  FileEdit,
  RotateCcw,
  Sparkles,
  UserPlus,
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Building2,
  Briefcase,
  Users,
  LogOut
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface ExcelParsedRow {
  rowNum: number;
  registrationNumber: string;
  name: string;
  programme: string;
  semester: string;
  department: string;
  status: 'valid' | 'invalid' | 'duplicate';
  errorReason?: string;
}

export const AdminDashboard: React.FC = () => {
  const { 
    userProfile, 
    logout, 
    createHodAccount, 
    createDeanAccount, 
    createStudentAccount 
  } = useAuth();
  
  const navigate = useNavigate();
  const [applications, setApplications] = useState<MedicalApplication[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  
  // Dashboard Tabs: 'applications' | 'account_management'
  const [activeTab, setActiveTab] = useState<'applications' | 'account_management'>('applications');

  // Modal States
  const [viewApp, setViewApp] = useState<MedicalApplication | null>(null);
  const [editApp, setEditApp] = useState<MedicalApplication | null>(null);
  const [deleteApp, setDeleteApp] = useState<MedicalApplication | null>(null);

  // Edit Form State
  const [editForm, setEditForm] = useState<Partial<MedicalApplication>>({});
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // --- ACCOUNT CREATION STATES ---
  // HOD Form
  const [hodName, setHodName] = useState('');
  const [hodEmail, setHodEmail] = useState('');
  const [hodPassword, setHodPassword] = useState('');
  const [showHodPassword, setShowHodPassword] = useState(false);
  const [hodDepartment, setHodDepartment] = useState<string>(STANDARD_DEPARTMENTS[0]);
  const [hodSubmitting, setHodSubmitting] = useState(false);
  const [hodSuccess, setHodSuccess] = useState<string | null>(null);
  const [hodError, setHodError] = useState<string | null>(null);

  // Dean Form & Dynamic Categories
  const [deanName, setDeanName] = useState('');
  const [deanEmail, setDeanEmail] = useState('');
  const [deanPassword, setDeanPassword] = useState('');
  const [showDeanPassword, setShowDeanPassword] = useState(false);
  const [deanCategory, setDeanCategory] = useState<string>(DEAN_CATEGORIES[0]);
  const [deanSubmitting, setDeanSubmitting] = useState(false);
  const [deanSuccess, setDeanSuccess] = useState<string | null>(null);
  const [deanError, setDeanError] = useState<string | null>(null);
  const [deanCategoryList, setDeanCategoryList] = useState<CanonicalDeanCategory[]>(CANONICAL_DEAN_CATEGORIES);
  const [showManageDeanCategories, setShowManageDeanCategories] = useState(false);
  const [newDeanCatName, setNewDeanCatName] = useState('');
  const [deanCatActionError, setDeanCatActionError] = useState<string | null>(null);

  // Dynamic Departments State (merged from standard, Excel rows, & manual additions)
  const [customDepartments, setCustomDepartments] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('dav_custom_departments_v1') || '[]');
    } catch {
      return [];
    }
  });
  const [newCustomDeptInput, setNewCustomDeptInput] = useState('');
  const [showAddCustomDept, setShowAddCustomDept] = useState(false);

  // Single Student Form
  const [studentRegNo, setStudentRegNo] = useState('');
  const [studentName, setStudentName] = useState('');
  const [studentProg, setStudentProg] = useState('');
  const [studentSem, setStudentSem] = useState('1');
  const [studentDept, setStudentDept] = useState(STANDARD_DEPARTMENTS[0]);
  const [studentPass, setStudentPass] = useState('1234567890');
  const [showStudentPassword, setShowStudentPassword] = useState(false);
  const [studentSubmitting, setStudentSubmitting] = useState(false);
  const [studentSuccess, setStudentSuccess] = useState<string | null>(null);
  const [studentError, setStudentError] = useState<string | null>(null);

  // Excel Import State
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<ExcelParsedRow[]>([]);
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<string>('');
  const [importSuccessMessage, setImportSuccessMessage] = useState<string | null>(null);
  const [excelError, setExcelError] = useState<string | null>(null);

  // --- USER PROFILE MANAGEMENT STATES ---
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [usersLoading, setUsersLoading] = useState<boolean>(false);
  const [userSearchTerm, setUserSearchTerm] = useState<string>('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'hod' | 'dean' | 'student'>('all');
  
  // User Modals
  const [viewUser, setViewUser] = useState<UserProfile | null>(null);
  const [editUser, setEditUser] = useState<UserProfile | null>(null);
  const [deleteUser, setDeleteUser] = useState<UserProfile | null>(null);

  // User Edit Form State
  const [editUserForm, setEditUserForm] = useState<Partial<UserProfile>>({});
  const [isUpdatingUser, setIsUpdatingUser] = useState<boolean>(false);
  const [isDeletingUser, setIsDeletingUser] = useState<boolean>(false);
  const [userActionError, setUserActionError] = useState<string | null>(null);
  const [appsFetchError, setAppsFetchError] = useState<string | null>(null);
  const [usersFetchError, setUsersFetchError] = useState<string | null>(null);

  const fetchApplications = async () => {
    setLoading(true);
    setAppsFetchError(null);
    try {
      const data = await getAllMedicalApplicationsForAdmin();
      setApplications(data);
    } catch (err: any) {
      console.error('Error fetching admin applications:', err);
      setAppsFetchError(err.message || 'Failed to load applications from database.');
    } finally {
      setLoading(false);
    }
  };

  const fetchUserProfiles = async () => {
    setUsersLoading(true);
    setUsersFetchError(null);
    try {
      const users = await getAllUserProfilesFromFirestore();
      setUsersList(users);
    } catch (err: any) {
      console.error('Error fetching user profiles:', err);
      setUsersFetchError(err.message || 'Failed to load user profiles from database.');
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
    fetchUserProfiles();
    getStoredDeanCategories().then(cats => {
      if (cats && cats.length > 0) {
        setDeanCategoryList(cats);
        if (!cats.some(c => c.deanCategoryName === deanCategory)) {
          setDeanCategory(cats[0].deanCategoryName);
        }
      }
    }).catch(console.error);
  }, []);

  // Compute union of departments from standard list, users list, excel parsed rows, & custom additions
  const allDepartmentOptions = React.useMemo(() => {
    const set = new Set<string>(STANDARD_DEPARTMENTS);
    usersList.forEach(u => {
      if (u.departmentName && u.departmentName.trim()) set.add(u.departmentName.trim());
      if (u.department && u.department.trim()) set.add(u.department.trim());
    });
    parsedRows.forEach(r => {
      if (r.department && r.department.trim()) set.add(r.department.trim());
    });
    customDepartments.forEach(d => {
      if (d && d.trim()) set.add(d.trim());
    });
    return Array.from(set).sort();
  }, [usersList, parsedRows, customDepartments]);

  const handleAddCustomDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCustomDeptInput.trim();
    if (!clean) return;
    if (!customDepartments.includes(clean)) {
      const next = [...customDepartments, clean];
      setCustomDepartments(next);
      localStorage.setItem('dav_custom_departments_v1', JSON.stringify(next));
    }
    setHodDepartment(clean);
    setNewCustomDeptInput('');
    setShowAddCustomDept(false);
  };

  const handleAddDeanCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeanCatActionError(null);
    const clean = newDeanCatName.trim();
    if (!clean) {
      setDeanCatActionError('Please enter a category name.');
      return;
    }
    if (deanCategoryList.some(c => c.deanCategoryName.toLowerCase() === clean.toLowerCase())) {
      setDeanCatActionError('This Dean category already exists.');
      return;
    }
    const newId = clean.toUpperCase().replace(/[^A-Z0-9]/g, '_').substring(0, 15) || `CAT_${Date.now()}`;
    const newCat: CanonicalDeanCategory = {
      deanCategoryId: newId,
      deanCategoryName: clean
    };
    const updated = [...deanCategoryList, newCat];
    setDeanCategoryList(updated);
    setDeanCategory(clean);
    setNewDeanCatName('');
    await saveStoredDeanCategories(updated);
  };

  const handleDeleteDeanCategory = async (catToDelete: CanonicalDeanCategory) => {
    setDeanCatActionError(null);
    if (deanCategoryList.length <= 1) {
      setDeanCatActionError('At least one Dean category must remain in the system.');
      return;
    }
    const updated = deanCategoryList.filter(c => c.deanCategoryId !== catToDelete.deanCategoryId);
    setDeanCategoryList(updated);
    if (deanCategory === catToDelete.deanCategoryName) {
      setDeanCategory(updated[0].deanCategoryName);
    }
    await saveStoredDeanCategories(updated);
  };

  const handleOpenEditUser = (u: UserProfile) => {
    setUserActionError(null);
    setEditUser(u);
    setEditUserForm({
      name: u.name || '',
      email: u.email || '',
      role: u.role,
      departmentId: u.departmentId || '',
      departmentName: u.departmentName || u.department || '',
      deanCategoryId: u.deanCategoryId || '',
      deanCategoryName: u.deanCategoryName || u.deanCategory || '',
      registrationNumber: u.registrationNumber || ''
    });
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser || !editUser.uid) return;
    setUserActionError(null);

    if (!editUserForm.name?.trim()) {
      setUserActionError('Full Name is required.');
      return;
    }

    setIsUpdatingUser(true);
    try {
      await updateUserProfileInFirestore(editUser.uid, editUserForm);
      setEditUser(null);
      await fetchUserProfiles();
    } catch (err: any) {
      setUserActionError(err.message || 'Failed to update user profile.');
    } finally {
      setIsUpdatingUser(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteUser || !deleteUser.uid) return;
    setUserActionError(null);
    setIsDeletingUser(true);
    try {
      await deleteUserProfileFromFirestore(deleteUser.uid);
      setDeleteUser(null);
      await fetchUserProfiles();
    } catch (err: any) {
      setUserActionError(err.message || 'Failed to delete user account.');
    } finally {
      setIsDeletingUser(false);
    }
  };

  const filteredUsers = usersList.filter(u => {
    if (userRoleFilter !== 'all' && u.role !== userRoleFilter) {
      return false;
    }
    const term = userSearchTerm.toLowerCase().trim();
    if (!term) return true;
    return (
      (u.name && u.name.toLowerCase().includes(term)) ||
      (u.email && u.email.toLowerCase().includes(term)) ||
      (u.registrationNumber && u.registrationNumber.toLowerCase().includes(term)) ||
      (u.departmentName && u.departmentName.toLowerCase().includes(term)) ||
      (u.departmentId && u.departmentId.toLowerCase().includes(term)) ||
      (u.department && u.department.toLowerCase().includes(term)) ||
      (u.role === 'dean' && u.deanCategoryName && u.deanCategoryName.toLowerCase().includes(term)) ||
      (u.role === 'dean' && u.deanCategory && u.deanCategory.toLowerCase().includes(term)) ||
      (u.role && u.role.toLowerCase().includes(term))
    );
  });

  // Filter applications by search term
  const filteredApps = applications.filter((app) => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return true;
    return (
      app.registrationNumber.toLowerCase().includes(term) ||
      app.studentName.toLowerCase().includes(term) ||
      app.programme.toLowerCase().includes(term) ||
      (app.departmentName && app.departmentName.toLowerCase().includes(term)) ||
      (app.department && app.department.toLowerCase().includes(term)) ||
      app.diseaseName.toLowerCase().includes(term) ||
      app.doctorName.toLowerCase().includes(term) ||
      formatDoctorName(app.doctorName).toLowerCase().includes(term)
    );
  });

  // Open Edit Modal
  const handleOpenEdit = (app: MedicalApplication) => {
    setActionError(null);
    setEditApp(app);
    const initialForm: Partial<MedicalApplication> = {
      studentName: app.studentName,
      registrationNumber: app.registrationNumber,
      programme: app.programme,
      semester: app.semester,
      medicalStartDate: app.medicalStartDate,
      medicalEndDate: app.medicalEndDate,
      doctorName: app.doctorName,
      hospitalName: app.hospitalName,
      diseaseName: app.diseaseName,
      applicationLetter: app.applicationLetter || getDefaultApplicationLetterText(app),
    };
    setEditForm(initialForm);
  };

  // Submit Edit Form
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editApp || !editApp.id) return;
    setActionError(null);

    if (!editForm.studentName?.trim() || !editForm.registrationNumber?.trim()) {
      setActionError('Student Name and Registration Number cannot be empty.');
      return;
    }

    setIsUpdating(true);
    try {
      const updatedForm = {
        ...editForm,
        doctorName: editForm.doctorName ? formatDoctorName(editForm.doctorName) : editForm.doctorName
      };
      await updateMedicalApplicationInFirestore(editApp.id, updatedForm);
      setEditApp(null);
      await fetchApplications();
    } catch (err: any) {
      setActionError(err.message || 'Failed to update medical application record.');
    } finally {
      setIsUpdating(false);
    }
  };

  // Confirm Delete Action
  const handleConfirmDelete = async () => {
    if (!deleteApp || !deleteApp.id) return;
    setActionError(null);
    setIsDeleting(true);
    try {
      await deleteMedicalApplicationFromFirestore(deleteApp.id);
      setDeleteApp(null);
      await fetchApplications();
    } catch (err: any) {
      setActionError(err.message || 'Failed to delete medical application record.');
    } finally {
      setIsDeleting(false);
    }
  };

  // --- HOD ACCOUNT CREATION HANDLER ---
  const handleCreateHod = async (e: React.FormEvent) => {
    e.preventDefault();
    setHodError(null);
    setHodSuccess(null);
    setHodSubmitting(true);

    try {
      await createHodAccount(hodName, hodEmail, hodPassword, hodDepartment);
      setHodSuccess(`HOD Account created successfully for ${hodName} (${hodDepartment})`);
      setHodName('');
      setHodEmail('');
      setHodPassword('');
      await fetchUserProfiles();
    } catch (err: any) {
      setHodError(err.message || 'Failed to create HOD account.');
    } finally {
      setHodSubmitting(false);
    }
  };

  // --- DEAN ACCOUNT CREATION HANDLER ---
  const handleCreateDean = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeanError(null);
    setDeanSuccess(null);
    setDeanSubmitting(true);

    try {
      await createDeanAccount(deanName, deanEmail, deanPassword, deanCategory);
      setDeanSuccess(`Dean Account created successfully for ${deanName} (${deanCategory})`);
      setDeanName('');
      setDeanEmail('');
      setDeanPassword('');
      await fetchUserProfiles();
    } catch (err: any) {
      setDeanError(err.message || 'Failed to create Dean account.');
    } finally {
      setDeanSubmitting(false);
    }
  };

  // --- SINGLE STUDENT CREATION HANDLER ---
  const handleCreateSingleStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentError(null);
    setStudentSuccess(null);
    setStudentSubmitting(true);

    try {
      await createStudentAccount({
        registrationNumber: studentRegNo,
        name: studentName,
        programme: studentProg,
        semester: studentSem,
        department: studentDept,
        password: studentPass
      });
      setStudentSuccess(`Student account created for Reg No: ${studentRegNo.toUpperCase()}`);
      setStudentRegNo('');
      setStudentName('');
      setStudentProg('');
      await fetchUserProfiles();
    } catch (err: any) {
      setStudentError(err.message || 'Failed to create student account.');
    } finally {
      setStudentSubmitting(false);
    }
  };

  // --- EXCEL FILE PARSING HANDLER ---
  const handleExcelFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setExcelError(null);
    setImportSuccessMessage(null);
    setParsedRows([]);

    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
        setExcelError('Please select a valid Excel file (.xlsx or .xls).');
        return;
      }
      setExcelFile(file);
      parseExcelFile(file);
    }
  };

  const parseExcelFile = (file: File) => {
    setIsParsing(true);
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonRows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

        if (jsonRows.length === 0) {
          setExcelError('The uploaded Excel sheet contains no data rows.');
          setIsParsing(false);
          return;
        }

        const mockUsers = getMockUsers();
        const existingRegs = new Set<string>(
          Object.values(mockUsers)
            .map(u => u.registrationNumber?.trim().toUpperCase())
            .filter(Boolean) as string[]
        );

        const seenInFile = new Set<string>();
        const parsedList: ExcelParsedRow[] = [];

        jsonRows.forEach((row, idx) => {
          // Normalize column lookup
          const getVal = (keys: string[]) => {
            const matchedKey = Object.keys(row).find(k => 
              keys.some(key => k.trim().toLowerCase().includes(key))
            );
            return matchedKey ? String(row[matchedKey]).trim() : '';
          };

          const regNo = getVal(['reg', 'registration', 'roll']).toUpperCase();
          const name = getVal(['name', 'student']);
          const prog = getVal(['prog', 'course', 'stream']) || 'B.Tech';
          const sem = getVal(['sem']) || '1';
          const dept = getVal(['dept', 'department']) || STANDARD_DEPARTMENTS[0];

          let status: 'valid' | 'invalid' | 'duplicate' = 'valid';
          let errorReason = '';

          if (!regNo) {
            status = 'invalid';
            errorReason = 'Missing Registration Number';
          } else if (!name) {
            status = 'invalid';
            errorReason = 'Missing Student Name';
          } else if (seenInFile.has(regNo)) {
            status = 'duplicate';
            errorReason = 'Duplicate Reg No in Excel file';
          } else if (existingRegs.has(regNo)) {
            status = 'duplicate';
            errorReason = 'Registration No already exists in system';
          } else {
            seenInFile.add(regNo);
          }

          parsedList.push({
            rowNum: idx + 2, // 1-indexed header is row 1
            registrationNumber: regNo,
            name,
            programme: prog,
            semester: sem,
            department: dept,
            status,
            errorReason
          });
        });

        setParsedRows(parsedList);

        // Automatically capture and persist any departments included in the Excel sheet
        const fileDepts = new Set<string>();
        parsedList.forEach(r => {
          if (r.department && r.department.trim()) {
            fileDepts.add(r.department.trim());
          }
        });
        if (fileDepts.size > 0) {
          setCustomDepartments(prev => {
            const next = Array.from(new Set([...prev, ...Array.from(fileDepts)]));
            localStorage.setItem('dav_custom_departments_v1', JSON.stringify(next));
            return next;
          });
        }
      } catch (err: any) {
        console.error('Excel parse error:', err);
        setExcelError('Failed to parse Excel file. Please ensure it is a valid format.');
      } finally {
        setIsParsing(false);
      }
    };

    reader.readAsArrayBuffer(file);
  };

  // --- CONFIRM EXCEL IMPORT ---
  const handleConfirmExcelImport = async () => {
    const validRows = parsedRows.filter(r => r.status === 'valid');
    if (validRows.length === 0) {
      setExcelError('No valid student rows to import.');
      return;
    }

    setIsImporting(true);
    setExcelError(null);
    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < validRows.length; i++) {
      const row = validRows[i];
      setImportProgress(`Importing account ${i + 1} of ${validRows.length}: ${row.registrationNumber}...`);
      try {
        await createStudentAccount({
          registrationNumber: row.registrationNumber,
          name: row.name,
          programme: row.programme,
          semester: row.semester,
          department: row.department,
          password: '1234567890'
        });
        successCount++;
      } catch (err: any) {
        if (import.meta.env.DEV) {
          console.error(`[EXCEL_IMPORT_ROW_FAIL] Row ${i + 1} (${row.registrationNumber}) failed:`, {
            code: err?.code,
            message: err?.message
          });
        }
        failCount++;
      }
    }

    setIsImporting(false);
    setImportProgress('');
    setImportSuccessMessage(`Successfully imported ${successCount} student accounts!${failCount > 0 ? ` (${failCount} failed)` : ''}`);
    setParsedRows([]);
    setExcelFile(null);
    await fetchUserProfiles();
  };

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  const validCount = parsedRows.filter(r => r.status === 'valid').length;
  const invalidCount = parsedRows.filter(r => r.status === 'invalid').length;
  const duplicateCount = parsedRows.filter(r => r.status === 'duplicate').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-900 text-white p-6 rounded-2xl shadow-lg border border-slate-800">
        <div className="space-y-1">
          <div className="inline-flex items-center space-x-2 text-xs font-bold text-amber-400 uppercase tracking-widest bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
            <Shield className="w-3.5 h-3.5" />
            <span>Administrator Control Panel</span>
          </div>
          <h1 className="text-2xl font-bold font-serif text-white">
            DAV University System Administration
          </h1>
          <p className="text-xs text-slate-400">
            Authenticated Administrator: <span className="text-slate-200 font-semibold">{userProfile?.email || 'admin@davuniversity.org'}</span>
          </p>
        </div>

        <div>
          <button
            onClick={fetchApplications}
            className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Data</span>
          </button>
        </div>
      </div>

      {/* DASHBOARD TAB SELECTOR */}
      <div className="flex items-center space-x-3 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('applications')}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-2 ${
            activeTab === 'applications'
              ? 'bg-blue-900 text-white shadow-md'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <FileText className="w-4 h-4 text-amber-400" />
          <span>Medical Leave Records ({applications.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('account_management')}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-2 ${
            activeTab === 'account_management'
              ? 'bg-blue-900 text-white shadow-md'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Users className="w-4 h-4 text-amber-400" />
          <span>Account Management (HOD, Dean & Excel Import)</span>
        </button>
      </div>

      {/* TAB 1: MEDICAL LEAVE RECORDS */}
      {activeTab === 'applications' && (
        <div className="space-y-8">
          {/* Record Summary Metric */}
          <div className="bg-gradient-to-br from-blue-900 to-slate-900 text-white rounded-2xl p-6 sm:p-8 shadow-md border border-blue-900/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-amber-400 uppercase tracking-widest">
                OFFICIAL RECORD SUMMARY
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold font-serif text-white tracking-tight">
                Total Applications: <span className="text-amber-400 font-mono">{applications.length}</span>
              </h2>
              <p className="text-xs text-slate-300">
                Note: System Admin manages record details but does NOT approve/reject applications. Approval authority belongs exclusively to HOD and Dean.
              </p>
            </div>

            <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0">
              <FileText className="w-8 h-8 text-amber-400" />
            </div>
          </div>

          {/* Search & Applications Table Card */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden space-y-4 p-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold font-serif text-slate-900">
                  Submitted Applications Registry
                </h3>
                <p className="text-xs text-slate-500">
                  View student details, access proof links, edit records, or delete entries
                </p>
              </div>

              {/* Search Box */}
              <form 
                onSubmit={(e) => e.preventDefault()}
                className="flex items-center space-x-2 w-full sm:w-auto"
              >
                <div className="relative w-full sm:w-64">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Search className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search Reg No, Name, Doctor..."
                    className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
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
                  className="px-3 py-2 bg-blue-900 hover:bg-blue-950 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer shrink-0 flex items-center space-x-1.5 shadow-sm"
                  title="Search records"
                >
                  <Search className="w-3.5 h-3.5 text-amber-400" />
                  <span>Search</span>
                </button>
              </form>
            </div>

            {/* Applications Fetch Error Banner */}
            {appsFetchError && (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between shadow-sm">
                <div className="flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{appsFetchError}</span>
                </div>
                <button
                  onClick={() => fetchApplications()}
                  className="text-xs font-semibold text-rose-900 underline hover:no-underline cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Table Content */}
            {loading ? (
              <div className="py-12 text-center space-y-3">
                <div className="w-8 h-8 border-3 border-blue-900 border-t-amber-500 rounded-full animate-spin mx-auto"></div>
                <p className="text-xs font-medium text-slate-600">Loading applications registry...</p>
              </div>
            ) : filteredApps.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700">No applications match your query.</p>
                <p className="text-xs text-slate-500">Try adjusting your search criteria or refresh the records.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700 border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800 font-semibold uppercase tracking-wider text-[11px] border-b border-slate-200">
                      <th className="py-3 px-3">Student Name</th>
                      <th className="py-3 px-3">Reg. Number</th>
                      <th className="py-3 px-3">Department</th>
                      <th className="py-3 px-3">Leave Dates</th>
                      <th className="py-3 px-3">Workflow Status</th>
                      <th className="py-3 px-3">Medical Proof</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredApps.map((app) => (
                      <tr key={app.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-3 font-bold text-slate-900">{app.studentName}</td>
                        <td className="py-3.5 px-3 font-mono font-semibold text-blue-950">{app.registrationNumber}</td>
                        <td className="py-3.5 px-3 text-slate-700 font-medium max-w-[140px] truncate" title={app.department}>{app.department || 'CSE'}</td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span className="font-semibold text-slate-800">{app.medicalStartDate}</span>
                          <span className="text-slate-400 px-1">to</span>
                          <span className="font-semibold text-slate-800">{app.medicalEndDate}</span>
                        </td>
                        <td className="py-3.5 px-3">
                          <span className="font-semibold text-[11px] uppercase bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                            {app.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-3">
                          {app.medicalProofUrl ? (
                            <a
                              href={app.medicalProofUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center space-x-1 text-blue-900 hover:text-amber-600 font-semibold bg-blue-50 hover:bg-amber-50 px-2 py-1 rounded border border-blue-200/60 transition-colors text-[11px]"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>View Proof</span>
                            </a>
                          ) : (
                            <span className="text-slate-400 italic text-[11px]">No Proof</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center space-x-1.5">
                            <button
                              onClick={() => setViewApp(app)}
                              className="p-1.5 rounded bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-blue-900 transition-colors cursor-pointer"
                              title="View Details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => handleOpenEdit(app)}
                              className="inline-flex items-center space-x-1 px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 border border-amber-400/40 text-[11px] font-bold transition-colors cursor-pointer"
                              title="Edit Application & Letter Body"
                            >
                              <FileEdit className="w-3.5 h-3.5 text-amber-700" />
                              <span>Edit Letter</span>
                            </button>

                            <button
                              onClick={() => setDeleteApp(app)}
                              className="p-1.5 rounded bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-700 transition-colors cursor-pointer"
                              title="Delete Record"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ACCOUNT MANAGEMENT */}
      {activeTab === 'account_management' && (
        <div className="space-y-8">
          
          {/* SECTION 0: REGISTERED ACCOUNTS DIRECTORY */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6 shadow-sm">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center space-x-2">
                  <Users className="w-5 h-5 text-amber-600" />
                  <h3 className="text-lg font-bold font-serif text-slate-900">
                    System Accounts Directory ({usersList.length})
                  </h3>
                </div>
                <p className="text-xs text-slate-500">
                  Manage all system users: View details, edit account info, or delete HOD, Dean & Student accounts
                </p>
              </div>

              {/* Search & Refresh */}
              <form 
                onSubmit={(e) => e.preventDefault()}
                className="flex items-center space-x-2 w-full sm:w-auto"
              >
                <div className="relative w-full sm:w-64">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Search className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={userSearchTerm}
                    onChange={(e) => setUserSearchTerm(e.target.value)}
                    placeholder="Search Name, Reg No, Dept, Role..."
                    className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                  />
                  {userSearchTerm && (
                    <button
                      type="button"
                      onClick={() => setUserSearchTerm('')}
                      className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                      title="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  className="px-3.5 py-2 bg-blue-900 hover:bg-blue-950 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer shrink-0 flex items-center space-x-1.5 shadow-sm"
                  title="Search user accounts"
                >
                  <Search className="w-3.5 h-3.5 text-amber-400" />
                  <span>Search</span>
                </button>

                <button
                  type="button"
                  onClick={fetchUserProfiles}
                  className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 transition-colors cursor-pointer shrink-0"
                  title="Refresh User List"
                >
                  <RefreshCw className={`w-4 h-4 ${usersLoading ? 'animate-spin' : ''}`} />
                </button>
              </form>
            </div>

            {/* Role Filter Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-2">Filter Role:</span>
              {[
                { id: 'all', label: `All Accounts (${usersList.length})` },
                { id: 'hod', label: `HODs (${usersList.filter(u => u.role === 'hod').length})` },
                { id: 'dean', label: `Deans (${usersList.filter(u => u.role === 'dean').length})` },
                { id: 'student', label: `Students (${usersList.filter(u => u.role === 'student').length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setUserRoleFilter(tab.id as any)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    userRoleFilter === tab.id
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Users Fetch Error Banner */}
            {usersFetchError && (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between shadow-sm">
                <div className="flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{usersFetchError}</span>
                </div>
                <button
                  onClick={() => fetchUserProfiles()}
                  className="text-xs font-semibold text-rose-900 underline hover:no-underline cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {/* User Accounts Table */}
            {usersLoading ? (
              <div className="py-12 text-center space-y-3">
                <div className="w-8 h-8 border-3 border-blue-900 border-t-amber-500 rounded-full animate-spin mx-auto"></div>
                <p className="text-xs font-medium text-slate-600">Loading user accounts registry...</p>
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700">No user accounts found matching your query.</p>
                <p className="text-xs text-slate-500">Create new HOD, Dean or Student accounts below.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700 border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800 font-semibold uppercase tracking-wider text-[11px] border-b border-slate-200">
                      <th className="py-3 px-3">Full Name</th>
                      <th className="py-3 px-3">Role</th>
                      <th className="py-3 px-3">Email / Reg No</th>
                      <th className="py-3 px-3">Department / Category</th>
                      <th className="py-3 px-3">Date Created</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredUsers.map((user) => (
                      <tr key={user.uid} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-3 font-bold text-slate-900">{user.name || 'N/A'}</td>
                        <td className="py-3.5 px-3">
                          <span className={`font-bold text-[10px] uppercase px-2 py-0.5 rounded border ${
                            user.role === 'admin' ? 'bg-purple-100 text-purple-900 border-purple-200' :
                            user.role === 'hod' ? 'bg-amber-100 text-amber-900 border-amber-200' :
                            user.role === 'dean' ? 'bg-blue-100 text-blue-900 border-blue-200' :
                            'bg-emerald-100 text-emerald-900 border-emerald-200'
                          }`}>
                            {user.role}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 font-mono font-semibold text-slate-800">
                          {user.email || user.registrationNumber || '-'}
                        </td>
                        <td className="py-3.5 px-3 font-medium text-slate-700">
                          {user.role === 'hod' ? (user.departmentName || user.departmentId || '-') :
                           user.role === 'dean' ? (user.deanCategoryName || user.deanCategoryId || '-') :
                           user.role === 'student' ? (user.departmentName || user.departmentId || '-') : '-'}
                        </td>
                        <td className="py-3.5 px-3 text-slate-500 text-[11px]">
                          {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'System'}
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center space-x-1.5">
                            <button
                              onClick={() => setViewUser(user)}
                              className="p-1.5 rounded bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-blue-900 transition-colors cursor-pointer"
                              title="View Account Details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => handleOpenEditUser(user)}
                              className="inline-flex items-center space-x-1 px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 border border-amber-400/40 text-[11px] font-bold transition-colors cursor-pointer"
                              title="Edit Account Information"
                            >
                              <FileEdit className="w-3.5 h-3.5 text-amber-700" />
                              <span>Edit</span>
                            </button>

                            {user.role !== 'admin' && (
                              <button
                                onClick={() => setDeleteUser(user)}
                                className="p-1.5 rounded bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-700 transition-colors cursor-pointer"
                                title="Delete Account"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* SECTION A: EXCEL STUDENT IMPORT */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6 shadow-sm">
            <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
              <div className="p-3 bg-emerald-50 rounded-xl text-emerald-700 border border-emerald-200">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold font-serif text-slate-900">
                  Import Student Accounts from University Excel Sheet
                </h3>
                <p className="text-xs text-slate-500">
                  Upload .xlsx / .xls file containing Registration Number, Name, Programme, Semester, and Department.
                </p>
              </div>
            </div>

            {excelError && (
              <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{excelError}</span>
              </div>
            )}

            {importSuccessMessage && (
              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{importSuccessMessage}</span>
              </div>
            )}

            {/* File Upload Drop Zone */}
            <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center bg-slate-50/50 hover:bg-slate-50 transition-all">
              <input
                type="file"
                id="excelInput"
                accept=".xlsx, .xls"
                onChange={handleExcelFileChange}
                className="hidden"
              />
              <label
                htmlFor="excelInput"
                className="cursor-pointer flex flex-col items-center justify-center space-y-2"
              >
                <Upload className="w-8 h-8 text-blue-900" />
                <p className="text-sm font-bold text-slate-800">
                  {excelFile ? excelFile.name : 'Click to select University Excel file (.xlsx / .xls)'}
                </p>
                <p className="text-xs text-slate-500">
                  Supported fields: Registration Number, Name, Programme, Semester, Department
                </p>
              </label>
            </div>

            {/* Excel Preview Table */}
            {parsedRows.length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-100 p-3.5 rounded-xl text-xs">
                  <div className="flex items-center space-x-4">
                    <span className="font-bold text-slate-800">Total Rows: {parsedRows.length}</span>
                    <span className="text-emerald-700 font-bold bg-emerald-100 px-2 py-0.5 rounded border border-emerald-200">
                      ✓ Valid: {validCount}
                    </span>
                    <span className="text-rose-700 font-bold bg-rose-100 px-2 py-0.5 rounded border border-rose-200">
                      ✕ Invalid: {invalidCount}
                    </span>
                    <span className="text-amber-700 font-bold bg-amber-100 px-2 py-0.5 rounded border border-amber-200">
                      ⚠ Duplicates: {duplicateCount}
                    </span>
                  </div>

                  <button
                    onClick={handleConfirmExcelImport}
                    disabled={isImporting || validCount === 0}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg shadow disabled:opacity-50 cursor-pointer flex items-center space-x-2"
                  >
                    {isImporting ? (
                      <span>{importProgress || 'Importing...'}</span>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Confirm & Create {validCount} Valid Accounts</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 sticky top-0 font-bold text-slate-800">
                      <tr>
                        <th className="py-2 px-3">Row #</th>
                        <th className="py-2 px-3">Reg Number</th>
                        <th className="py-2 px-3">Student Name</th>
                        <th className="py-2 px-3">Programme</th>
                        <th className="py-2 px-3">Semester</th>
                        <th className="py-2 px-3">Department</th>
                        <th className="py-2 px-3">Validation Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsedRows.map((r) => (
                        <tr key={r.rowNum} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono text-slate-500">{r.rowNum}</td>
                          <td className="py-2 px-3 font-mono font-bold text-blue-900">{r.registrationNumber || '-'}</td>
                          <td className="py-2 px-3 font-medium text-slate-900">{r.name || '-'}</td>
                          <td className="py-2 px-3 text-slate-600">{r.programme}</td>
                          <td className="py-2 px-3 text-slate-600">Sem {r.semester}</td>
                          <td className="py-2 px-3 text-slate-600">{r.department}</td>
                          <td className="py-2 px-3 font-bold">
                            {r.status === 'valid' && (
                              <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                Valid
                              </span>
                            )}
                            {r.status === 'invalid' && (
                              <span className="text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200" title={r.errorReason}>
                                Invalid ({r.errorReason})
                              </span>
                            )}
                            {r.status === 'duplicate' && (
                              <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200" title={r.errorReason}>
                                Duplicate ({r.errorReason})
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* SECTION B: MANUAL HOD & DEAN ACCOUNT CREATION */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* HOD ACCOUNT FORM */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
              <div className="flex items-center space-x-2 text-blue-950 font-serif font-bold text-base pb-3 border-b border-slate-100">
                <Building2 className="w-5 h-5 text-amber-600" />
                <span>Create HOD / Coordinator Account</span>
              </div>

              {hodError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg">
                  {hodError}
                </div>
              )}
              {hodSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-lg">
                  {hodSuccess}
                </div>
              )}

              <form onSubmit={handleCreateHod} className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1 uppercase tracking-wider">HOD Full Name *</label>
                  <input
                    type="text"
                    required
                    value={hodName}
                    onChange={(e) => setHodName(e.target.value)}
                    placeholder="e.g. Dr. ABC"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1 uppercase tracking-wider">HOD Email Address *</label>
                  <input
                    type="email"
                    required
                    value={hodEmail}
                    onChange={(e) => setHodEmail(e.target.value)}
                    placeholder="abc@davuniversity.org"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1 uppercase tracking-wider">Password *</label>
                  <div className="relative">
                    <input
                      type={showHodPassword ? "text" : "password"}
                      required
                      value={hodPassword}
                      onChange={(e) => setHodPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-3 pr-10 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => setShowHodPassword(!showHodPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                      aria-label={showHodPassword ? "Hide password" : "Show password"}
                    >
                      {showHodPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block font-semibold text-slate-700 uppercase tracking-wider">
                      Assigned Department *
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowAddCustomDept(!showAddCustomDept)}
                      className="text-[11px] text-blue-900 hover:text-blue-950 font-bold underline cursor-pointer"
                    >
                      {showAddCustomDept ? 'Cancel' : '+ Add Department'}
                    </button>
                  </div>
                  <select
                    value={hodDepartment}
                    onChange={(e) => setHodDepartment(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900"
                  >
                    {allDepartmentOptions.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>

                  {showAddCustomDept && (
                    <div className="mt-2 flex space-x-2">
                      <input
                        type="text"
                        value={newCustomDeptInput}
                        onChange={(e) => setNewCustomDeptInput(e.target.value)}
                        placeholder="New department name (e.g. Pharmacy)"
                        className="flex-1 px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-900"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomDepartment}
                        className="px-3 py-1.5 bg-blue-900 hover:bg-blue-950 text-white font-bold text-xs rounded-lg shadow-sm cursor-pointer whitespace-nowrap"
                      >
                        Add
                      </button>
                    </div>
                  )}
                  <p className="text-[10px] text-slate-500 mt-1">
                    Includes all standard and Excel-imported departments ({allDepartmentOptions.length} available).
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={hodSubmitting}
                  className="w-full py-2.5 rounded-lg bg-blue-900 hover:bg-blue-950 text-white font-bold text-xs shadow transition-all cursor-pointer disabled:opacity-60"
                >
                  {hodSubmitting ? 'Creating HOD Account...' : 'Create HOD Account'}
                </button>
              </form>
            </div>

            {/* DEAN ACCOUNT FORM */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
              <div className="flex items-center space-x-2 text-blue-950 font-serif font-bold text-base pb-3 border-b border-slate-100">
                <Briefcase className="w-5 h-5 text-amber-600" />
                <span>Create Dean Account</span>
              </div>

              {deanError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg">
                  {deanError}
                </div>
              )}
              {deanSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-lg">
                  {deanSuccess}
                </div>
              )}

              <form onSubmit={handleCreateDean} className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1 uppercase tracking-wider">Dean Full Name *</label>
                  <input
                    type="text"
                    required
                    value={deanName}
                    onChange={(e) => setDeanName(e.target.value)}
                    placeholder="e.g. Dr. XYZ"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1 uppercase tracking-wider">Dean Email Address *</label>
                  <input
                    type="email"
                    required
                    value={deanEmail}
                    onChange={(e) => setDeanEmail(e.target.value)}
                    placeholder="xyz@davuniversity.org"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1 uppercase tracking-wider">Password *</label>
                  <div className="relative">
                    <input
                      type={showDeanPassword ? "text" : "password"}
                      required
                      value={deanPassword}
                      onChange={(e) => setDeanPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-3 pr-10 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => setShowDeanPassword(!showDeanPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                      aria-label={showDeanPassword ? "Hide password" : "Show password"}
                    >
                      {showDeanPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block font-semibold text-slate-700 uppercase tracking-wider">Dean Category *</label>
                    <button
                      type="button"
                      onClick={() => setShowManageDeanCategories(!showManageDeanCategories)}
                      className="text-[11px] text-amber-800 hover:text-amber-950 font-bold underline cursor-pointer"
                    >
                      {showManageDeanCategories ? 'Done Managing' : 'Manage Categories (Add / Delete)'}
                    </button>
                  </div>
                  <select
                    value={deanCategory}
                    onChange={(e) => setDeanCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 font-medium"
                  >
                    {deanCategoryList.map((cat) => (
                      <option key={cat.deanCategoryId} value={cat.deanCategoryName}>{cat.deanCategoryName}</option>
                    ))}
                  </select>

                  {showManageDeanCategories && (
                    <div className="mt-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800 text-[11px] uppercase tracking-wider">
                          Dean Category Management
                        </span>
                        <span className="text-[10px] text-slate-500">{deanCategoryList.length} categories</span>
                      </div>

                      {deanCatActionError && (
                        <p className="text-xs text-rose-700 font-medium">{deanCatActionError}</p>
                      )}

                      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                        {deanCategoryList.map((cat) => (
                          <div
                            key={cat.deanCategoryId}
                            className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200 text-xs"
                          >
                            <div className="flex items-center space-x-2">
                              <span className="font-medium text-slate-900">{cat.deanCategoryName}</span>
                              <span className="font-mono text-[10px] text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded">
                                ID: {cat.deanCategoryId}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteDeanCategory(cat)}
                              className="text-slate-400 hover:text-rose-600 p-1 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Delete Category"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-slate-200 flex space-x-2">
                        <input
                          type="text"
                          value={newDeanCatName}
                          onChange={(e) => setNewDeanCatName(e.target.value)}
                          placeholder="New Category Name (e.g. Health Sciences)"
                          className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500"
                        />
                        <button
                          type="button"
                          onClick={handleAddDeanCategory}
                          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs rounded-lg shadow-sm cursor-pointer whitespace-nowrap"
                        >
                          + Add
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={deanSubmitting}
                  className="w-full py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs shadow transition-all cursor-pointer disabled:opacity-60"
                >
                  {deanSubmitting ? 'Creating Dean Account...' : 'Create Dean Account'}
                </button>
              </form>
            </div>
          </div>

          {/* SECTION C: MANUAL SINGLE STUDENT ACCOUNT CREATION */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
            <div className="flex items-center space-x-2 text-blue-950 font-serif font-bold text-base pb-3 border-b border-slate-100">
              <UserPlus className="w-5 h-5 text-amber-600" />
              <span>Create Single Student Account</span>
            </div>

            {studentError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg">
                {studentError}
              </div>
            )}
            {studentSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-lg">
                {studentSuccess}
              </div>
            )}

            <form onSubmit={handleCreateSingleStudent} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1 uppercase tracking-wider">Registration Number *</label>
                <input
                  type="text"
                  required
                  value={studentRegNo}
                  onChange={(e) => setStudentRegNo(e.target.value.toUpperCase())}
                  placeholder="e.g. 2026CSE001"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 font-mono uppercase"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1 uppercase tracking-wider">Student Full Name *</label>
                <input
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1 uppercase tracking-wider">Programme *</label>
                <input
                  type="text"
                  required
                  value={studentProg}
                  onChange={(e) => setStudentProg(e.target.value)}
                  placeholder="e.g. B.Tech Computer Science & Engg"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1 uppercase tracking-wider">Semester *</label>
                <select
                  value={studentSem}
                  onChange={(e) => setStudentSem(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900"
                >
                  {['1','2','3','4','5','6','7','8'].map((s) => (
                    <option key={s} value={s}>Semester {s}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1 uppercase tracking-wider">Department *</label>
                <select
                  value={studentDept}
                  onChange={(e) => setStudentDept(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900"
                >
                  {allDepartmentOptions.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1 uppercase tracking-wider">Initial Password *</label>
                <div className="relative">
                  <input
                    type={showStudentPassword ? "text" : "password"}
                    required
                    value={studentPass}
                    onChange={(e) => setStudentPass(e.target.value)}
                    className="w-full pl-3 pr-10 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowStudentPassword(!showStudentPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                    aria-label={showStudentPassword ? "Hide password" : "Show password"}
                  >
                    {showStudentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="sm:col-span-2 md:col-span-3 pt-2">
                <button
                  type="submit"
                  disabled={studentSubmitting}
                  className="px-6 py-2.5 rounded-lg bg-blue-900 hover:bg-blue-950 text-white font-bold text-xs shadow transition-all cursor-pointer disabled:opacity-60"
                >
                  {studentSubmitting ? 'Creating Student Account...' : 'Create Student Account'}
                </button>
              </div>
            </form>
          </div>

        </div>
      )}

      {/* --- VIEW MODAL --- */}
      {viewApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full p-6 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2 text-blue-950 font-serif font-bold text-lg">
                <Eye className="w-5 h-5 text-amber-600" />
                <span>Medical Leave Application Details</span>
              </div>
              <button
                onClick={() => setViewApp(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 bg-slate-50 rounded-lg space-y-1">
                <span className="text-[11px] text-slate-400 uppercase font-semibold">Student Name</span>
                <p className="text-sm font-bold text-slate-900">{viewApp.studentName}</p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-lg space-y-1">
                <span className="text-[11px] text-slate-400 uppercase font-semibold">Registration Number</span>
                <p className="text-sm font-bold font-mono text-blue-950">{viewApp.registrationNumber}</p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-lg space-y-1">
                <span className="text-[11px] text-slate-400 uppercase font-semibold">Department</span>
                <p className="font-semibold text-slate-800">{viewApp.department || 'CSE'}</p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-lg space-y-1">
                <span className="text-[11px] text-slate-400 uppercase font-semibold">Programme / Semester</span>
                <p className="font-semibold text-slate-800">{viewApp.programme} (Sem {viewApp.semester})</p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-lg space-y-1">
                <span className="text-[11px] text-slate-400 uppercase font-semibold">Leave Start Date</span>
                <p className="font-semibold text-slate-800">{viewApp.medicalStartDate}</p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-lg space-y-1">
                <span className="text-[11px] text-slate-400 uppercase font-semibold">Leave End Date</span>
                <p className="font-semibold text-slate-800">{viewApp.medicalEndDate}</p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-lg space-y-1">
                <span className="text-[11px] text-slate-400 uppercase font-semibold">Consulting Doctor</span>
                <p className="font-semibold text-slate-800">{formatDoctorName(viewApp.doctorName)}</p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-lg space-y-1">
                <span className="text-[11px] text-slate-400 uppercase font-semibold">Hospital / Clinic</span>
                <p className="font-semibold text-slate-800">{viewApp.hospitalName}</p>
              </div>
            </div>

            {/* Workflow Approvals Summary */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
              <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">Workflow History:</span>
              <div className="space-y-1 pt-1">
                <p>Status: <strong className="uppercase text-blue-900">{viewApp.status}</strong></p>
                {viewApp.hodApproval && viewApp.hodApproval.approvedByName && (
                  <p className="text-emerald-700">HOD: {viewApp.hodApproval.decision?.toUpperCase()} by {viewApp.hodApproval.approvedByName} ({new Date(viewApp.hodApproval.approvedAt || '').toLocaleString()})</p>
                )}
                {viewApp.deanApproval && viewApp.deanApproval.approvedByName && (
                  <p className="text-emerald-700">Dean: {viewApp.deanApproval.decision?.toUpperCase()} by {viewApp.deanApproval.approvedByName} ({new Date(viewApp.deanApproval.approvedAt || '').toLocaleString()})</p>
                )}
              </div>
            </div>

            {/* Proof Section */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-800">Cloudinary Medical Proof Certificate:</span>
                {viewApp.medicalProofUrl && (
                  <a
                    href={viewApp.medicalProofUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-1 text-blue-900 hover:text-amber-600 font-semibold"
                  >
                    <span>Open Full Size</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>

            <div className="flex justify-between items-center pt-2">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => downloadMedicalLeavePDF(viewApp)}
                  className="px-3 py-1.5 rounded bg-blue-900 hover:bg-blue-950 text-white font-medium text-xs flex items-center space-x-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  <span>Download PDF</span>
                </button>
                <button
                  onClick={() => printMedicalLeavePDF(viewApp)}
                  className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs flex items-center space-x-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
              </div>

              <button
                onClick={() => setViewApp(null)}
                className="px-4 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- EDIT APPLICATION & LETTER MODAL --- */}
      {editApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2 text-blue-950 font-serif font-bold text-lg">
                <FileEdit className="w-5 h-5 text-amber-600" />
                <span>Edit Application & Custom Letter Body</span>
              </div>
              <button
                onClick={() => setEditApp(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                {actionError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-6 text-xs">
              {/* Field Grid */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <h4 className="font-bold text-slate-900 font-serif text-sm flex items-center space-x-2">
                  <User className="w-4 h-4 text-blue-900" />
                  <span>1. Student & Application Metadata</span>
                </h4>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">Student Name</label>
                    <input
                      type="text"
                      required
                      value={editForm.studentName || ''}
                      onChange={(e) => setEditForm({ ...editForm, studentName: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">Registration Number</label>
                    <input
                      type="text"
                      required
                      value={editForm.registrationNumber || ''}
                      onChange={(e) => setEditForm({ ...editForm, registrationNumber: e.target.value.toUpperCase() })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-900 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">Programme</label>
                    <input
                      type="text"
                      required
                      value={editForm.programme || ''}
                      onChange={(e) => setEditForm({ ...editForm, programme: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">Semester</label>
                    <select
                      value={editForm.semester || '1'}
                      onChange={(e) => setEditForm({ ...editForm, semester: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-900"
                    >
                      {['1','2','3','4','5','6','7','8'].map((s) => (
                        <option key={s} value={s}>Semester {s}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">Start Date</label>
                    <input
                      type="date"
                      required
                      value={editForm.medicalStartDate || ''}
                      onChange={(e) => setEditForm({ ...editForm, medicalStartDate: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">End Date</label>
                    <input
                      type="date"
                      required
                      value={editForm.medicalEndDate || ''}
                      onChange={(e) => setEditForm({ ...editForm, medicalEndDate: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* APPLICATION LETTER EDITOR */}
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                  <div>
                    <h4 className="font-bold text-slate-900 font-serif text-sm flex items-center space-x-2">
                      <FileText className="w-4 h-4 text-amber-600" />
                      <span>2. Customize Application Letter Body Text</span>
                    </h4>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditForm({
                        ...editForm,
                        applicationLetter: getDefaultApplicationLetterText(editForm)
                      });
                    }}
                    className="inline-flex items-center space-x-1 px-3 py-1.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 text-xs font-semibold cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-blue-700" />
                    <span>Auto-fill Standard Text</span>
                  </button>
                </div>

                <textarea
                  rows={6}
                  value={editForm.applicationLetter || ''}
                  onChange={(e) => setEditForm({ ...editForm, applicationLetter: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-sans leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
              </div>

              {/* ACTION BAR */}
              <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-3 border-t border-slate-200">
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => {
                      const sampleApp: MedicalApplication = {
                        ...editApp,
                        ...(editForm as any)
                      };
                      downloadMedicalLeavePDF(sampleApp);
                    }}
                    className="px-3 py-1.5 rounded bg-blue-900 hover:bg-blue-950 text-white font-semibold text-xs flex items-center space-x-1.5 cursor-pointer shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5 text-amber-400" />
                    <span>Download Updated PDF</span>
                  </button>
                </div>

                <div className="flex items-center space-x-3">
                  <button
                    type="button"
                    onClick={() => setEditApp(null)}
                    className="px-4 py-2 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={isUpdating}
                    className="px-5 py-2 rounded bg-blue-900 hover:bg-blue-950 text-white font-semibold text-xs flex items-center space-x-1.5 disabled:opacity-60 cursor-pointer shadow-md"
                  >
                    {isUpdating ? (
                      <span>Saving Application...</span>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5 text-amber-400" />
                        <span>Save & Update Record</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- DELETE CONFIRMATION MODAL --- */}
      {deleteApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center space-x-3 text-rose-600">
              <div className="p-3 bg-rose-100 rounded-full">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold font-serif text-slate-900">Delete Medical Application</h3>
                <p className="text-xs text-slate-500">This action cannot be undone.</p>
              </div>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed">
              Are you sure you want to permanently delete the medical leave application for student{' '}
              <strong className="text-slate-900 font-semibold">{deleteApp.studentName}</strong> (Reg No:{' '}
              <span className="font-mono font-bold text-blue-900">{deleteApp.registrationNumber}</span>)?
            </p>

            {actionError && (
              <div className="p-2.5 bg-rose-50 text-rose-800 rounded text-xs">
                {actionError}
              </div>
            )}

            <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100 text-xs">
              <button
                onClick={() => setDeleteApp(null)}
                className="px-4 py-2 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold cursor-pointer"
              >
                Cancel
              </button>

              <button
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-5 py-2 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center space-x-1.5 disabled:opacity-60 cursor-pointer"
              >
                {isDeleting ? (
                  <span>Deleting...</span>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Confirm Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- VIEW USER MODAL --- */}
      {viewUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-5">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2 text-blue-950 font-serif font-bold text-lg">
                <User className="w-5 h-5 text-amber-600" />
                <span>User Account Details</span>
              </div>
              <button
                onClick={() => setViewUser(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg flex justify-between items-center">
                <span className="text-slate-500 uppercase font-semibold">Account Role</span>
                <span className="font-bold text-slate-900 uppercase bg-amber-100 text-amber-900 px-2 py-0.5 rounded border border-amber-200">{viewUser.role}</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg space-y-1">
                <span className="text-slate-500 uppercase font-semibold">Full Name</span>
                <p className="text-sm font-bold text-slate-900">{viewUser.name || 'N/A'}</p>
              </div>

              {viewUser.email && (
                <div className="p-3 bg-slate-50 rounded-lg space-y-1">
                  <span className="text-slate-500 uppercase font-semibold">Email Address</span>
                  <p className="font-mono font-semibold text-blue-950">{viewUser.email}</p>
                </div>
              )}

              {viewUser.registrationNumber && (
                <div className="p-3 bg-slate-50 rounded-lg space-y-1">
                  <span className="text-slate-500 uppercase font-semibold">Registration Number</span>
                  <p className="font-mono font-bold text-blue-950">{viewUser.registrationNumber}</p>
                </div>
              )}

              {viewUser.departmentName && (
                <div className="p-3 bg-slate-50 rounded-lg space-y-1">
                  <span className="text-slate-500 uppercase font-semibold">Department</span>
                  <p className="font-semibold text-slate-800">{viewUser.departmentName} ({viewUser.departmentId})</p>
                </div>
              )}

              {viewUser.deanCategoryName && (
                <div className="p-3 bg-slate-50 rounded-lg space-y-1">
                  <span className="text-slate-500 uppercase font-semibold">Dean Category</span>
                  <p className="font-semibold text-slate-800">{viewUser.deanCategoryName} ({viewUser.deanCategoryId})</p>
                </div>
              )}

              <div className="p-3 bg-slate-50 rounded-lg space-y-1">
                <span className="text-slate-500 uppercase font-semibold">User UID</span>
                <p className="font-mono text-[10px] text-slate-600 truncate">{viewUser.uid}</p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setViewUser(null)}
                className="px-4 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- EDIT USER MODAL --- */}
      {editUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-5">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2 text-blue-950 font-serif font-bold text-lg">
                <FileEdit className="w-5 h-5 text-amber-600" />
                <span>Edit User Account</span>
              </div>
              <button
                onClick={() => setEditUser(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {userActionError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                {userActionError}
              </div>
            )}

            <form onSubmit={handleSaveEditUser} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={editUserForm.name || ''}
                  onChange={(e) => setEditUserForm({ ...editUserForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-medium"
                />
              </div>

              {editUser.role !== 'student' && (
                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={editUserForm.email || ''}
                    onChange={(e) => setEditUserForm({ ...editUserForm, email: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-medium"
                  />
                </div>
              )}

              {editUser.role === 'student' && (
                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">Registration Number *</label>
                  <input
                    type="text"
                    required
                    value={editUserForm.registrationNumber || ''}
                    onChange={(e) => setEditUserForm({ ...editUserForm, registrationNumber: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-mono"
                  />
                </div>
              )}

              {(editUser.role === 'hod' || editUser.role === 'student') && (
                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">Department *</label>
                  <select
                    value={editUserForm.departmentName || editUserForm.departmentId || STANDARD_DEPARTMENTS[0]}
                    onChange={(e) => {
                      const canonical = getCanonicalDepartment(e.target.value);
                      setEditUserForm({
                        ...editUserForm,
                        departmentId: canonical.departmentId,
                        departmentName: canonical.departmentName,
                        department: canonical.departmentName
                      });
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-medium"
                  >
                    {allDepartmentOptions.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              )}

              {editUser.role === 'dean' && (
                <div>
                  <label className="block font-semibold text-slate-700 uppercase tracking-wider mb-1">Dean Category *</label>
                  <select
                    value={editUserForm.deanCategoryName || editUserForm.deanCategoryId || (deanCategoryList[0]?.deanCategoryName || 'Sciences & Engineering')}
                    onChange={(e) => {
                      const canonical = getCanonicalDeanCategory(e.target.value);
                      setEditUserForm({
                        ...editUserForm,
                        deanCategoryId: canonical.deanCategoryId,
                        deanCategoryName: canonical.deanCategoryName,
                        deanCategory: canonical.deanCategoryName as DeanCategory
                      });
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-medium"
                  >
                    {deanCategoryList.map((c) => (
                      <option key={c.deanCategoryId} value={c.deanCategoryName}>{c.deanCategoryName}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditUser(null)}
                  className="px-4 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingUser}
                  className="px-5 py-2 rounded-lg bg-blue-900 hover:bg-blue-950 text-white font-bold text-xs shadow cursor-pointer disabled:opacity-60"
                >
                  {isUpdatingUser ? 'Saving Changes...' : 'Save User Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- DELETE USER MODAL --- */}
      {deleteUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center space-x-3 text-rose-600">
              <div className="p-3 bg-rose-100 rounded-full">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold font-serif text-slate-900">Delete User Account</h3>
                <p className="text-xs text-slate-500">This action cannot be undone.</p>
              </div>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed">
              Are you sure you want to permanently delete the <strong className="uppercase text-slate-900">{deleteUser.role}</strong> account for{' '}
              <strong className="text-slate-900">{deleteUser.name || 'User'}</strong> ({deleteUser.email || deleteUser.registrationNumber})?
            </p>

            {userActionError && (
              <div className="p-2.5 bg-rose-50 text-rose-800 rounded text-xs">
                {userActionError}
              </div>
            )}

            <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100 text-xs">
              <button
                onClick={() => setDeleteUser(null)}
                className="px-4 py-2 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold cursor-pointer"
              >
                Cancel
              </button>

              <button
                onClick={handleConfirmDeleteUser}
                disabled={isDeletingUser}
                className="px-5 py-2 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center space-x-1.5 disabled:opacity-60 cursor-pointer"
              >
                {isDeletingUser ? (
                  <span>Deleting Account...</span>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Confirm Delete User</span>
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
