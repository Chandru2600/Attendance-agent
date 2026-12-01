import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../utils/prisma';
import { config } from '../config';
import { findDepartmentConfig, inferDepartmentFromUSN } from '../config/departments';

export interface RegisterDTO {
  name: string;
  email?: string;
  collegeId?: string;
  usn?: string;
  phoneNumber?: string;
  parentPhone?: string;
  password: string;
  role?: 'TEACHER' | 'STUDENT' | 'ADMIN';
  department?: string;
  semester?: number;
  section?: string;
  rollNumber?: string;
  designation?: string;
  subjectName?: string;
  courseCode?: string;
}

export interface LoginDTO {
  emailOrCollegeId: string;
  password: string;
}

export class AuthService {
  /**
   * Registers a new user (Student, Teacher, or Admin).
   */
  public static async register(data: RegisterDTO) {
    const role = data.role || 'STUDENT';
    if (!data.name || !data.name.trim()) {
      throw new Error('Full name is required.');
    }
    if (!data.password || data.password.length < 4) {
      throw new Error('Password must be at least 4 characters long.');
    }

    const preliminaryId = (data.usn || data.collegeId || '').trim().toUpperCase();
    const deptConfig =
      findDepartmentConfig(data.department) ||
      (role === 'STUDENT' ? inferDepartmentFromUSN(preliminaryId) : undefined);
    const department = deptConfig?.name || data.department?.trim() || 'Artificial Intelligence & Machine Learning';
    const shortDept = deptConfig?.shortName || department;
    const deptCode = deptConfig?.code || 'GEN';

    let rawId = ((role === 'TEACHER' ? (data.collegeId || data.usn) : (data.usn || data.collegeId || data.email)) || '').trim();

    if (role === 'TEACHER' && !rawId) {
      // Auto-generate institutional Faculty ID: FAC-<DEPT>-001, FAC-<DEPT>-002, ...
      const prefix = `FAC-${deptCode}-`;
      const existingFaculty = await prisma.user.findMany({
        where: { collegeId: { startsWith: prefix } },
        select: { collegeId: true },
      });
      let maxNum = 0;
      for (const f of existingFaculty) {
        const suffix = f.collegeId.slice(prefix.length);
        const num = parseInt(suffix, 10);
        if (!isNaN(num) && num > maxNum) maxNum = num;
      }
      rawId = `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
    }

    if (!rawId) {
      throw new Error(role === 'TEACHER' ? 'Faculty ID generation failed.' : 'USN is required for registration.');
    }

    const idUpper = rawId.toUpperCase();
    const email = (
      data.email ||
      (rawId.includes('@') ? rawId : `${rawId.toLowerCase()}@sdmcet.ac.in`)
    )
      .trim()
      .toLowerCase();

    const rawSection = (data.section || 'A').trim().toUpperCase();
    const section =
      deptConfig && !deptConfig.sections.includes(rawSection)
        ? deptConfig.sections[0]
        : rawSection;

    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          { collegeId: rawId },
          { collegeId: idUpper },
        ],
      },
    });

    if (existing) {
      throw new Error(`User with ID/Email "${rawId}" already exists.`);
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const semester = data.semester ? Number(data.semester) : 7;

    const user = await prisma.user.create({
      data: {
        name: data.name.trim(),
        email,
        collegeId: idUpper,
        phoneNumber: data.phoneNumber ? data.phoneNumber.trim() : null,
        parentPhone: data.parentPhone ? data.parentPhone.trim() : null,
        passwordHash,
        role,
        department,
        semester,
        section,
      },
    });

    let teacherRecord: any = null;
    let studentRecord: any = null;

    // Ensure semester record exists for this semester number
    let semesterObj = await prisma.semester.findFirst({
      where: { name: { contains: `Semester ${semester}` } },
    });
    if (!semesterObj) {
      semesterObj = await prisma.semester.create({
        data: {
          name: `Fall 2026 - Semester ${semester}`,
          academicYear: '2026-2027',
          startDate: new Date('2026-08-01'),
          endDate: new Date('2026-12-31'),
          isActive: true,
        },
      });
    }

    // Ensure class record exists for (department, semester, section)
    let classObj = await prisma.class.findFirst({
      where: {
        department,
        semesterId: semesterObj.id,
        section,
      },
    });
    if (!classObj) {
      classObj = await prisma.class.create({
        data: {
          name: `Sem ${semester} ${shortDept}`,
          department,
          semesterId: semesterObj.id,
          section,
        },
      });
    }

    // Create Student, Teacher, or Admin profile
    if (role === 'STUDENT') {
      studentRecord = await prisma.student.create({
        data: {
          userId: user.id,
          rollNumber: idUpper,
          department,
          semester,
          section,
        },
      });

      // Auto-enroll student into their class and existing department+semester subjects
      await prisma.classEnrollment.create({
        data: {
          studentId: studentRecord.id,
          classId: classObj.id,
        },
      });

      const deptSubjects = await prisma.subject.findMany({
        where: {
          department,
          semesterNumber: semester,
        },
      });
      for (const subj of deptSubjects) {
        await prisma.studentSubjectEnrollment.upsert({
          where: {
            studentId_subjectId: {
              studentId: studentRecord.id,
              subjectId: subj.id,
            },
          },
          update: {},
          create: {
            studentId: studentRecord.id,
            subjectId: subj.id,
          },
        });
      }
    } else if (role === 'TEACHER' || role === 'ADMIN') {
      teacherRecord = await prisma.teacher.create({
        data: {
          userId: user.id,
          department,
          designation: data.designation || (role === 'ADMIN' ? `Head of Department (${shortDept})` : 'Assistant Professor'),
        },
      });

      // If teacher specified subject and semester/course code, register it into the catalog
      if (data.subjectName && data.courseCode) {
        const courseCode = data.courseCode.trim().toUpperCase();
        const subjectName = data.subjectName.trim();

        let subjectObj = await prisma.subject.findFirst({
          where: { code: courseCode, department, semesterNumber: semester },
        });
        if (!subjectObj) {
          subjectObj = await prisma.subject.create({
            data: {
              code: courseCode,
              name: subjectName,
              department,
              semesterId: semesterObj.id,
              semesterNumber: semester,
            },
          });
        }
      }
    }

    const token = this.generateToken(user);

    return {
      user: {
        ...this.sanitizeUser(user),
        teacherId: teacherRecord?.id,
        studentId: studentRecord?.id,
      },
      token,
    };
  }

  /**
   * Authenticates user credentials with USN or email.
   */
  public static async login(data: LoginDTO) {
    const search = (data.emailOrCollegeId || '').trim();
    if (!search) {
      throw new Error('USN or email is required.');
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: search },
          { email: search.toLowerCase() },
          { collegeId: search },
          { collegeId: search.toUpperCase() },
          { collegeId: search.toLowerCase() },
          { studentProfile: { rollNumber: search } },
          { studentProfile: { rollNumber: search.toUpperCase() } },
          { studentProfile: { rollNumber: search.toLowerCase() } },
        ],
      },
      include: {
        studentProfile: { include: { faceProfile: true } },
        teacherProfile: true,
      },
    });

    if (!user) {
      throw new Error('Invalid USN/email or password.');
    }

    const isMatch = await bcrypt.compare(data.password, user.passwordHash);
    if (!isMatch) {
      throw new Error('Invalid USN/email or password.');
    }

    const token = this.generateToken(user);

    return {
      user: {
        ...this.sanitizeUser(user),
        studentId: user.studentProfile?.id,
        teacherId: user.teacherProfile?.id,
        hasRegisteredFace: !!user.studentProfile?.faceProfile,
      },
      token,
    };
  }

  /**
   * Retrieves user info by ID.
   */
  public static async getUserById(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        studentProfile: { include: { faceProfile: true, enrollments: true } },
        teacherProfile: true,
      },
    });

    if (!user) return null;

    return {
      ...this.sanitizeUser(user),
      studentId: user.studentProfile?.id,
      teacherId: user.teacherProfile?.id,
      hasRegisteredFace: !!user.studentProfile?.faceProfile,
    };
  }

  /**
   * Updates user profile info (name, department, semester, section, phoneNumber, parentPhone).
   */
  public static async updateProfile(
    userId: string,
    data: {
      name?: string;
      phoneNumber?: string;
      parentPhone?: string;
      department?: string;
      semester?: number | string;
      section?: string;
    }
  ) {
    const updateData: any = {};
    if (data.name !== undefined && data.name.trim()) updateData.name = data.name.trim();
    if (data.phoneNumber !== undefined) updateData.phoneNumber = data.phoneNumber.trim() || null;
    if (data.parentPhone !== undefined) updateData.parentPhone = data.parentPhone.trim() || null;
    if (data.department !== undefined && data.department.trim()) updateData.department = data.department.trim();
    if (data.semester !== undefined && data.semester !== null && data.semester !== '') {
      updateData.semester = Number(data.semester);
    }
    if (data.section !== undefined && data.section.trim()) {
      updateData.section = data.section.trim().toUpperCase();
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      include: {
        studentProfile: { include: { faceProfile: true, enrollments: true } },
        teacherProfile: true,
      },
    });

    if (user.studentProfile && (data.department || data.semester !== undefined || data.section)) {
      const studentUpdate: any = {};
      if (data.department) studentUpdate.department = data.department.trim();
      if (data.semester !== undefined && data.semester !== null && data.semester !== '') {
        studentUpdate.semester = Number(data.semester);
      }
      if (data.section) studentUpdate.section = data.section.trim().toUpperCase();

      await prisma.student.update({
        where: { id: user.studentProfile.id },
        data: studentUpdate,
      });
    }

    return {
      user: {
        ...this.sanitizeUser(user),
        studentId: user.studentProfile?.id,
        teacherId: user.teacherProfile?.id,
        hasRegisteredFace: !!user.studentProfile?.faceProfile,
      },
    };
  }

  /**
   * Resets password from the login screen by verifying USN/Faculty ID + registered full name.
   */
  public static async resetPassword(data: {
    emailOrCollegeId: string;
    verifyName: string;
    newPassword: string;
  }) {
    const search = (data.emailOrCollegeId || '').trim();
    const verifyName = (data.verifyName || '').trim().replace(/\s+/g, ' ').toLowerCase();
    const newPassword = data.newPassword || '';

    if (!search || !verifyName) {
      throw new Error('USN / Faculty ID and Registered Full Name are required.');
    }
    if (newPassword.length < 4) {
      throw new Error('New password must be at least 4 characters long.');
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: search },
          { email: search.toLowerCase() },
          { collegeId: search },
          { collegeId: search.toUpperCase() },
          { collegeId: search.toLowerCase() },
          { studentProfile: { rollNumber: search } },
          { studentProfile: { rollNumber: search.toUpperCase() } },
          { studentProfile: { rollNumber: search.toLowerCase() } },
        ],
      },
    });

    const normalizedStoredName = user?.name.trim().replace(/\s+/g, ' ').toLowerCase();
    if (!user || normalizedStoredName !== verifyName) {
      throw new Error('No matching account found for the provided ID and Full Name.');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    return { message: 'Password reset successful. You can now sign in with your new password.' };
  }

  /**
   * Changes password for an authenticated user after verifying current password.
   */
  public static async changePassword(
    userId: string,
    data: { currentPassword: string; newPassword: string }
  ) {
    if (!data.currentPassword || !data.newPassword) {
      throw new Error('Current password and new password are required.');
    }
    if (data.newPassword.length < 4) {
      throw new Error('New password must be at least 4 characters long.');
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('User not found.');

    const valid = await bcrypt.compare(data.currentPassword, user.passwordHash);
    if (!valid) {
      throw new Error('Current password is incorrect.');
    }

    const passwordHash = await bcrypt.hash(data.newPassword, 10);
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    return { message: 'Password updated successfully.' };
  }

  /**
   * Permanently deletes a user profile and cascades all associated records.
   */
  public static async deleteProfile(userId: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('User not found.');

    await prisma.user.delete({ where: { id: userId } });
    return { message: 'Profile and associated records deleted permanently.' };
  }

  private static generateToken(user: any): string {
    return jwt.sign(
      {
        id: user.id,
        email: user.email,
        collegeId: user.collegeId,
        role: user.role,
      },
      config.jwtSecret,
      { expiresIn: '7d' }
    );
  }

  private static sanitizeUser(user: any) {
    const { passwordHash, ...sanitized } = user;
    return sanitized;
  }
}
