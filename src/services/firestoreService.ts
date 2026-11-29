import { 
  doc, 
  getDoc, 
  setDoc, 
  addDoc, 
  collection, 
  query, 
  where, 
  limit,
  getDocs, 
  updateDoc, 
  deleteDoc, 
  serverTimestamp 
} from 'firebase/firestore';
import { auth, db, isLiveFirebaseConfigured } from '../config/firebase';
import { UserProfile, MedicalApplication, UserRole, ApplicationWorkflowStatus } from '../types';
import { 
  getCanonicalDepartment, 
  getCanonicalDeanCategory, 
  DeanCategory,
  CANONICAL_DEAN_CATEGORIES,
  CanonicalDeanCategory
} from '../utils/deanRouting';
import { formatDoctorName } from '../utils/formatters';

const MOCK_USERS_KEY = 'dav_mock_users_v1';
const MOCK_APPS_KEY = 'dav_mock_medical_applications_v1';

export const getStoredDeanCategories = async (): Promise<CanonicalDeanCategory[]> => {
  if (isLiveFirebaseConfigured) {
    try {
      const docRef = doc(db, 'settings', 'deanCategories');
      const snap = await getDoc(docRef);
      if (snap.exists() && snap.data().categories && Array.isArray(snap.data().categories)) {
        return snap.data().categories as CanonicalDeanCategory[];
      }
    } catch (e) {
      console.warn('Could not read deanCategories from Firestore, falling back to local:', e);
    }
  }

  try {
    const raw = localStorage.getItem('dav_dean_categories_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {}

  return CANONICAL_DEAN_CATEGORIES;
};

export const saveStoredDeanCategories = async (categories: CanonicalDeanCategory[]): Promise<void> => {
  localStorage.setItem('dav_dean_categories_v1', JSON.stringify(categories));
  if (isLiveFirebaseConfigured) {
    try {
      const docRef = doc(db, 'settings', 'deanCategories');
      await setDoc(docRef, { categories }, { merge: true });
    } catch (e) {
      console.warn('Could not save deanCategories to Firestore:', e);
    }
  }
};

// Local storage helpers for mock mode testing
export const getMockUsers = (): Record<string, UserProfile> => {
  try {
    return JSON.parse(localStorage.getItem(MOCK_USERS_KEY) || '{}');
  } catch {
    return {};
  }
};

export const saveMockUser = (user: UserProfile) => {
  const users = getMockUsers();
  users[user.uid] = user;
  localStorage.setItem(MOCK_USERS_KEY, JSON.stringify(users));
};

export const getMockApplications = (): MedicalApplication[] => {
  try {
    return JSON.parse(localStorage.getItem(MOCK_APPS_KEY) || '[]');
  } catch {
    return [];
  }
};

export const saveMockApplications = (apps: MedicalApplication[]) => {
  localStorage.setItem(MOCK_APPS_KEY, JSON.stringify(apps));
};

// --- USER PROFILE SERVICES ---

export const createUserProfileInFirestore = async (
  uid: string, 
  profileData: Omit<UserProfile, 'uid' | 'createdAt'>
): Promise<UserProfile> => {
  let deptId = profileData.departmentId;
  let deptName = profileData.departmentName || profileData.department;

  if (deptId || deptName) {
    const canonical = getCanonicalDepartment(deptId || deptName || '');
    deptId = canonical.departmentId;
    deptName = canonical.departmentName;
  }

  let deanCatId = profileData.deanCategoryId;
  let deanCatName = profileData.deanCategoryName || profileData.deanCategory;

  if (deanCatId || deanCatName) {
    const canonicalDean = getCanonicalDeanCategory(deanCatId || deanCatName || '');
    deanCatId = canonicalDean.deanCategoryId;
    deanCatName = canonicalDean.deanCategoryName as DeanCategory;
  }

  const profile: UserProfile = {
    uid,
    ...profileData,
    departmentId: deptId,
    departmentName: deptName,
    department: deptName,
    deanCategoryId: deanCatId,
    deanCategoryName: deanCatName,
    deanCategory: deanCatName as DeanCategory,
    createdAt: new Date().toISOString()
  };

  if (isLiveFirebaseConfigured) {
    try {
      const userRef = doc(db, 'users', uid);
      await setDoc(userRef, {
        registrationNumber: profile.registrationNumber || null,
        name: profile.name || null,
        email: profile.email || null,
        role: profile.role,
        departmentId: profile.departmentId || null,
        departmentName: profile.departmentName || null,
        deanCategoryId: profile.deanCategoryId || null,
        deanCategoryName: profile.deanCategoryName || null,
        createdAt: serverTimestamp()
      });
      if (import.meta.env.DEV) {
        console.debug('[FIRESTORE_WRITE_SUCCESS] Profile document written', {
          docPath: `users/${uid}`,
          role: profile.role
        });
      }
      return profile;
    } catch (error: any) {
      if (import.meta.env.DEV) {
        console.error('[FIRESTORE_WRITE_ERROR] setDoc failed on users/' + uid);
        console.error('  error.code:                  ', error?.code || 'undefined');
        console.error('  error.message:               ', error?.message || 'undefined');
        console.error('  error.name:                  ', error?.name || 'undefined');
        console.error('  targetDoc:                   ', `users/${uid}`);
        console.error('  targetRole:                  ', profile.role);
        console.error('  primaryAuthUid:              ', auth.currentUser?.uid || 'NONE');
        console.error('  isPrimaryAuthPresent:        ', Boolean(auth.currentUser));
      }
      throw error;
    }
  } else {
    saveMockUser(profile);
    return profile;
  }
};

export const getUserProfileFromFirestore = async (uid: string): Promise<UserProfile | null> => {
  if (isLiveFirebaseConfigured) {
    try {
      const userRef = doc(db, 'users', uid);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data();
        const dept = getCanonicalDepartment(data.departmentId || data.departmentName || data.department || '');
        const deanCat = getCanonicalDeanCategory(data.deanCategoryId || data.deanCategoryName || data.deanCategory || '');

        return {
          uid: snap.id,
          registrationNumber: data.registrationNumber,
          name: data.name,
          email: data.email,
          role: (data.role ? String(data.role).trim().toLowerCase() : '') as UserRole,
          departmentId: dept.departmentId,
          departmentName: dept.departmentName,
          department: dept.departmentName,
          deanCategoryId: deanCat.deanCategoryId,
          deanCategoryName: deanCat.deanCategoryName,
          deanCategory: deanCat.deanCategoryName as DeanCategory,
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : data.createdAt
        };
      }
      return null;
    } catch (error) {
      console.error('Firestore get user profile error:', error);
      throw error;
    }
  }
  
  const mockUsers = getMockUsers();
  const raw = mockUsers[uid];
  if (raw) {
    const dept = getCanonicalDepartment(raw.departmentId || raw.departmentName || raw.department || '');
    const hasDeanCat = raw.role === 'dean' || Boolean(raw.deanCategoryId || raw.deanCategoryName || raw.deanCategory);
    const rawCat = raw.deanCategoryId || raw.deanCategoryName || raw.deanCategory;
    const deanCat = hasDeanCat && rawCat
      ? getCanonicalDeanCategory(rawCat)
      : null;
    return {
      ...raw,
      departmentId: dept.departmentId,
      departmentName: dept.departmentName,
      department: dept.departmentName,
      deanCategoryId: deanCat?.deanCategoryId || undefined,
      deanCategoryName: deanCat?.deanCategoryName || undefined,
      deanCategory: deanCat ? (deanCat.deanCategoryName as DeanCategory) : undefined
    };
  }
  return null;
};

export const getAllUserProfilesFromFirestore = async (): Promise<UserProfile[]> => {
  if (isLiveFirebaseConfigured) {
    try {
      const querySnap = await getDocs(collection(db, 'users'));
      const users: UserProfile[] = [];
      querySnap.forEach((docSnap) => {
        const data = docSnap.data();
        const role = (data.role ? String(data.role).trim().toLowerCase() : '') as UserRole;
        const dept = getCanonicalDepartment(data.departmentId || data.departmentName || data.department || '');
        const hasDeanCat = role === 'dean' || Boolean(data.deanCategoryId || data.deanCategoryName || data.deanCategory);
        const rawCat = data.deanCategoryId || data.deanCategoryName || data.deanCategory;
        const deanCat = hasDeanCat && rawCat
          ? getCanonicalDeanCategory(rawCat)
          : null;

        users.push({
          uid: docSnap.id,
          registrationNumber: data.registrationNumber,
          name: data.name,
          email: data.email,
          role,
          departmentId: dept.departmentId,
          departmentName: dept.departmentName,
          department: dept.departmentName,
          deanCategoryId: deanCat?.deanCategoryId || undefined,
          deanCategoryName: deanCat?.deanCategoryName || undefined,
          deanCategory: deanCat ? (deanCat.deanCategoryName as DeanCategory) : undefined,
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : data.createdAt
        });
      });
      return users.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    } catch (error) {
      console.error('Firestore get all users error:', error);
      throw error;
    }
  }

  const mockUsers = getMockUsers();
  return Object.values(mockUsers).map(raw => {
    const role = (raw.role ? String(raw.role).trim().toLowerCase() : '') as UserRole;
    const dept = getCanonicalDepartment(raw.departmentId || raw.departmentName || raw.department || '');
    const hasDeanCat = role === 'dean' || Boolean(raw.deanCategoryId || raw.deanCategoryName || raw.deanCategory);
    const rawCat = raw.deanCategoryId || raw.deanCategoryName || raw.deanCategory;
    const deanCat = hasDeanCat && rawCat
      ? getCanonicalDeanCategory(rawCat)
      : null;
    return {
      ...raw,
      role,
      departmentId: dept.departmentId,
      departmentName: dept.departmentName,
      department: dept.departmentName,
      deanCategoryId: deanCat?.deanCategoryId || undefined,
      deanCategoryName: deanCat?.deanCategoryName || undefined,
      deanCategory: deanCat ? (deanCat.deanCategoryName as DeanCategory) : undefined
    };
  }).sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
};

export const updateUserProfileInFirestore = async (
  uid: string,
  updatedData: Partial<UserProfile>
): Promise<UserProfile> => {
  let deptId = updatedData.departmentId;
  let deptName = updatedData.departmentName || updatedData.department;

  if (deptId || deptName) {
    const canonical = getCanonicalDepartment(deptId || deptName || '');
    deptId = canonical.departmentId;
    deptName = canonical.departmentName;
  }

  let deanCatId = updatedData.deanCategoryId;
  let deanCatName = updatedData.deanCategoryName || updatedData.deanCategory;

  if (deanCatId || deanCatName) {
    const canonicalDean = getCanonicalDeanCategory(deanCatId || deanCatName || '');
    deanCatId = canonicalDean.deanCategoryId;
    deanCatName = canonicalDean.deanCategoryName as DeanCategory;
  }

  const patch: any = {
    ...updatedData,
    ...(deptId ? { departmentId: deptId, departmentName: deptName, department: deptName } : {}),
    ...(deanCatId ? { deanCategoryId: deanCatId, deanCategoryName: deanCatName, deanCategory: deanCatName } : {})
  };

  if (isLiveFirebaseConfigured) {
    try {
      const userRef = doc(db, 'users', uid);
      await updateDoc(userRef, patch);
      const updated = await getUserProfileFromFirestore(uid);
      if (!updated) {
        throw new Error(`User profile with uid ${uid} not found after update.`);
      }
      return updated;
    } catch (error) {
      console.error('Firestore update user error:', error);
      throw error;
    }
  }

  const mockUsers = getMockUsers();
  if (mockUsers[uid]) {
    mockUsers[uid] = { ...mockUsers[uid], ...patch };
    localStorage.setItem(MOCK_USERS_KEY, JSON.stringify(mockUsers));
  }

  return (await getUserProfileFromFirestore(uid)) || ({ uid, ...patch } as UserProfile);
};

export const deleteUserProfileFromFirestore = async (uid: string): Promise<void> => {
  if (isLiveFirebaseConfigured) {
    try {
      const userRef = doc(db, 'users', uid);
      await deleteDoc(userRef);
      return;
    } catch (error) {
      console.error('Firestore delete user error:', error);
      throw error;
    }
  }

  const mockUsers = getMockUsers();
  delete mockUsers[uid];
  localStorage.setItem(MOCK_USERS_KEY, JSON.stringify(mockUsers));
};

export interface ResolvedHodResult {
  uid: string;
  name: string;
  found: boolean;
}

// Helper: Resolve canonical department HOD routing from Firestore users or mock directory
export const resolveHodForDepartment = async (departmentId: string): Promise<ResolvedHodResult> => {
  const canonical = getCanonicalDepartment(departmentId);

  if (isLiveFirebaseConfigured) {
    try {
      const q = query(
        collection(db, 'users'),
        where('role', '==', 'hod'),
        where('departmentId', '==', canonical.departmentId),
        limit(1)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        const hodDoc = snap.docs[0];
        const data = hodDoc.data();
        return {
          uid: hodDoc.id,
          name: data.name || `HOD (${canonical.departmentName})`,
          found: true
        };
      }
      // Query completed successfully, but no active HOD document was found for this department
      return {
        uid: '',
        name: `HOD (${canonical.departmentName})`,
        found: false
      };
    } catch (error: any) {
      console.error('Failed to query HOD from Firestore:', error);
      throw new Error(`Database query failed while looking up Head of Department for ${canonical.departmentName}: ${error.message || error}`);
    }
  }

  // Fallback: Check mock users
  const mockUsers = getMockUsers();
  const found = Object.values(mockUsers).find(
    u => u.role === 'hod' && (u.departmentId === canonical.departmentId || u.departmentName === canonical.departmentName)
  );
  if (found) {
    return {
      uid: found.uid,
      name: found.name || `HOD (${canonical.departmentName})`,
      found: true
    };
  }

  return {
    uid: '',
    name: `HOD (${canonical.departmentName})`,
    found: false
  };
};

export interface DeanRoutingInfo {
  uid: string;
  name: string;
  email?: string;
  deanCategoryId: string;
  deanCategoryName: string;
}

// Helper: Query all active Dean accounts and map them by deanCategoryId
export const getActiveDeansMap = async (): Promise<Record<string, DeanRoutingInfo>> => {
  const deansMap: Record<string, DeanRoutingInfo> = {};

  if (isLiveFirebaseConfigured) {
    try {
      const q = query(
        collection(db, 'users'),
        where('role', 'in', ['dean', 'Dean', 'DEAN'])
      );
      const snap = await getDocs(q);
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        const rawCat = data.deanCategoryId || data.deanCategoryName || data.deanCategory || '';
        const deanCat = getCanonicalDeanCategory(rawCat);
        if (deanCat?.deanCategoryId) {
          deansMap[deanCat.deanCategoryId] = {
            uid: docSnap.id,
            name: data.name ? formatDoctorName(data.name) : 'Dean',
            email: data.email || '',
            deanCategoryId: deanCat.deanCategoryId,
            deanCategoryName: deanCat.deanCategoryName
          };
        }
      });
      return deansMap;
    } catch (e) {
      console.warn('Could not query Deans from Firestore, using fallback:', e);
    }
  }

  // Fallback: Check mock users
  const mockUsers = getMockUsers();
  Object.values(mockUsers).forEach((u) => {
    if (u.role === 'dean') {
      const rawCat = u.deanCategoryId || u.deanCategoryName || u.deanCategory || '';
      const deanCat = getCanonicalDeanCategory(rawCat);
      if (deanCat?.deanCategoryId) {
        deansMap[deanCat.deanCategoryId] = {
          uid: u.uid,
          name: u.name ? formatDoctorName(u.name) : 'Dean',
          email: u.email || '',
          deanCategoryId: deanCat.deanCategoryId,
          deanCategoryName: deanCat.deanCategoryName
        };
      }
    }
  });

  return deansMap;
};

export const claimHodApplication = async (
  applicationId: string,
  hodInfo: { uid: string; name: string }
): Promise<void> => {
  if (isLiveFirebaseConfigured) {
    const docRef = doc(db, 'medicalApplications', applicationId);
    try {
      await updateDoc(docRef, {
        assignedHodUid: hodInfo.uid,
        assignedHodName: hodInfo.name
      });
      return;
    } catch (claimErr: any) {
      console.warn('HOD claim update failed, reloading application state:', claimErr);

      // Reload application to provide accurate diagnostics on whether it was claimed or changed
      try {
        const reloadSnap = await getDoc(docRef);
        if (!reloadSnap.exists()) {
          throw new Error('Claim failed: Application does not exist.');
        }
        const currentData = reloadSnap.data();

        if (currentData.status !== 'hod_pending') {
          throw new Error(`Claim failed: Application is no longer pending HOD review (current status: "${currentData.status}").`);
        }

        if (currentData.assignedHodUid && currentData.assignedHodUid !== hodInfo.uid) {
          const ownerName = currentData.assignedHodName || currentData.assignedHodUid;
          throw new Error(`Claim conflict: Application was already claimed by another Head of Department (${ownerName}).`);
        }
      } catch (reloadErr: any) {
        if (reloadErr.message && reloadErr.message.startsWith('Claim')) {
          throw reloadErr;
        }
      }

      throw claimErr;
    }
  }

  const mockApps = getMockApplications();
  const idx = mockApps.findIndex(a => a.id === applicationId);
  if (idx !== -1) {
    const current = mockApps[idx];
    if (current.status !== 'hod_pending') {
      throw new Error(`Claim failed: Application is no longer pending HOD review (current status: "${current.status}").`);
    }
    if (current.assignedHodUid && current.assignedHodUid !== hodInfo.uid) {
      throw new Error(`Claim conflict: Application was already claimed by another Head of Department (${current.assignedHodName || current.assignedHodUid}).`);
    }
    mockApps[idx].assignedHodUid = hodInfo.uid;
    mockApps[idx].assignedHodName = hodInfo.name;
    saveMockApplications(mockApps);
  }
};

export const assignHodToApplication = async (
  applicationId: string,
  hodInfo: { uid: string; name: string }
): Promise<void> => {
  return claimHodApplication(applicationId, hodInfo);
};

// --- MEDICAL APPLICATION SERVICES ---

export const createMedicalApplication = async (
  appData: Partial<MedicalApplication> & { studentUid: string }
): Promise<MedicalApplication> => {
  // Step 1: Read student's trusted profile to get authoritative departmentId & departmentName
  const studentProfile = await getUserProfileFromFirestore(appData.studentUid);

  if (isLiveFirebaseConfigured) {
    if (!studentProfile) {
      throw new Error('Student profile not found. Medical applications require an existing student account.');
    }
    if (studentProfile.role !== 'student') {
      throw new Error('Access denied: Only registered students may submit medical applications.');
    }
    if (!studentProfile.departmentId) {
      throw new Error('Student profile is missing an assigned academic department.');
    }
  }

  const dept = getCanonicalDepartment(
    studentProfile?.departmentId || studentProfile?.departmentName || appData.departmentId || appData.departmentName || appData.department || 'CSE'
  );
  // Respect student's selected Dean category, falling back to department default if not chosen
  const deanCat = getCanonicalDeanCategory(
    appData.assignedDeanCategoryId || appData.assignedDeanCategoryName || appData.deanCategory || dept.departmentId
  );

  // Step 2: Department-based HOD assignment
  const resolvedHod = await resolveHodForDepartment(dept.departmentId);

  if (isLiveFirebaseConfigured && !resolvedHod.found) {
    throw new Error(
      `Unable to submit medical application: No active Head of Department (HOD) is registered for ${dept.departmentName} (${dept.departmentId}). Applications must be assigned to an active HOD for review. Please contact university administration.`
    );
  }

  const status: ApplicationWorkflowStatus = 'hod_pending';

  const fullAppData: Omit<MedicalApplication, 'id' | 'createdAt'> = {
    studentUid: appData.studentUid,
    registrationNumber: (studentProfile?.registrationNumber || appData.registrationNumber || '').toUpperCase(),
    studentName: appData.studentName || studentProfile?.name || 'Student Name',
    programme: appData.programme || 'B.Tech',
    semester: appData.semester || '1',
    
    departmentId: dept.departmentId,
    departmentName: dept.departmentName,
    department: dept.departmentName,

    assignedHodUid: appData.assignedHodUid || resolvedHod.uid || '',
    assignedHodName: appData.assignedHodName || resolvedHod.name,

    assignedDeanCategoryId: deanCat.deanCategoryId,
    assignedDeanCategoryName: deanCat.deanCategoryName,
    assignedDeanName: appData.assignedDeanName || '',
    deanCategory: deanCat.deanCategoryName as DeanCategory,

    medicalStartDate: appData.medicalStartDate || '',
    medicalEndDate: appData.medicalEndDate || '',
    doctorName: appData.doctorName || '',
    hospitalName: appData.hospitalName || '',
    diseaseName: appData.diseaseName || '',
    medicalProofUrl: appData.medicalProofUrl || '',
    cloudinaryPublicId: appData.cloudinaryPublicId || '',

    status,
    hodApproval: { decision: null },
    deanApproval: { decision: null }
  };

  if (isLiveFirebaseConfigured) {
    try {
      const docRef = await addDoc(collection(db, 'medicalApplications'), {
        ...fullAppData,
        createdAt: serverTimestamp()
      });
      return {
        id: docRef.id,
        ...fullAppData,
        createdAt: new Date().toISOString()
      };
    } catch (error) {
      console.error('Firestore add application error:', error);
      throw error;
    }
  }

  // Local storage fallback
  const mockApps = getMockApplications();
  const newApp: MedicalApplication = {
    id: `app_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    ...fullAppData,
    createdAt: new Date().toISOString()
  };
  mockApps.unshift(newApp);
  saveMockApplications(mockApps);
  return newApp;
};

const mapDocToApplication = (docId: string, d: any): MedicalApplication => {
  const dept = getCanonicalDepartment(d.departmentId || d.departmentName || d.department || '');
  const deanCat = getCanonicalDeanCategory(d.assignedDeanCategoryId || d.assignedDeanCategoryName || d.deanCategory || dept.departmentId);

  return {
    id: docId,
    studentUid: d.studentUid,
    registrationNumber: d.registrationNumber,
    studentName: d.studentName,
    programme: d.programme,
    semester: d.semester,
    
    departmentId: dept.departmentId,
    departmentName: dept.departmentName,
    department: dept.departmentName,

    assignedHodUid: d.assignedHodUid,
    assignedHodName: d.assignedHodName,

    assignedDeanCategoryId: deanCat.deanCategoryId,
    assignedDeanCategoryName: deanCat.deanCategoryName,
    assignedDeanName: d.assignedDeanName || '',
    deanCategory: deanCat.deanCategoryName as DeanCategory,

    medicalStartDate: d.medicalStartDate,
    medicalEndDate: d.medicalEndDate,
    doctorName: d.doctorName,
    hospitalName: d.hospitalName,
    diseaseName: d.diseaseName,
    medicalProofUrl: d.medicalProofUrl,
    cloudinaryPublicId: d.cloudinaryPublicId,
    applicationLetter: d.applicationLetter,

    status: (d.status as ApplicationWorkflowStatus) || 'hod_pending',
    hodApproval: d.hodApproval || { decision: null },
    deanApproval: d.deanApproval ? {
      ...d.deanApproval,
      approvedDates: d.deanApproval.approvedDates || d.approvedDates || [],
      totalDaysApproved: d.deanApproval.totalDaysApproved || d.approvedDates?.length || (d.deanApproval.approvedDates ? d.deanApproval.approvedDates.length : undefined),
      isSpecialCase: Boolean(d.deanApproval.isSpecialCase || d.isSpecialCase)
    } : { decision: null },
    approvedDates: d.approvedDates || d.deanApproval?.approvedDates || [],
    isSpecialCase: Boolean(d.isSpecialCase || d.deanApproval?.isSpecialCase),
    createdAt: d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : (d.createdAt || new Date().toISOString())
  };
};

export const getStudentApplications = async (studentUid: string): Promise<MedicalApplication[]> => {
  if (isLiveFirebaseConfigured) {
    try {
      const q = query(
        collection(db, 'medicalApplications'),
        where('studentUid', '==', studentUid)
      );
      const querySnap = await getDocs(q);
      const apps: MedicalApplication[] = [];
      querySnap.forEach((docSnap) => {
        apps.push(mapDocToApplication(docSnap.id, docSnap.data()));
      });
      return apps.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      console.error('Firestore get student apps error:', error);
      throw error;
    }
  }

  const mockApps = getMockApplications();
  return mockApps
    .filter(a => a.studentUid === studentUid)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

export const calculateStudentSemesterConsumedDays = (
  applications: MedicalApplication[],
  semester: string,
  excludeAppId?: string
): number => {
  const normSem = String(semester || '1').trim();
  return applications
    .filter(app => 
      (!excludeAppId || app.id !== excludeAppId) &&
      String(app.semester || '1').trim() === normSem &&
      app.status === 'dean_approved'
    )
    .reduce((sum, app) => {
      const dates = app.deanApproval?.approvedDates || app.approvedDates;
      const daysCount = (dates && dates.length > 0)
        ? dates.length
        : (app.deanApproval?.totalDaysApproved || 0);
      return sum + daysCount;
    }, 0);
};

export const getStudentSemesterMedicalQuota = async (
  studentUid: string,
  semester: string
): Promise<{ consumedDays: number; remainingDays: number; maxAllowed: number }> => {
  const apps = await getStudentApplications(studentUid);
  const consumed = calculateStudentSemesterConsumedDays(apps, semester);
  return {
    consumedDays: consumed,
    remainingDays: Math.max(0, 15 - consumed),
    maxAllowed: 15
  };
};

export const getApplicationsForHod = async (hodUser: { uid: string; departmentId?: string; departmentName?: string; department?: string }): Promise<MedicalApplication[]> => {
  const canonicalDept = getCanonicalDepartment(hodUser.departmentId || hodUser.departmentName || hodUser.department || '');
  
  if (isLiveFirebaseConfigured) {
    try {
      const q = query(
        collection(db, 'medicalApplications'),
        where('departmentId', '==', canonicalDept.departmentId)
      );
      const querySnap = await getDocs(q);
      const apps: MedicalApplication[] = [];
      querySnap.forEach((docSnap) => {
        apps.push(mapDocToApplication(docSnap.id, docSnap.data()));
      });
      return apps.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      console.error('Firestore get HOD apps error:', error);
      throw error;
    }
  }

  const mockApps = getMockApplications();
  return mockApps
    .map(a => mapDocToApplication(a.id || '', a))
    .filter(a => {
      const appDept = getCanonicalDepartment(a.departmentId || a.departmentName || a.department || '');
      return appDept.departmentId === canonicalDept.departmentId;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

export const getApplicationsForDean = async (deanUser: { uid: string; deanCategoryId?: string; deanCategoryName?: string; deanCategory?: string }): Promise<MedicalApplication[]> => {
  const canonicalDean = getCanonicalDeanCategory(deanUser.deanCategoryId || deanUser.deanCategoryName || deanUser.deanCategory || '');

  if (isLiveFirebaseConfigured) {
    try {
      const q = query(
        collection(db, 'medicalApplications'),
        where('assignedDeanCategoryId', '==', canonicalDean.deanCategoryId)
      );
      const querySnap = await getDocs(q);
      const apps: MedicalApplication[] = [];
      querySnap.forEach((docSnap) => {
        apps.push(mapDocToApplication(docSnap.id, docSnap.data()));
      });
      return apps.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      console.error('Firestore get Dean apps error:', error);
      throw error;
    }
  }

  const mockApps = getMockApplications();
  return mockApps
    .map(a => mapDocToApplication(a.id || '', a))
    .filter(a => {
      const appDeanCat = getCanonicalDeanCategory(a.assignedDeanCategoryId || a.assignedDeanCategoryName || a.deanCategory || a.departmentId || '');
      return appDeanCat.deanCategoryId === canonicalDean.deanCategoryId;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

export const getAllMedicalApplicationsForAdmin = async (): Promise<MedicalApplication[]> => {
  if (isLiveFirebaseConfigured) {
    try {
      const querySnap = await getDocs(collection(db, 'medicalApplications'));
      const apps: MedicalApplication[] = [];
      querySnap.forEach((docSnap) => {
        apps.push(mapDocToApplication(docSnap.id, docSnap.data()));
      });
      return apps.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      console.error('Firestore get all apps for admin error:', error);
      throw error;
    }
  }

  const mockApps = getMockApplications();
  return mockApps
    .map(a => mapDocToApplication(a.id || '', a))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

export const updateMedicalApplicationInFirestore = async (
  id: string,
  updatedData: Partial<MedicalApplication>
): Promise<void> => {
  if (isLiveFirebaseConfigured) {
    try {
      const docRef = doc(db, 'medicalApplications', id);
      await updateDoc(docRef, updatedData);
      return;
    } catch (error) {
      console.error('Firestore update app error:', error);
      throw error;
    }
  }

  // Fallback local update
  const mockApps = getMockApplications();
  const idx = mockApps.findIndex(a => a.id === id);
  if (idx !== -1) {
    mockApps[idx] = { ...mockApps[idx], ...updatedData };
    saveMockApplications(mockApps);
  }
};

export const processHodDecision = async (
  id: string,
  decision: 'approved' | 'rejected',
  hodInfo: { uid: string; name: string },
  reason?: string
): Promise<void> => {
  if (decision === 'rejected' && (!reason || !reason.trim())) {
    throw new Error('A non-empty rejection reason is required to reject an application.');
  }

  let decisionMakerName = hodInfo.name;
  if (isLiveFirebaseConfigured) {
    const profile = await getUserProfileFromFirestore(hodInfo.uid);
    if (profile?.name) {
      decisionMakerName = profile.name;
    }
  }

  // Ensure application is assigned to this HOD before submitting decision if not already assigned
  if (isLiveFirebaseConfigured) {
    const docRef = doc(db, 'medicalApplications', id);
    const appSnap = await getDoc(docRef);
    if (appSnap.exists()) {
      const appData = appSnap.data();
      if (!appData.assignedHodUid) {
        await claimHodApplication(id, { uid: hodInfo.uid, name: decisionMakerName });
      } else if (appData.assignedHodUid !== hodInfo.uid) {
        throw new Error('Access denied: This application is assigned to another Head of Department.');
      }
    }
  } else {
    const mockApps = getMockApplications();
    const idx = mockApps.findIndex(a => a.id === id);
    if (idx !== -1) {
      if (!mockApps[idx].assignedHodUid) {
        await claimHodApplication(id, { uid: hodInfo.uid, name: decisionMakerName });
      } else if (mockApps[idx].assignedHodUid !== hodInfo.uid) {
        throw new Error('Access denied: This application is assigned to another Head of Department.');
      }
    }
  }

  const timestamp = new Date().toISOString();
  
  let newStatus: ApplicationWorkflowStatus = 'hod_rejected';
  if (decision === 'approved') {
    newStatus = 'dean_pending';
  }

  const updateData: Partial<MedicalApplication> = {
    status: newStatus,
    assignedHodUid: hodInfo.uid,
    assignedHodName: decisionMakerName,
    hodApproval: {
      decision,
      approvedByUid: hodInfo.uid,
      approvedByName: decisionMakerName,
      approvedAt: timestamp,
      reason: reason ? reason.trim() : ''
    }
  };

  await updateMedicalApplicationInFirestore(id, updateData);
};

export const processDeanDecision = async (
  id: string,
  decision: 'approved' | 'rejected',
  deanInfo: { uid: string; name: string },
  reason?: string,
  approvedDates?: string[],
  isSpecialCase?: boolean
): Promise<void> => {
  if (decision === 'rejected' && (!reason || !reason.trim())) {
    throw new Error('A non-empty rejection reason is required to reject an application.');
  }

  let decisionMakerName = deanInfo.name;
  if (isLiveFirebaseConfigured) {
    const profile = await getUserProfileFromFirestore(deanInfo.uid);
    if (profile?.name) {
      decisionMakerName = profile.name;
    }
  }

  const timestamp = new Date().toISOString();

  let newStatus: ApplicationWorkflowStatus = 'dean_rejected';
  if (decision === 'approved') {
    newStatus = 'dean_approved';
  }

  const updateData: any = {
    status: newStatus,
    deanApproval: {
      decision,
      approvedByUid: deanInfo.uid,
      approvedByName: decisionMakerName,
      approvedAt: timestamp,
      reason: reason ? reason.trim() : '',
      approvedDates: approvedDates || [],
      totalDaysApproved: approvedDates ? approvedDates.length : 0,
      isSpecialCase: Boolean(isSpecialCase)
    }
  };

  await updateMedicalApplicationInFirestore(id, updateData);
};

export const deleteMedicalApplicationFromFirestore = async (id: string): Promise<void> => {
  if (isLiveFirebaseConfigured) {
    try {
      const docRef = doc(db, 'medicalApplications', id);
      await deleteDoc(docRef);
      return;
    } catch (error) {
      console.error('Firestore delete app error:', error);
      throw error;
    }
  }

  // Fallback local delete
  const mockApps = getMockApplications();
  const filtered = mockApps.filter(a => a.id !== id);
  saveMockApplications(filtered);
};
