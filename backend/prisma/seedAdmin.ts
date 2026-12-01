import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🔄 Setting up Admin S R Biradar and Semester 7 Subject Applied AI (22UAIE721)...');

  // 1. Create / update 7th Semester record
  let sem7 = await prisma.semester.findFirst({
    where: { name: { contains: 'Semester 7' } },
  });

  if (!sem7) {
    sem7 = await prisma.semester.create({
      data: {
        name: 'Fall 2026 - Semester 7 (AIML)',
        academicYear: '2026-2027',
        startDate: new Date('2026-07-15'),
        endDate: new Date('2026-12-15'),
        isActive: true,
      },
    });
  }

  // Create 7th Sem Class
  let sem7Class = await prisma.class.findFirst({
    where: { name: '7th Sem AIML' },
  });

  if (!sem7Class) {
    sem7Class = await prisma.class.create({
      data: {
        name: '7th Sem AIML',
        department: 'Artificial Intelligence & Machine Learning',
        semesterId: sem7.id,
        section: 'A',
      },
    });
  }

  // 2. Create or Update Admin User: hodaiml / aiml (Name: S R Biradar)
  const adminPasswordHash = await bcrypt.hash('aiml', 10);
  const adminUser = await prisma.user.upsert({
    where: { collegeId: 'hodaiml' },
    update: {
      name: 'S R Biradar',
      email: 'hodaiml@college.edu',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      department: 'Artificial Intelligence & Machine Learning',
      semester: 7,
    },
    create: {
      name: 'S R Biradar',
      email: 'hodaiml@college.edu',
      collegeId: 'hodaiml',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      department: 'Artificial Intelligence & Machine Learning',
      semester: 7,
    },
  });

  const adminTeacher = await prisma.teacher.upsert({
    where: { userId: adminUser.id },
    update: {
      department: 'AI & ML',
      designation: 'Head of Department (AI & ML)',
    },
    create: {
      userId: adminUser.id,
      department: 'AI & ML',
      designation: 'Head of Department (AI & ML)',
    },
  });

  // 3. Update existing subjects (DBMS, OS, CN) to semesterNumber: 5
  await prisma.subject.updateMany({
    where: { code: { in: ['CS501', 'CS502', 'CS503'] } },
    data: { semesterNumber: 5 },
  });

  // 4. Create or Update Subject: Applied AI (22UAIE721) - Semester 7
  let subject = await prisma.subject.findFirst({
    where: { code: '22UAIE721' },
  });

  if (!subject) {
    subject = await prisma.subject.create({
      data: {
        code: '22UAIE721',
        name: 'Applied AI',
        department: 'AI & ML',
        semesterId: sem7.id,
        semesterNumber: 7,
      },
    });
  } else {
    subject = await prisma.subject.update({
      where: { id: subject.id },
      data: {
        name: 'Applied AI',
        department: 'AI & ML',
        semesterNumber: 7,
        semesterId: sem7.id,
      },
    });
  }

  console.log('=======================================================');
  console.log('✅ SETUP COMPLETE:');
  console.log(`   Admin User:   ${adminUser.name} (${adminUser.collegeId})`);
  console.log(`   Password:     aiml`);
  console.log(`   Role:         ${adminUser.role}`);
  console.log(`   Subject:      ${subject.name} (${subject.code})`);
  console.log(`   Semester:     ${subject.semesterNumber}`);
  console.log(`   Instructor:   ${adminUser.name}`);
  console.log('=======================================================');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
