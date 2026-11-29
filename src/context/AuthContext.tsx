import React, { createContext, useContext, useEffect, useState } from 'react';
import { initializeApp, getApps } from 'firebase/app';
import { 
  User, 
  getAuth,
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut as firebaseSignOut,
  onAuthStateChanged,
  inMemoryPersistence,
  setPersistence,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword
} from 'firebase/auth';
import { auth, isLiveFirebaseConfigured } from '../config/firebase';
import { 
  createUserProfileInFirestore, 
  getUserProfileFromFirestore,
  getMockUsers,
  saveMockUser
} from '../services/firestoreService';
import { UserProfile } from '../types';
import { 
  DeanCategory, 
  getCanonicalDepartment, 
  getCanonicalDeanCategory 
} from '../utils/deanRouting';

let secondaryAuthInstance: any = null;

const getSecondaryAuth = async () => {
  if (secondaryAuthInstance) {
    return secondaryAuthInstance;
  }
  const secondaryApps = getApps().filter(app => app.name === 'SecondaryAuthApp');
  const secondaryApp = secondaryApps.length > 0 
    ? secondaryApps[0] 
    : initializeApp(auth.app.options, 'SecondaryAuthApp');
  const secAuth = getAuth(secondaryApp);
  try {
    await setPersistence(secAuth, inMemoryPersistence);
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn('[ADMIN_PROVISIONING] Could not set inMemoryPersistence on secondaryAuth:', err);
    }
  }
  secondaryAuthInstance = secAuth;
  return secAuth;
};

export interface StudentImportRow {
  registrationNumber: string;
  name: string;
  programme: string;
  semester: string;
  department: string;
  password?: string;
}

interface AuthContextType {
  currentUser: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  registerStudent: (registrationNumber: string, password: string, department?: string) => Promise<void>;
  loginStudent: (registrationNumber: string, password: string) => Promise<void>;
  loginAdminOrStaff: (email: string, password: string, selectedRole: 'admin' | 'hod' | 'dean') => Promise<void>;
  createHodAccount: (name: string, email: string, password: string, department: string) => Promise<UserProfile>;
  createDeanAccount: (name: string, email: string, password: string, deanCategory: DeanCategory) => Promise<UserProfile>;
  createStudentAccount: (student: StudentImportRow) => Promise<UserProfile>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Helper to convert registration number to deterministic email
export const deriveInternalEmail = (regNo: string): string => {
  const clean = regNo.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${clean}@dav-medical.local`;
};

const MOCK_CURRENT_USER_KEY = 'dav_mock_auth_user_v1';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Sync auth state
  useEffect(() => {
    if (isLiveFirebaseConfigured) {
      const unsubscribe = onAuthStateChanged(auth, async (user) => {
        setCurrentUser(user);
        if (user) {
          try {
            const profile = await getUserProfileFromFirestore(user.uid);
            setUserProfile(profile);
          } catch (err) {
            console.error('Error fetching user profile:', err);
            setUserProfile(null);
          }
        } else {
          setUserProfile(null);
        }
        setLoading(false);
      });
      return () => unsubscribe();
    } else {
      // Mock auth initialization from localStorage
      try {
        const storedMock = localStorage.getItem(MOCK_CURRENT_USER_KEY);
        if (storedMock) {
          const parsed: UserProfile = JSON.parse(storedMock);
          const dept = getCanonicalDepartment(parsed.departmentId || parsed.departmentName || parsed.department || '');
          const deanCat = getCanonicalDeanCategory(parsed.deanCategoryId || parsed.deanCategoryName || parsed.deanCategory || '');
          
          const fullProfile: UserProfile = {
            ...parsed,
            departmentId: dept.departmentId,
            departmentName: dept.departmentName,
            department: dept.departmentName,
            deanCategoryId: deanCat.deanCategoryId,
            deanCategoryName: deanCat.deanCategoryName,
            deanCategory: deanCat.deanCategoryName as DeanCategory
          };

          setUserProfile(fullProfile);
          setCurrentUser({ uid: fullProfile.uid, email: fullProfile.email || `${fullProfile.registrationNumber}@dav-medical.local` } as User);
        }
      } catch (e) {
        console.error('Error restoring mock user:', e);
      }
      setLoading(false);
    }
  }, []);

  const registerStudent = async (
    _registrationNumber: string, 
    _password: string, 
    _department?: string
  ): Promise<void> => {
    throw new Error('Public registration is disabled. Student accounts must be provisioned by DAV University Administration.');
  };

  const loginStudent = async (registrationNumber: string, password: string): Promise<void> => {
    const cleanRegNo = registrationNumber.trim().toUpperCase();
    if (!cleanRegNo) {
      throw new Error('Please enter your Registration Number.');
    }

    const internalEmail = deriveInternalEmail(cleanRegNo);

    if (isLiveFirebaseConfigured) {
      try {
        const userCred = await signInWithEmailAndPassword(auth, internalEmail, password);
        const profile = await getUserProfileFromFirestore(userCred.user.uid);
        
        if (!profile || profile.role !== 'student') {
          await firebaseSignOut(auth);
          throw new Error('Account error: Student profile not found.');
        }
        setUserProfile(profile);
      } catch (error: any) {
        console.error('Student login error:', error);
        if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential') {
          throw new Error('Invalid Registration Number or Password.');
        }
        throw new Error('Login failed. Please verify your Registration Number and Password.');
      }
    } else {
      // Mock login
      const mockUid = `std_${cleanRegNo}`;
      const mockUsers = getMockUsers();
      const existing = mockUsers[mockUid] || Object.values(mockUsers).find(u => u.registrationNumber === cleanRegNo);

      const dept = getCanonicalDepartment(existing?.departmentId || existing?.departmentName || existing?.department || 'CSE');

      const profile: UserProfile = {
        uid: existing?.uid || mockUid,
        registrationNumber: cleanRegNo,
        name: existing?.name || 'Student Name',
        role: 'student',
        departmentId: dept.departmentId,
        departmentName: dept.departmentName,
        department: dept.departmentName,
        createdAt: existing?.createdAt || new Date().toISOString()
      };
      saveMockUser(profile);
      localStorage.setItem(MOCK_CURRENT_USER_KEY, JSON.stringify(profile));
      setUserProfile(profile);
      setCurrentUser({ uid: profile.uid, email: internalEmail } as User);
    }
  };

  const loginAdminOrStaff = async (
    email: string, 
    password: string, 
    selectedRole: 'admin' | 'hod' | 'dean'
  ): Promise<void> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      throw new Error('Please enter your email address.');
    }

    if (isLiveFirebaseConfigured) {
      try {
        const userCred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        const profile = await getUserProfileFromFirestore(userCred.user.uid);

        if (!profile) {
          await firebaseSignOut(auth);
          throw new Error('Account Error: User profile not found in system.');
        }

        if (profile.role !== selectedRole) {
          await firebaseSignOut(auth);
          throw new Error(`Access Denied: Your account role (${profile.role.toUpperCase()}) does not match the selected ${selectedRole.toUpperCase()} panel.`);
        }

        setUserProfile(profile);
      } catch (error: any) {
        console.error('Admin/Staff login error:', error);
        if (error.message.includes('Access Denied')) {
          throw error;
        }
        throw new Error('Invalid email, password, or account role credentials.');
      }
    } else {
      // Mock admin or staff login
      const mockUsers = getMockUsers();
      let matched = Object.values(mockUsers).find(u => u.email?.toLowerCase() === cleanEmail);

      // Default seed profiles for demo testing
      if (!matched) {
        if (selectedRole === 'admin') {
          matched = {
            uid: `admin_seed_${Date.now()}`,
            name: 'System Admin',
            email: cleanEmail,
            role: 'admin',
            createdAt: new Date().toISOString()
          };
          saveMockUser(matched);
        } else if (selectedRole === 'hod') {
          const dept = getCanonicalDepartment('Computer Science & Engineering');
          matched = {
            uid: `hod_seed_${Date.now()}`,
            name: 'Dr. ABC (HOD)',
            email: cleanEmail,
            role: 'hod',
            departmentId: dept.departmentId,
            departmentName: dept.departmentName,
            department: dept.departmentName,
            createdAt: new Date().toISOString()
          };
          saveMockUser(matched);
        } else if (selectedRole === 'dean') {
          const deanCat = getCanonicalDeanCategory('Computer Science & Technology');
          matched = {
            uid: `dean_seed_${Date.now()}`,
            name: 'Dr. XYZ (Dean)',
            email: cleanEmail,
            role: 'dean',
            deanCategoryId: deanCat.deanCategoryId,
            deanCategoryName: deanCat.deanCategoryName,
            deanCategory: deanCat.deanCategoryName as DeanCategory,
            createdAt: new Date().toISOString()
          };
          saveMockUser(matched);
        }
      }

      if (!matched) {
        throw new Error('Account not found.');
      }

      if (matched.role !== selectedRole) {
        throw new Error(`Access Denied: Account role (${matched.role.toUpperCase()}) does not match the selected ${selectedRole.toUpperCase()} panel.`);
      }

      // Normalize matched canonical fields
      const dept = getCanonicalDepartment(matched.departmentId || matched.departmentName || matched.department || '');
      const deanCat = getCanonicalDeanCategory(matched.deanCategoryId || matched.deanCategoryName || matched.deanCategory || '');

      const fullProfile: UserProfile = {
        ...matched,
        departmentId: dept.departmentId,
        departmentName: dept.departmentName,
        department: dept.departmentName,
        deanCategoryId: deanCat.deanCategoryId,
        deanCategoryName: deanCat.deanCategoryName,
        deanCategory: deanCat.deanCategoryName as DeanCategory
      };

      saveMockUser(fullProfile);
      localStorage.setItem(MOCK_CURRENT_USER_KEY, JSON.stringify(fullProfile));
      setUserProfile(fullProfile);
      setCurrentUser({ uid: fullProfile.uid, email: cleanEmail } as User);
    }
  };

  const createHodAccount = async (
    name: string,
    email: string,
    password: string,
    department: string
  ): Promise<UserProfile> => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    const dept = getCanonicalDepartment(department);

    if (!cleanName || !cleanEmail || !password || !dept.departmentId) {
      throw new Error('All HOD account fields are required.');
    }

    if (isLiveFirebaseConfigured) {
      const primaryAdmin = auth.currentUser;
      if (!primaryAdmin) {
        throw new Error('Administrative privilege required: No active administrator session found in primary Firebase Auth.');
      }

      if (import.meta.env.DEV) {
        console.debug('[ADMIN_PROVISIONING] Phase 1 - Primary Admin verification passed', {
          operation: 'create_hod_account',
          adminUid: primaryAdmin.uid,
          targetDepartment: dept.departmentId
        });
      }

      let userCred;
      try {
        const secondaryAuth = await getSecondaryAuth();
        userCred = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, password);
        
        if (import.meta.env.DEV) {
          console.debug('[ADMIN_PROVISIONING] Phase 2 - Auth account created via secondary instance', {
            operation: 'create_hod_account',
            newUid: userCred.user.uid,
            primaryAdminUid: auth.currentUser?.uid
          });
        }

        // Clean up secondary session immediately to prevent persistence leakage
        await firebaseSignOut(secondaryAuth).catch(() => {});
      } catch (authErr: any) {
        if (import.meta.env.DEV) {
          console.error('[ADMIN_PROVISIONING_ERROR] Phase 2 failed (Firebase Auth)', {
            operation: 'create_hod_account',
            code: authErr?.code,
            message: authErr?.message
          });
        }
        throw new Error(authErr.message || 'Failed to create HOD authentication account.');
      }

      // Assert primary Admin session remains active
      if (!auth.currentUser || auth.currentUser.uid !== primaryAdmin.uid) {
        throw new Error('Security state failure: Primary Administrator session was altered during account provisioning.');
      }

      try {
        if (import.meta.env.DEV) {
          console.debug('[ADMIN_PROVISIONING] Phase 3 - Pre-write verification:');
          console.debug('  capturedAdminUid:            ', primaryAdmin.uid);
          console.debug('  currentPrimaryAuthUid:       ', auth.currentUser?.uid || 'NONE');
          console.debug('  uidMatches:                  ', auth.currentUser?.uid === primaryAdmin.uid);
          console.debug('  isPrimaryAuthPresent:        ', Boolean(auth.currentUser));
          console.debug('  targetDoc:                   ', `users/${userCred.user.uid}`);
          console.debug('  targetRole:                  ', 'hod');
        }

        const profile = await createUserProfileInFirestore(userCred.user.uid, {
          name: cleanName,
          email: cleanEmail,
          role: 'hod',
          departmentId: dept.departmentId,
          departmentName: dept.departmentName
        });
        return profile;
      } catch (firestoreErr: any) {
        if (import.meta.env.DEV) {
          console.error('[ADMIN_PROVISIONING_ERROR] Phase 3 failed (Firestore profile write)');
          console.error('  error.code:                  ', firestoreErr?.code || 'undefined');
          console.error('  error.message:               ', firestoreErr?.message || 'undefined');
          console.error('  error.name:                  ', firestoreErr?.name || 'undefined');
          console.error('  targetDoc:                   ', `users/${userCred.user.uid}`);
          console.error('  targetRole:                  ', 'hod');
          console.error('  primaryAuthUid:              ', auth.currentUser?.uid || 'NONE');
          console.error('  isPrimaryAuthPresent:        ', Boolean(auth.currentUser));
        }
        throw new Error(firestoreErr.message || 'Failed to write HOD profile to database.');
      }
    } else {
      const mockUid = `hod_${cleanEmail.replace(/[^a-z0-9]/g, '_')}_${Date.now()}`;
      const profile: UserProfile = {
        uid: mockUid,
        name: cleanName,
        email: cleanEmail,
        role: 'hod',
        departmentId: dept.departmentId,
        departmentName: dept.departmentName,
        department: dept.departmentName,
        createdAt: new Date().toISOString()
      };
      saveMockUser(profile);
      return profile;
    }
  };

  const createDeanAccount = async (
    name: string,
    email: string,
    password: string,
    deanCategoryInput: DeanCategory
  ): Promise<UserProfile> => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    const deanCat = getCanonicalDeanCategory(deanCategoryInput);

    if (!cleanName || !cleanEmail || !password || !deanCat.deanCategoryId) {
      throw new Error('All Dean account fields are required.');
    }

    if (isLiveFirebaseConfigured) {
      const primaryAdmin = auth.currentUser;
      if (!primaryAdmin) {
        throw new Error('Administrative privilege required: No active administrator session found in primary Firebase Auth.');
      }

      if (import.meta.env.DEV) {
        console.debug('[ADMIN_PROVISIONING] Phase 1 - Primary Admin verification passed', {
          operation: 'create_dean_account',
          adminUid: primaryAdmin.uid,
          targetCategory: deanCat.deanCategoryId
        });
      }

      let userCred;
      try {
        const secondaryAuth = await getSecondaryAuth();
        userCred = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, password);

        if (import.meta.env.DEV) {
          console.debug('[ADMIN_PROVISIONING] Phase 2 - Auth account created via secondary instance', {
            operation: 'create_dean_account',
            newUid: userCred.user.uid,
            primaryAdminUid: auth.currentUser?.uid
          });
        }

        // Clean up secondary session immediately
        await firebaseSignOut(secondaryAuth).catch(() => {});
      } catch (authErr: any) {
        if (import.meta.env.DEV) {
          console.error('[ADMIN_PROVISIONING_ERROR] Phase 2 failed (Firebase Auth)', {
            operation: 'create_dean_account',
            code: authErr?.code,
            message: authErr?.message
          });
        }
        throw new Error(authErr.message || 'Failed to create Dean authentication account.');
      }

      // Assert primary Admin session remains active
      if (!auth.currentUser || auth.currentUser.uid !== primaryAdmin.uid) {
        throw new Error('Security state failure: Primary Administrator session was altered during account provisioning.');
      }

      try {
        if (import.meta.env.DEV) {
          console.debug('[ADMIN_PROVISIONING] Phase 3 - Pre-write verification:');
          console.debug('  capturedAdminUid:            ', primaryAdmin.uid);
          console.debug('  currentPrimaryAuthUid:       ', auth.currentUser?.uid || 'NONE');
          console.debug('  uidMatches:                  ', auth.currentUser?.uid === primaryAdmin.uid);
          console.debug('  isPrimaryAuthPresent:        ', Boolean(auth.currentUser));
          console.debug('  targetDoc:                   ', `users/${userCred.user.uid}`);
          console.debug('  targetRole:                  ', 'dean');
        }

        const profile = await createUserProfileInFirestore(userCred.user.uid, {
          name: cleanName,
          email: cleanEmail,
          role: 'dean',
          deanCategoryId: deanCat.deanCategoryId,
          deanCategoryName: deanCat.deanCategoryName,
          deanCategory: deanCat.deanCategoryName as DeanCategory
        });
        return profile;
      } catch (firestoreErr: any) {
        if (import.meta.env.DEV) {
          console.error('[ADMIN_PROVISIONING_ERROR] Phase 3 failed (Firestore profile write)');
          console.error('  error.code:                  ', firestoreErr?.code || 'undefined');
          console.error('  error.message:               ', firestoreErr?.message || 'undefined');
          console.error('  error.name:                  ', firestoreErr?.name || 'undefined');
          console.error('  targetDoc:                   ', `users/${userCred.user.uid}`);
          console.error('  targetRole:                  ', 'dean');
          console.error('  primaryAuthUid:              ', auth.currentUser?.uid || 'NONE');
          console.error('  isPrimaryAuthPresent:        ', Boolean(auth.currentUser));
        }
        throw new Error(firestoreErr.message || 'Failed to write Dean profile to database.');
      }
    } else {
      const mockUid = `dean_${cleanEmail.replace(/[^a-z0-9]/g, '_')}_${Date.now()}`;
      const profile: UserProfile = {
        uid: mockUid,
        name: cleanName,
        email: cleanEmail,
        role: 'dean',
        deanCategoryId: deanCat.deanCategoryId,
        deanCategoryName: deanCat.deanCategoryName,
        deanCategory: deanCat.deanCategoryName as DeanCategory,
        createdAt: new Date().toISOString()
      };
      saveMockUser(profile);
      return profile;
    }
  };

  const createStudentAccount = async (student: StudentImportRow): Promise<UserProfile> => {
    const cleanRegNo = student.registrationNumber.trim().toUpperCase();
    const password = student.password || '1234567890';
    const internalEmail = deriveInternalEmail(cleanRegNo);
    const dept = getCanonicalDepartment(student.department);

    if (isLiveFirebaseConfigured) {
      const primaryAdmin = auth.currentUser;
      if (!primaryAdmin) {
        throw new Error('Administrative privilege required: No active administrator session found in primary Firebase Auth.');
      }

      if (import.meta.env.DEV) {
        console.debug('[ADMIN_PROVISIONING] Phase 1 - Primary Admin verification passed', {
          operation: 'create_student_account',
          adminUid: primaryAdmin.uid,
          registrationNumber: cleanRegNo
        });
      }

      let userCred;
      try {
        const secondaryAuth = await getSecondaryAuth();
        userCred = await createUserWithEmailAndPassword(secondaryAuth, internalEmail, password);

        if (import.meta.env.DEV) {
          console.debug('[ADMIN_PROVISIONING] Phase 2 - Auth account created via secondary instance', {
            operation: 'create_student_account',
            newUid: userCred.user.uid,
            primaryAdminUid: auth.currentUser?.uid
          });
        }

        // Clean up secondary session immediately
        await firebaseSignOut(secondaryAuth).catch(() => {});
      } catch (authErr: any) {
        if (import.meta.env.DEV) {
          console.error('[ADMIN_PROVISIONING_ERROR] Phase 2 failed (Firebase Auth)', {
            operation: 'create_student_account',
            code: authErr?.code,
            message: authErr?.message
          });
        }
        throw new Error(authErr.message || `Failed to create student authentication account for ${cleanRegNo}.`);
      }

      // Assert primary Admin session remains active
      if (!auth.currentUser || auth.currentUser.uid !== primaryAdmin.uid) {
        throw new Error('Security state failure: Primary Administrator session was altered during account provisioning.');
      }

      try {
        if (import.meta.env.DEV) {
          console.debug('[ADMIN_PROVISIONING] Phase 3 - Pre-write verification:');
          console.debug('  capturedAdminUid:            ', primaryAdmin.uid);
          console.debug('  currentPrimaryAuthUid:       ', auth.currentUser?.uid || 'NONE');
          console.debug('  uidMatches:                  ', auth.currentUser?.uid === primaryAdmin.uid);
          console.debug('  isPrimaryAuthPresent:        ', Boolean(auth.currentUser));
          console.debug('  targetDoc:                   ', `users/${userCred.user.uid}`);
          console.debug('  targetRole:                  ', 'student');
        }

        const profile = await createUserProfileInFirestore(userCred.user.uid, {
          registrationNumber: cleanRegNo,
          name: student.name,
          role: 'student',
          departmentId: dept.departmentId,
          departmentName: dept.departmentName
        });
        return profile;
      } catch (firestoreErr: any) {
        if (import.meta.env.DEV) {
          console.error('[ADMIN_PROVISIONING_ERROR] Phase 3 failed (Firestore profile write)');
          console.error('  error.code:                  ', firestoreErr?.code || 'undefined');
          console.error('  error.message:               ', firestoreErr?.message || 'undefined');
          console.error('  error.name:                  ', firestoreErr?.name || 'undefined');
          console.error('  targetDoc:                   ', `users/${userCred.user.uid}`);
          console.error('  targetRole:                  ', 'student');
          console.error('  primaryAuthUid:              ', auth.currentUser?.uid || 'NONE');
          console.error('  isPrimaryAuthPresent:        ', Boolean(auth.currentUser));
        }
        throw new Error(firestoreErr.message || `Failed to write student profile for ${cleanRegNo} to database.`);
      }
    } else {
      const mockUid = `std_${cleanRegNo}`;
      const profile: UserProfile = {
        uid: mockUid,
        registrationNumber: cleanRegNo,
        name: student.name,
        role: 'student',
        departmentId: dept.departmentId,
        departmentName: dept.departmentName,
        department: dept.departmentName,
        createdAt: new Date().toISOString()
      };
      saveMockUser(profile);
      return profile;
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string): Promise<void> => {
    if (!currentPassword || !currentPassword.trim()) {
      throw new Error('Current password is required.');
    }
    if (!newPassword || newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters long.');
    }

    if (isLiveFirebaseConfigured && auth.currentUser) {
      const user = auth.currentUser;
      const email = user.email;
      if (!email) {
        throw new Error('No user email associated with the active authentication session.');
      }
      try {
        const credential = EmailAuthProvider.credential(email, currentPassword);
        await reauthenticateWithCredential(user, credential);
        await updatePassword(user, newPassword);
      } catch (err: any) {
        console.error('Firebase password change error:', err);
        if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
          throw new Error('The current password entered is incorrect.');
        } else if (err.code === 'auth/weak-password') {
          throw new Error('The new password is too weak. Please use at least 6 characters.');
        } else if (err.code === 'auth/requires-recent-login') {
          throw new Error('For security reasons, please log out and log back in before updating your password.');
        }
        throw new Error(err.message || 'Failed to update password in Firebase.');
      }
    } else {
      // Mock auth environment
      const mockUid = currentUser?.uid || userProfile?.uid;
      if (mockUid) {
        const mockUsers = getMockUsers();
        const target = mockUsers[mockUid] || Object.values(mockUsers).find(u => u.uid === mockUid || u.registrationNumber === userProfile?.registrationNumber);
        if (target) {
          target.password = newPassword;
          saveMockUser(target);
        }
      }
    }
  };

  const logout = async (): Promise<void> => {
    if (isLiveFirebaseConfigured) {
      await firebaseSignOut(auth);
    }
    localStorage.removeItem(MOCK_CURRENT_USER_KEY);
    setCurrentUser(null);
    setUserProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userProfile,
        loading,
        registerStudent,
        loginStudent,
        loginAdminOrStaff,
        createHodAccount,
        createDeanAccount,
        createStudentAccount,
        changePassword,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
