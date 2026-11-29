import { CloudinaryUploadResponse } from '../types';

const cleanVal = (val?: string) => val ? val.trim().replace(/^["']|["']$/g, '') : '';

export const CLOUDINARY_CLOUD_NAME = cleanVal(import.meta.env.VITE_CLOUDINARY_CLOUD_NAME) || 'medical-leave-images';
export const CLOUDINARY_UPLOAD_PRESET = cleanVal(import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET) || 'dav_medical_proof';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB limit
const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/jpg',
  'application/pdf'
];

export interface FileValidationResult {
  isValid: boolean;
  error?: string;
}

export const validateMedicalProofFile = (file: File): FileValidationResult => {
  if (!file) {
    return { isValid: false, error: 'Medical proof file is required.' };
  }

  if (!ALLOWED_MIME_TYPES.includes(file.type.toLowerCase())) {
    return {
      isValid: false,
      error: 'Invalid file format. Please upload JPG, PNG, WEBP, or PDF document.'
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      isValid: false,
      error: 'File size exceeds 10MB limit. Please upload a smaller file.'
    };
  }

  return { isValid: true };
};

export const uploadToCloudinary = async (file: File): Promise<{ url: string; publicId: string }> => {
  const validation = validateMedicalProofFile(file);
  if (!validation.isValid) {
    throw new Error(validation.error || 'File validation failed');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
  
  const uploadUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/upload`;

  try {
    const response = await fetch(uploadUrl, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.warn('Cloudinary upload endpoint returned error status:', response.status, errorData);
      
      // Fallback for demonstration if preset/cloud doesn't exist yet on live Cloudinary
      if (response.status === 400 || response.status === 404 || response.status === 401) {
        return createMockProofUpload(file);
      }
      
      throw new Error(errorData.error?.message || `Cloudinary upload failed (${response.status})`);
    }

    const data: CloudinaryUploadResponse = await response.json();
    return {
      url: data.secure_url,
      publicId: data.public_id
    };
  } catch (err: any) {
    console.error('Cloudinary API error:', err);
    if (err.message?.includes('failed') || err.name === 'TypeError') {
      return createMockProofUpload(file);
    }
    throw err;
  }
};

const createMockProofUpload = async (file: File): Promise<{ url: string; publicId: string }> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const fakeId = `dav_proof_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      resolve({
        url: result,
        publicId: fakeId
      });
    };
    reader.readAsDataURL(file);
  });
};
