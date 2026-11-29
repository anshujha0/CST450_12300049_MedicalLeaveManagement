export interface CanonicalDepartment {
  departmentId: string;
  departmentName: string;
}

export interface CanonicalDeanCategory {
  deanCategoryId: string;
  deanCategoryName: string;
}

export type DeanCategory = string;

export const CANONICAL_DEAN_CATEGORIES: CanonicalDeanCategory[] = [
  { deanCategoryId: 'CST', deanCategoryName: 'Computer Science & Technology' },
  { deanCategoryId: 'SCI_ENG', deanCategoryName: 'Sciences & Engineering' },
  { deanCategoryId: 'CBME_CAT', deanCategoryName: 'CBME' },
  { deanCategoryId: 'LAW_CAT', deanCategoryName: 'Law & Legal Studies' },
  { deanCategoryId: 'AGRI_CAT', deanCategoryName: 'Agricultural Sciences' },
  { deanCategoryId: 'DSW', deanCategoryName: 'Dean Students’ Welfare' }
];

export const DEAN_CATEGORIES: string[] = [
  'Sciences & Engineering',
  'Computer Science & Technology',
  'CBME',
  'Law & Legal Studies',
  'Agricultural Sciences',
  'Dean Students’ Welfare'
];

export const CANONICAL_DEPARTMENTS: CanonicalDepartment[] = [
  { departmentId: 'CSE', departmentName: 'Computer Science & Engineering' },
  { departmentId: 'CA', departmentName: 'Computer Applications' },
  { departmentId: 'ME', departmentName: 'Mechanical Engineering' },
  { departmentId: 'CIVIL', departmentName: 'Civil Engineering' },
  { departmentId: 'EE', departmentName: 'Electrical Engineering' },
  { departmentId: 'ECE', departmentName: 'Electronics & Communication Engineering' },
  { departmentId: 'CBME', departmentName: 'Chemical & Bio-Medical Engineering' },
  { departmentId: 'BIOTECH', departmentName: 'Biotechnology' },
  { departmentId: 'LAW', departmentName: 'Law & Legal Studies' },
  { departmentId: 'AGRI', departmentName: 'Agricultural Sciences' },
  { departmentId: 'PHYSICS', departmentName: 'Physics' },
  { departmentId: 'CHEMISTRY', departmentName: 'Chemistry' },
  { departmentId: 'MATH', departmentName: 'Mathematics' },
  { departmentId: 'COMMERCE', departmentName: 'Commerce & Business Management' },
  { departmentId: 'HUMANITIES', departmentName: 'Humanities & Social Sciences' }
];

export const STANDARD_DEPARTMENTS = CANONICAL_DEPARTMENTS.map(d => d.departmentName);

/**
 * Normalizes any input department ID or name string to a CanonicalDepartment object.
 */
export const getCanonicalDepartment = (input: string): CanonicalDepartment => {
  const clean = (input || '').trim().toUpperCase();

  if (!clean) {
    return CANONICAL_DEPARTMENTS[0]; // Default CSE
  }

  // Exact ID match
  const matchById = CANONICAL_DEPARTMENTS.find(d => d.departmentId === clean);
  if (matchById) return matchById;

  // Partial match by name or common acronyms
  if (clean.includes('COMPUTER SCIENCE') || clean.includes('CSE')) {
    return CANONICAL_DEPARTMENTS.find(d => d.departmentId === 'CSE')!;
  }
  if (clean.includes('COMPUTER APPLICATION') || clean.includes('BCA') || clean.includes('MCA')) {
    return CANONICAL_DEPARTMENTS.find(d => d.departmentId === 'CA')!;
  }
  if (clean.includes('MECHANICAL') || clean.includes('ME')) {
    return CANONICAL_DEPARTMENTS.find(d => d.departmentId === 'ME')!;
  }
  if (clean.includes('CIVIL')) {
    return CANONICAL_DEPARTMENTS.find(d => d.departmentId === 'CIVIL')!;
  }
  if (clean.includes('ELECTRICAL') || clean.includes('EE')) {
    return CANONICAL_DEPARTMENTS.find(d => d.departmentId === 'EE')!;
  }
  if (clean.includes('ELECTRONICS') || clean.includes('ECE')) {
    return CANONICAL_DEPARTMENTS.find(d => d.departmentId === 'ECE')!;
  }
  if (clean.includes('LAW') || clean.includes('LEGAL')) {
    return CANONICAL_DEPARTMENTS.find(d => d.departmentId === 'LAW')!;
  }
  if (clean.includes('AGRICUL') || clean.includes('AGRI')) {
    return CANONICAL_DEPARTMENTS.find(d => d.departmentId === 'AGRI')!;
  }
  if (clean.includes('BIO-MEDICAL') || clean.includes('CHEMICAL') || clean.includes('CBME')) {
    return CANONICAL_DEPARTMENTS.find(d => d.departmentId === 'CBME')!;
  }
  if (clean.includes('BIOTECH')) {
    return CANONICAL_DEPARTMENTS.find(d => d.departmentId === 'BIOTECH')!;
  }
  if (clean.includes('PHYSIC')) {
    return CANONICAL_DEPARTMENTS.find(d => d.departmentId === 'PHYSICS')!;
  }
  if (clean.includes('CHEMIS')) {
    return CANONICAL_DEPARTMENTS.find(d => d.departmentId === 'CHEMISTRY')!;
  }
  if (clean.includes('MATH')) {
    return CANONICAL_DEPARTMENTS.find(d => d.departmentId === 'MATH')!;
  }
  if (clean.includes('COMMERCE') || clean.includes('BUSINESS')) {
    return CANONICAL_DEPARTMENTS.find(d => d.departmentId === 'COMMERCE')!;
  }
  if (clean.includes('HUMANIT')) {
    return CANONICAL_DEPARTMENTS.find(d => d.departmentId === 'HUMANITIES')!;
  }

  // Name equality fallback
  const matchByName = CANONICAL_DEPARTMENTS.find(
    d => d.departmentName.toLowerCase() === input.trim().toLowerCase()
  );
  if (matchByName) return matchByName;

  // Custom or dynamic department fallback: generate a clean uppercase ID
  if (input && input.trim()) {
    const customId = clean.replace(/[^A-Z0-9]/g, '_').substring(0, 15) || 'DEPT';
    return {
      departmentId: customId,
      departmentName: input.trim()
    };
  }

  // Default fallback
  return CANONICAL_DEPARTMENTS[0];
};

/**
 * Normalizes any input Dean Category ID or Name to a CanonicalDeanCategory object.
 */
export const getCanonicalDeanCategory = (input: string): CanonicalDeanCategory => {
  const clean = (input || '').trim().toUpperCase();

  const matchById = CANONICAL_DEAN_CATEGORIES.find(c => c.deanCategoryId === clean);
  if (matchById) return matchById;

  const matchByName = CANONICAL_DEAN_CATEGORIES.find(
    c => c.deanCategoryName.toLowerCase() === input.trim().toLowerCase()
  );
  if (matchByName) return matchByName;

  // Check dynamically saved Dean categories from localStorage
  try {
    const raw = localStorage.getItem('dav_dean_categories_v1');
    if (raw) {
      const dynamicList: CanonicalDeanCategory[] = JSON.parse(raw);
      const matchDynamic = dynamicList.find(
        c => c.deanCategoryId === clean || c.deanCategoryName.toLowerCase() === input.trim().toLowerCase()
      );
      if (matchDynamic) return matchDynamic;
    }
  } catch {}

  const dept = getCanonicalDepartment(input);
  if (dept.departmentId === 'CSE' || dept.departmentId === 'CA') {
    return CANONICAL_DEAN_CATEGORIES.find(c => c.deanCategoryId === 'CST')!;
  }
  if (dept.departmentId === 'LAW') {
    return CANONICAL_DEAN_CATEGORIES.find(c => c.deanCategoryId === 'LAW_CAT')!;
  }
  if (dept.departmentId === 'AGRI') {
    return CANONICAL_DEAN_CATEGORIES.find(c => c.deanCategoryId === 'AGRI_CAT')!;
  }
  if (dept.departmentId === 'CBME' || dept.departmentId === 'BIOTECH') {
    return CANONICAL_DEAN_CATEGORIES.find(c => c.deanCategoryId === 'CBME_CAT')!;
  }

  // Fallback for custom Dean category names
  if (input && input.trim()) {
    const customId = clean.replace(/[^A-Z0-9]/g, '_').substring(0, 15) || 'DEAN_CAT';
    return {
      deanCategoryId: customId,
      deanCategoryName: input.trim()
    };
  }

  return CANONICAL_DEAN_CATEGORIES.find(c => c.deanCategoryId === 'SCI_ENG')!;
};

/**
 * Legacy compatibility helper
 */
export const getDeanCategoryForDepartment = (
  department: string,
  programme: string = ''
): DeanCategory => {
  const combined = `${department} ${programme}`;
  return getCanonicalDeanCategory(combined).deanCategoryName as DeanCategory;
};
