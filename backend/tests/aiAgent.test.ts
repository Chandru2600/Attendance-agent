import { prisma } from '../src/utils/prisma';
import { AIAgentService } from '../src/services/aiAgent.service';

async function runTests() {
  const studentUser = await prisma.user.findFirst({ where: { role: 'STUDENT' } });
  const teacherUser = await prisma.user.findFirst({ where: { role: 'TEACHER' } });

  console.log('=== TEST 1: Goal Planning 85% ===');
  let res = await AIAgentService.processNaturalLanguageQuery(
    'to make my attendance more than 85% how many class i need to attend in how many class',
    studentUser as any
  );
  console.log(res.answer);

  console.log('\n=== TEST 2: Goal Planning 90% ===');
  res = await AIAgentService.processNaturalLanguageQuery(
    'how many classes do I need to attend to reach 90%',
    studentUser as any
  );
  console.log(res.answer);

  console.log('\n=== TEST 3: Bunk / Leave Query ===');
  res = await AIAgentService.processNaturalLanguageQuery(
    'can I bunk tomorrow?',
    studentUser as any
  );
  console.log(res.answer);

  console.log('\n=== TEST 4: What-If Miss Query ===');
  res = await AIAgentService.processNaturalLanguageQuery(
    'what if I miss the next 2 classes?',
    studentUser as any
  );
  console.log(res.answer);

  console.log('\n=== TEST 5: What-If Attend Query ===');
  res = await AIAgentService.processNaturalLanguageQuery(
    'what if I attend the next 3 classes?',
    studentUser as any
  );
  console.log(res.answer);

  console.log('\n=== TEST 6: When was I absent? ===');
  res = await AIAgentService.processNaturalLanguageQuery(
    'when was I absent?',
    studentUser as any
  );
  console.log(res.answer);

  console.log('\n=== TEST 7: Exam Eligibility ===');
  res = await AIAgentService.processNaturalLanguageQuery(
    'am I eligible for exams?',
    studentUser as any
  );
  console.log(res.answer);

  console.log('\n=== TEST 8: Privacy Check (Asking about student 14) ===');
  res = await AIAgentService.processNaturalLanguageQuery(
    'what is student 14 attendance?',
    studentUser as any
  );
  console.log(res.answer);

  console.log('\n=== TEST 9: Student asking class-wide defaulters (Privacy) ===');
  res = await AIAgentService.processNaturalLanguageQuery(
    'show all students with low attendance',
    studentUser as any
  );
  console.log(res.answer);

  console.log('\n=== TEST 10: Teacher Query (Class-wide Defaulters) ===');
  res = await AIAgentService.processNaturalLanguageQuery(
    'show students below 75%',
    teacherUser as any
  );
  console.log(res.answer);

  await prisma.$disconnect();
}

runTests().catch(console.error);
