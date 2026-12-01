import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { SDMCET_DEPARTMENTS } from '../src/config/departments';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Cleaning old tables and seeding universal SDMCET multi-department schema...');

  // 1. Clean existing tables in dependency order
  await prisma.notificationLog.deleteMany();
  await prisma.verificationAttempt.deleteMany();
  await prisma.attendanceRecord.deleteMany();
  await prisma.attendanceSession.deleteMany();
  await prisma.faceProfile.deleteMany();
  await prisma.studentSubjectEnrollment.deleteMany();
  await prisma.classEnrollment.deleteMany();
  await prisma.student.deleteMany();
  await prisma.teacher.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.class.deleteMany();
  await prisma.semester.deleteMany();
  await prisma.user.deleteMany();

  // 2. Create Semesters 1 through 8
  const semesterMap = new Map<number, string>();
  for (let sem = 1; sem <= 8; sem++) {
    const created = await prisma.semester.create({
      data: {
        name: `Fall 2026 - Semester ${sem}`,
        academicYear: '2026-2027',
        startDate: new Date('2026-07-15'),
        endDate: new Date('2026-12-15'),
        isActive: true,
      },
    });
    semesterMap.set(sem, created.id);
  }

  // 3. Create Classes for every SDMCET Department, Semester & Section
  //    (ME and ECE get Sections A & B; all other branches get Section A)
  let classCount = 0;
  let aimlSem7ClassId = '';
  for (const dept of SDMCET_DEPARTMENTS) {
    for (const sem of dept.semesters) {
      const semesterId = semesterMap.get(sem)!;
      for (const section of dept.sections) {
        const cls = await prisma.class.create({
          data: {
            name: `Sem ${sem} ${dept.shortName}`,
            department: dept.name,
            semesterId,
            section,
          },
        });
        classCount++;
        if (dept.code === 'AIML' && sem === 7 && section === 'A') {
          aimlSem7ClassId = cls.id;
        }
      }
    }
  }

  // 4. Create Starter Subjects across SDMCET Departments
  const starterSubjects = [
    { code: '22UAIE721', name: 'Applied AI', deptCode: 'AIML', sem: 7 },
    { code: '22UCSE701', name: 'Cloud Computing & DevOps', deptCode: 'CSE', sem: 7 },
    { code: '22UISE701', name: 'Information Security', deptCode: 'ISE', sem: 7 },
    { code: '22UECE701', name: 'VLSI Design', deptCode: 'ECE', sem: 7 },
    { code: '22UEEE701', name: 'Power System Protection', deptCode: 'EEE', sem: 7 },
    { code: '22UMEE701', name: 'Finite Element Analysis', deptCode: 'ME', sem: 7 },
    { code: '22UCVE701', name: 'Structural Dynamics', deptCode: 'CV', sem: 7 },
    { code: '22UCHE701', name: 'Process Dynamics & Control', deptCode: 'CH', sem: 7 },
    { code: '22MBA301', name: 'Strategic Management', deptCode: 'MBA', sem: 3 },
  ];

  let appliedAiId = '';
  for (const sub of starterSubjects) {
    const dept = SDMCET_DEPARTMENTS.find((d) => d.code === sub.deptCode)!;
    const created = await prisma.subject.create({
      data: {
        code: sub.code,
        name: sub.name,
        department: dept.name,
        semesterId: semesterMap.get(sub.sem)!,
        semesterNumber: sub.sem,
      },
    });
    if (sub.code === '22UAIE721') {
      appliedAiId = created.id;
    }
  }

  // 5. Create Teacher / Admin: S R Biradar (hodaiml / aiml)
  const adminPasswordHash = await bcrypt.hash('aiml', 10);
  const adminUser = await prisma.user.create({
    data: {
      name: 'S R Biradar',
      email: 'hodaiml@college.edu',
      collegeId: 'hodaiml',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      department: 'Artificial Intelligence & Machine Learning',
      semester: 7,
      section: 'A',
    },
  });

  await prisma.teacher.create({
    data: {
      userId: adminUser.id,
      department: 'Artificial Intelligence & Machine Learning',
      designation: 'Head of Department (AI & ML)',
    },
  });

  // 6. Create Real Student: Chandrashekhar M Loni (2SD23AI013 / password123)
  const studentPasswordHash = await bcrypt.hash('password123', 10);
  const studentUser = await prisma.user.create({
    data: {
      name: 'Chandrashekhar M Loni',
      email: '2sd23ai013@college.edu',
      collegeId: '2SD23AI013',
      passwordHash: studentPasswordHash,
      role: 'STUDENT',
      department: 'Artificial Intelligence & Machine Learning',
      semester: 7,
      section: 'A',
    },
  });

  const student = await prisma.student.create({
    data: {
      userId: studentUser.id,
      rollNumber: '2SD23AI013',
      department: 'Artificial Intelligence & Machine Learning',
      semester: 7,
      section: 'A',
    },
  });

  await prisma.classEnrollment.create({
    data: {
      studentId: student.id,
      classId: aimlSem7ClassId,
    },
  });

  await prisma.studentSubjectEnrollment.create({
    data: {
      studentId: student.id,
      subjectId: appliedAiId,
    },
  });

  console.log(`✅ SDMCET Seeding complete! Created ${SDMCET_DEPARTMENTS.length} departments, ${classCount} classes, and ${starterSubjects.length} starter subjects.`);
  console.log('   - S R Biradar (Admin / HOD): hodaiml / aiml');
  console.log('   - Chandrashekhar M Loni (Student): 2SD23AI013 / password123');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
