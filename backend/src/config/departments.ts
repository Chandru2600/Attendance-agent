export interface DepartmentConfig {
  code: string;
  usnCodes: string[];
  name: string;
  shortName: string;
  sections: string[];
  semesters: number[];
}

export const SDMCET_DEPARTMENTS: DepartmentConfig[] = [
  {
    code: 'CSE',
    usnCodes: ['CS'],
    name: 'Computer Science & Engineering',
    shortName: 'CSE',
    sections: ['A'],
    semesters: [1, 2, 3, 4, 5, 6, 7, 8],
  },
  {
    code: 'AIML',
    usnCodes: ['AI'],
    name: 'Artificial Intelligence & Machine Learning',
    shortName: 'AI & ML',
    sections: ['A'],
    semesters: [1, 2, 3, 4, 5, 6, 7, 8],
  },
  {
    code: 'ISE',
    usnCodes: ['IS'],
    name: 'Information Science & Engineering',
    shortName: 'ISE',
    sections: ['A'],
    semesters: [1, 2, 3, 4, 5, 6, 7, 8],
  },
  {
    code: 'ECE',
    usnCodes: ['EC'],
    name: 'Electronics & Communication Engineering',
    shortName: 'ECE',
    sections: ['A', 'B'],
    semesters: [1, 2, 3, 4, 5, 6, 7, 8],
  },
  {
    code: 'EEE',
    usnCodes: ['EE'],
    name: 'Electrical & Electronics Engineering',
    shortName: 'EEE',
    sections: ['A'],
    semesters: [1, 2, 3, 4, 5, 6, 7, 8],
  },
  {
    code: 'ME',
    usnCodes: ['ME'],
    name: 'Mechanical Engineering',
    shortName: 'MECH',
    sections: ['A', 'B'],
    semesters: [1, 2, 3, 4, 5, 6, 7, 8],
  },
  {
    code: 'CV',
    usnCodes: ['CV'],
    name: 'Civil Engineering',
    shortName: 'CIVIL',
    sections: ['A'],
    semesters: [1, 2, 3, 4, 5, 6, 7, 8],
  },
  {
    code: 'CH',
    usnCodes: ['CH'],
    name: 'Chemical Engineering',
    shortName: 'CHEM',
    sections: ['A'],
    semesters: [1, 2, 3, 4, 5, 6, 7, 8],
  },
  {
    code: 'MBA',
    usnCodes: ['MB', 'BA'],
    name: 'Master of Business Administration',
    shortName: 'MBA',
    sections: ['A'],
    semesters: [1, 2, 3, 4],
  },
];

export function findDepartmentConfig(input?: string | null): DepartmentConfig | undefined {
  if (!input) return undefined;
  const norm = input.trim().toLowerCase();
  return SDMCET_DEPARTMENTS.find(
    (d) =>
      d.code.toLowerCase() === norm ||
      d.name.toLowerCase() === norm ||
      d.shortName.toLowerCase() === norm ||
      d.usnCodes.some((u) => u.toLowerCase() === norm)
  );
}

/**
 * Infers SDMCET department from a VTU/SDMCET USN such as "2SD23AI013" or "2SD23ME045".
 */
export function inferDepartmentFromUSN(usn?: string | null): DepartmentConfig | undefined {
  if (!usn) return undefined;
  const match = usn.trim().toUpperCase().match(/^2SD\d{2}([A-Z]{2})\d+/);
  if (!match) return undefined;
  const branchCode = match[1];
  return SDMCET_DEPARTMENTS.find((d) => d.usnCodes.includes(branchCode));
}
