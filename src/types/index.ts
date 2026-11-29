import { DeanCategory } from '../utils/deanRouting';

export type UserRole = 'student' | 'hod' | 'dean' | 'admin';

export type ApplicationWorkflowStatus = 
  | 'submitted'
  | 'hod_pending'
  | 'hod_approved'
  | 'hod_rejected'
  | 'dean_pending'
  | 'dean_approved'
  | 'dean_rejected';

export interface ApprovalRecord {
  decision: 'approved' | 'rejected' | null;
  approvedByUid?: string | null;
  approvedByName?: string | null;
  approvedAt?: string | null;
  reason?: string | null;
  approvedDates?: string[]; // Array of YYYY-MM-DD dates granted by Dean
  totalDaysApproved?: number;
  isSpecialCase?: boolean;
}

export interface UserProfile {
  uid: string;
  registrationNumber?: string;
  name?: string;
  email?: string;
  password?: string;
  role: UserRole;
  departmentId?: string;
  departmentName?: string;
  department?: string; // legacy compatibility
  deanCategoryId?: string;
  deanCategoryName?: string;
  deanCategory?: DeanCategory; // legacy compatibility
  createdAt: any;
}

export interface MedicalApplication {
  id?: string;
  studentUid: string;
  registrationNumber: string;
  studentName: string;
  programme: string;
  semester: string;
  departmentId: string;
  departmentName: string;
  department?: string; // legacy fallback
  assignedHodUid?: string;
  assignedHodName?: string;
  assignedDeanCategoryId?: string;
  assignedDeanCategoryName?: string;
  assignedDeanName?: string;
  deanCategory?: DeanCategory; // legacy fallback
  medicalStartDate: string; // YYYY-MM-DD
  medicalEndDate: string;   // YYYY-MM-DD
  doctorName: string;
  hospitalName: string;
  diseaseName: string;
  medicalProofUrl: string;
  cloudinaryPublicId: string;
  status: ApplicationWorkflowStatus;
  approvedDates?: string[];
  hodApproval?: ApprovalRecord;
  deanApproval?: ApprovalRecord;
  isSpecialCase?: boolean;
  createdAt: any;
  applicationLetter?: string;
}

export interface ApplicationFormData {
  studentName: string;
  programme: string;
  semester: string;
  departmentId: string;
  departmentName: string;
  medicalStartDate: string;
  medicalEndDate: string;
  doctorName: string;
  hospitalName: string;
  diseaseName: string;
  medicalProofFile: File | null;
}

export interface CloudinaryUploadResponse {
  secure_url: string;
  public_id: string;
  format: string;
  resource_type: string;
  bytes: number;
}
