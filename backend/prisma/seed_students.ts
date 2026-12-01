import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const studentsList = [
  { usn: '2SD23AI001', name: 'ABHISHEK BENNI' },
  { usn: '2SD23AI002', name: 'AISHWARYA BABASAHEB MANE' },
  { usn: '2SD23AI003', name: 'AJAYKUMAR SHIVANAND MALLANNAVAR' },
  { usn: '2SD23AI004', name: 'ALOK JOSHI' },
  { usn: '2SD23AI005', name: 'AMULYA ASHOK NAIK' },
  { usn: '2SD23AI006', name: 'ANISHA RAJESH JARTARGHAR' },
  { usn: '2SD23AI007', name: 'ANKITA JALAGAR' },
  { usn: '2SD23AI008', name: 'ANUSHA S UKKUND' },
  { usn: '2SD23AI009', name: 'ANUSHKA SACHIN MAHINDRAKAR' },
  { usn: '2SD23AI010', name: 'ARYAN SANTOSH KOCHREKAR' },
  { usn: '2SD23AI011', name: 'ASHMITA BIRADAR' },
  { usn: '2SD23AI012', name: 'BHAKTI U GADKAR' },
  { usn: '2SD23AI013', name: 'CHANDRASHEKHAR M LONI' },
  { usn: '2SD23AI014', name: 'EASHAN DAS' },
  { usn: '2SD23AI015', name: 'GAUTAMI S KULKARNI' },
  { usn: '2SD23AI016', name: 'GEETA GOVINDAPPA HULASAD' },
  { usn: '2SD23AI017', name: 'GOVIND P KULKARNI' },
  { usn: '2SD23AI018', name: 'HARSHAN SAIRAMAN' },
  { usn: '2SD23AI019', name: 'KIRAN RAYAPPA ARAVADI' },
  { usn: '2SD23AI020', name: 'MADHAVI MANOJ HANCHATE' },
  { usn: '2SD23AI021', name: 'MALLIKARJUN' },
  { usn: '2SD23AI022', name: 'MANOJ M BHANDARI' },
  { usn: '2SD23AI023', name: 'MILIND S HANGAL' },
  { usn: '2SD23AI024', name: 'MOHAMMED ZABIULLA' },
  { usn: '2SD23AI026', name: 'NEHA SRIDHAR JOSHI' },
  { usn: '2SD23AI027', name: 'NETRAVATI PARAMESHWAR HIREMATH' },
  { usn: '2SD23AI028', name: 'NISARG SHETTAR' },
  { usn: '2SD23AI029', name: 'PAVAN JAKATI' },
  { usn: '2SD23AI030', name: 'PAVITRA AGNIHOTRI' },
  { usn: '2SD23AI031', name: 'PAVITRA RAMACHANDRA ADARAGI' },
  { usn: '2SD23AI032', name: 'PREM B SULE' },
  { usn: '2SD23AI033', name: 'RACHANA N DIVIGIHALLI' },
  { usn: '2SD23AI034', name: 'RAHUL SHIVAKUMAR MALIPATIL' },
  { usn: '2SD23AI035', name: 'RAJATH J POOJARI' },
  { usn: '2SD23AI036', name: 'RAMYA KULKARNI' },
  { usn: '2SD23AI037', name: 'RISHIKESH BHARAT NAVALUR' },
  { usn: '2SD23AI038', name: 'RIYA RAJENDRA MAGADUM' },
  { usn: '2SD23AI039', name: 'ROHIT KUMAR' },
  { usn: '2SD23AI040', name: 'S M KRUTHIKA' },
  { usn: '2SD23AI041', name: 'S SUBASH' },
  { usn: '2SD23AI042', name: 'SAHANA' },
  { usn: '2SD23AI043', name: 'SAHANA M SULTANPUR' },
  { usn: '2SD23AI044', name: 'SAHANA NYAMATI' },
  { usn: '2SD23AI045', name: 'SANJANA SHIDRAMGOUDA SHIDRAMANI' },
  { usn: '2SD23AI046', name: 'SANVI M SHETTY' },
  { usn: '2SD23AI047', name: 'SHARAN KUMAR' },
  { usn: '2SD23AI048', name: 'SHARAN R SHETTY' },
  { usn: '2SD23AI049', name: 'SHISHIR CHIKKANNAVAR' },
  { usn: '2SD23AI050', name: 'SHIVANI SAMEER PATIL' },
  { usn: '2SD23AI051', name: 'SHREYAS AMBIGER' },
  { usn: '2SD23AI052', name: 'SHRIKANTH R KUSNUR' },
  { usn: '2SD23AI053', name: 'SHRINIDHI M BENDIGERI' },
  { usn: '2SD23AI054', name: 'SRIRAM PUJAR' },
  { usn: '2SD23AI055', name: 'SUCHEKSHA SHARANABASAPPA DEVOOR' },
  { usn: '2SD23AI056', name: 'SUNIDHI G PATIL' },
  { usn: '2SD23AI057', name: 'THANUSH D' },
  { usn: '2SD23AI058', name: 'UPPARU SURYATEJA' },
  { usn: '2SD23AI059', name: 'VAISHNAVI K NADUVINAMANI' },
  { usn: '2SD23AI060', name: 'VANDANA VAGEESHAPANDITHARADHYA GURUWODEYAR' },
  { usn: '2SD23AI061', name: 'VANISHREE KALLIMATH' },
  { usn: '2SD23AI062', name: 'VIDYA BIRADAR' },
  { usn: '2SD23AI063', name: 'VINAYAK SHIVARAM BHAT' },
  { usn: '2SD23AI064', name: 'DHANYA DINESH ATHANI' },
  { usn: '2SD24AI400', name: 'BHOOMIKA HANUMANTH' },
  { usn: '2SD24AI402', name: 'SHREE KALBURGI' },
  { usn: '2SD24AI403', name: 'SWAPNIL SANTOSH GANJI' },
  { usn: '2SD24AI404', name: 'VEERU MAHESH BASHETTI' },
  { usn: '2SD24AI405', name: 'YASHODHA RAJU DEGAVI' },
];

async function main() {
  console.log(`🚀 Starting student accounts creation & enrollment for ${studentsList.length} students...`);

  // 1. Find or create Semester 7
  let semester = await prisma.semester.findFirst({
    where: { isActive: true },
  });

  if (!semester) {
    semester = await prisma.semester.create({
      data: {
        name: 'Fall 2026 - Semester 7',
        academicYear: '2026-2027',
        startDate: new Date('2026-07-15'),
        endDate: new Date('2026-12-15'),
        isActive: true,
      },
    });
  }

  // 2. Find or create Class: 7th Sem AIML
  let aimlClass = await prisma.class.findFirst({
    where: { name: '7th Sem AIML' },
  });

  if (!aimlClass) {
    aimlClass = await prisma.class.create({
      data: {
        name: '7th Sem AIML',
        department: 'Artificial Intelligence & Machine Learning',
        semesterId: semester.id,
        section: 'A',
      },
    });
  }

  // 3. Find or create Subject: Applied AI (22UAIE721)
  let appliedAi = await prisma.subject.findFirst({
    where: {
      OR: [
        { name: { contains: 'Applied AI' } },
        { code: '22UAIE721' },
      ],
    },
  });

  if (!appliedAi) {
    appliedAi = await prisma.subject.create({
      data: {
        code: '22UAIE721',
        name: 'Applied AI',
        department: 'Artificial Intelligence & Machine Learning',
        semesterId: semester.id,
        semesterNumber: 7,
      },
    });
  }

  console.log(`📍 Enrolling into Class: ${aimlClass.name} | Subject: ${appliedAi.name} (${appliedAi.code})`);

  let count = 0;
  for (const item of studentsList) {
    const usn = item.usn.trim().toUpperCase();
    const name = item.name.trim();
    const email = `${usn.toLowerCase()}@college.edu`;
    const passwordHash = await bcrypt.hash(usn, 10); // Password same as USN!

    // Upsert User
    const user = await prisma.user.upsert({
      where: { collegeId: usn },
      update: {
        name,
        email,
        passwordHash,
        role: 'STUDENT',
        department: 'Artificial Intelligence & Machine Learning',
        semester: 7,
        section: 'A',
      },
      create: {
        name,
        email,
        collegeId: usn,
        passwordHash,
        role: 'STUDENT',
        department: 'Artificial Intelligence & Machine Learning',
        semester: 7,
        section: 'A',
      },
    });

    // Upsert Student Profile
    const student = await prisma.student.upsert({
      where: { rollNumber: usn },
      update: {
        userId: user.id,
        department: 'Artificial Intelligence & Machine Learning',
        semester: 7,
        section: 'A',
      },
      create: {
        userId: user.id,
        rollNumber: usn,
        department: 'Artificial Intelligence & Machine Learning',
        semester: 7,
        section: 'A',
      },
    });

    // Enroll into 7th Sem AIML Class
    await prisma.classEnrollment.upsert({
      where: {
        studentId_classId: {
          studentId: student.id,
          classId: aimlClass.id,
        },
      },
      update: {},
      create: {
        studentId: student.id,
        classId: aimlClass.id,
      },
    });

    // Enroll into Applied AI Subject
    await prisma.studentSubjectEnrollment.upsert({
      where: {
        studentId_subjectId: {
          studentId: student.id,
          subjectId: appliedAi.id,
        },
      },
      update: {},
      create: {
        studentId: student.id,
        subjectId: appliedAi.id,
      },
    });

    count++;
    console.log(`[${count}/${studentsList.length}] ✓ Enrolled: ${usn} - ${name} (Password: ${usn})`);
  }

  console.log(`\n🎉 SUCCESS! All ${count} student accounts created & enrolled in ${appliedAi.name}!`);
}

main()
  .catch((e) => {
    console.error('❌ Error creating student accounts:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
