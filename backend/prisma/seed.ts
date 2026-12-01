import { PrismaClient } from '@prisma/client';
import { SDMCET_DEPARTMENTS } from '../src/config/departments';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Resetting database and seeding SDMCET semesters & classes (no default users or extra courses)...');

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

  await prisma.semester.createMany({
    data: Array.from({ length: 8 }, (_, i) => ({
      name: `Fall 2026 - Semester ${i + 1}`,
      academicYear: '2026-2027',
      startDate: new Date('2026-07-15'),
      endDate: new Date('2026-12-15'),
      isActive: true,
    })),
  });

  const semesters = await prisma.semester.findMany();
  const semMap = new Map<number, string>();
  for (const s of semesters) {
    const m = s.name.match(/Semester (\d+)/);
    if (m) semMap.set(Number(m[1]), s.id);
  }

  const classRows: any[] = [];
  for (const dept of SDMCET_DEPARTMENTS) {
    for (const sem of dept.semesters) {
      const semesterId = semMap.get(sem)!;
      for (const section of dept.sections) {
        classRows.push({
          name: `Sem ${sem} ${dept.shortName}`,
          department: dept.name,
          semesterId,
          section,
        });
      }
    }
  }
  await prisma.class.createMany({ data: classRows });

  console.log(`✅ Seeded ${semesters.length} semesters and ${classRows.length} SDMCET classes across ${SDMCET_DEPARTMENTS.length} departments.`);
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
