import type {
  AttendanceMethod,
  AttendanceSession,
  StudentMarkStatus,
  StudentRecord,
  TimetableSlot,
} from '../types';

const FIRST_NAMES = [
  'Aarav', 'Ananya', 'Rohan', 'Ishita', 'Kabir', 'Diya', 'Siddharth', 'Tanvi', 'Pranav', 'Neha',
  'Omkar', 'Sakshi', 'Vedant', 'Pratiksha', 'Tejas', 'Aditi', 'Shubham', 'Pooja', 'Nikhil', 'Rutuja',
  'Yash', 'Mrunal', 'Aditya', 'Snehal', 'Sanket', 'Mayuri', 'Kunal', 'Aishwarya', 'Harsh', 'Gauri',
  'Ritesh', 'Shruti', 'Akash', 'Vaishnavi', 'Mayur', 'Priyanka', 'Tushar', 'Manasi', 'Gaurav', 'Komal',
  'Suraj', 'Nandini', 'Sahil', 'Rashi', 'Vivek', 'Bhakti', 'Parth', 'Sanika', 'Abhishek', 'Apurva',
  'Darshan', 'Kalyani', 'Chetan', 'Disha', 'Rushikesh', 'Pallavi', 'Swapnil', 'Tejal', 'Amey', 'Megha',
  'Nilesh', 'Sayali', 'Sumit', 'Rucha', 'Hrishikesh', 'Nikita', 'Kiran', 'Swati', 'Prajwal', 'Shreya',
];

const LAST_NAMES = [
  'Deshmukh', 'Sharma', 'Kulkarni', 'Patel', 'Mehta', 'Nair', 'Joshi', 'Gokhale', 'Sawant', 'Bhosale',
  'More', 'Pawar', 'Shinde', 'Jadhav', 'Desai', 'Patil', 'Mane', 'Chavan', 'Gaikwad', 'Kadam',
  'Rane', 'Bapat', 'Apte', 'Phadke', 'Kamble', 'Sutar', 'Salunkhe', 'Dhole', 'Ghatge', 'Thakur',
  'Bhandari', 'Inamdar', 'Pathak', 'Kharat', 'Nikam', 'Dange', 'Waghmare', 'Mhatre', 'Tambe', 'Lokhande',
];

// Explicit names for CSE2401–CSE2406 so demo login (Aarav Deshmukh) stays consistent
const SY_OVERRIDES: Record<number, { name: string; email: string; enrollmentNo?: string }> = {
  1: { name: 'Aarav Deshmukh', email: 'aarav.d@amg.edu.in', enrollmentNo: 'EN202400104' },
  2: { name: 'Ananya Sharma', email: 'ananya.sharma@amg.edu.in', enrollmentNo: 'EN202400105' },
  3: { name: 'Rohan Kulkarni', email: 'rohan.kulkarni@amg.edu.in', enrollmentNo: 'EN202400106' },
  4: { name: 'Ishita Patel', email: 'ishita.patel@amg.edu.in', enrollmentNo: 'EN202400107' },
  5: { name: 'Kabir Mehta', email: 'kabir.mehta@amg.edu.in', enrollmentNo: 'EN202400108' },
  6: { name: 'Diya Nair', email: 'diya.nair@amg.edu.in', enrollmentNo: 'EN202400109' },
};

function batchForRollIndex(idx: number): string {
  // 70 students split evenly across B1 (24), B2 (23), B3 (23)
  if (idx < 24) return 'B1';
  if (idx < 47) return 'B2';
  return 'B3';
}

function buildStudentName(index: number, offset: number): string {
  const first = FIRST_NAMES[(index + offset) % FIRST_NAMES.length];
  const last = LAST_NAMES[(index * 3 + offset) % LAST_NAMES.length];
  return `${first} ${last}`;
}

function buildSessionsForSubject(params: {
  idPrefix: string;
  subjectCode: string;
  subjectName: string;
  classLabel: string;
  facultyName: string;
  room: string;
  rollNos: string[];
  dates: { date: string; timeSlot: string; endTime: string; method: AttendanceMethod }[];
  // Set of roll indices (0-based) that are deterministic defaulters (<75%)
  defaulterIndices: Set<number>;
  // Seed offset so odd & even semesters have distinct mark patterns
  seedOffset: number;
}): AttendanceSession[] {
  const { idPrefix, subjectCode, subjectName, classLabel, facultyName, room, rollNos, dates, defaulterIndices, seedOffset } = params;

  return dates.map((d, sesIdx) => {
    const marks: Record<string, StudentMarkStatus> = {};
    let presentCount = 0;

    rollNos.forEach((roll, stuIdx) => {
      const hash = (stuIdx * 7 + sesIdx * 13 + seedOffset) % 100;
      let status: StudentMarkStatus;

      if (defaulterIndices.has(stuIdx)) {
        // Defaulters attend ~50–67% (e.g., 6–8 of 12 lectures)
        status = hash < 54 ? 'Present' : hash < 62 ? 'Late' : 'Absent';
      } else if (stuIdx === 0 && idPrefix === 'ses-cs301') {
        // Aarav Deshmukh (demo student) attends 10 of 12 (~83.3%)
        status = sesIdx === 3 || sesIdx === 8 ? 'Absent' : 'Present';
      } else if (stuIdx === 2 && idPrefix === 'ses-cs301') {
        // Rohan Kulkarni (CSE2403) attends 7 of 12 (~58.3% - Defaulter)
        status = sesIdx % 5 === 1 || sesIdx === 3 || sesIdx === 7 || sesIdx === 10 ? 'Absent' : 'Present';
      } else {
        // Regular students attend ~85–100%
        if (hash < 84) status = 'Present';
        else if (hash < 91) status = 'Late';
        else status = 'Absent';
      }

      marks[roll] = status;
      if (status === 'Present' || status === 'Late') {
        presentCount += 1;
      }
    });

    return {
      id: `${idPrefix}-${String(sesIdx + 1).padStart(2, '0')}`,
      subjectCode,
      subjectName,
      lectureLabel: `Lecture #${String(sesIdx + 1).padStart(2, '0')}`,
      type: 'Lecture',
      facultyName,
      classLabel,
      department: 'CSE',
      room,
      date: d.date,
      timeSlot: d.timeSlot,
      endTime: d.endTime,
      method: d.method,
      presentCount,
      totalCount: rollNos.length,
      status: 'Completed',
      geoFenceEnabled: d.method.includes('Geo'),
      geoRadiusMeters: 50,
      marks,
      description: `${subjectName} unit session ${sesIdx + 1} (70-student test cohort)`,
    };
  });
}

// Even Semester (Sem IV) — SY CSE • Div A (70 students: CSE2401–CSE2470)
const EVEN_DATES: { date: string; timeSlot: string; endTime: string; method: AttendanceMethod }[] = [
  { date: '02 Dec 2026', timeSlot: '09:15 AM', endTime: '10:15 AM', method: 'QR + Geo-Fence' },
  { date: '04 Dec 2026', timeSlot: '09:15 AM', endTime: '10:15 AM', method: 'QR + Geo-Fence' },
  { date: '07 Dec 2026', timeSlot: '09:15 AM', endTime: '10:15 AM', method: 'Manual' },
  { date: '09 Dec 2026', timeSlot: '09:15 AM', endTime: '10:15 AM', method: 'QR + Geo-Fence' },
  { date: '11 Dec 2026', timeSlot: '09:15 AM', endTime: '10:15 AM', method: 'QR Code' },
  { date: '14 Dec 2026', timeSlot: '09:15 AM', endTime: '10:15 AM', method: 'QR + Geo-Fence' },
  { date: '16 Dec 2026', timeSlot: '09:15 AM', endTime: '10:15 AM', method: 'Excel Import' },
  { date: '18 Dec 2026', timeSlot: '09:15 AM', endTime: '10:15 AM', method: 'QR + Geo-Fence' },
  { date: '21 Dec 2026', timeSlot: '09:15 AM', endTime: '10:15 AM', method: 'Manual' },
  { date: '23 Dec 2026', timeSlot: '09:15 AM', endTime: '10:15 AM', method: 'QR + Geo-Fence' },
  { date: '26 Dec 2026', timeSlot: '09:15 AM', endTime: '10:15 AM', method: 'QR Code' },
  { date: '28 Dec 2026', timeSlot: '09:15 AM', endTime: '10:15 AM', method: 'QR + Geo-Fence' },
];

// Odd Semester (Sem V) — TY CSE • Div A (70 students: CSE2301–CSE2370)
const ODD_DATES: { date: string; timeSlot: string; endTime: string; method: AttendanceMethod }[] = [
  { date: '01 Dec 2026', timeSlot: '10:15 AM', endTime: '11:15 AM', method: 'QR + Geo-Fence' },
  { date: '03 Dec 2026', timeSlot: '10:15 AM', endTime: '11:15 AM', method: 'QR + Geo-Fence' },
  { date: '05 Dec 2026', timeSlot: '10:15 AM', endTime: '11:15 AM', method: 'Manual' },
  { date: '08 Dec 2026', timeSlot: '10:15 AM', endTime: '11:15 AM', method: 'QR + Geo-Fence' },
  { date: '10 Dec 2026', timeSlot: '10:15 AM', endTime: '11:15 AM', method: 'QR Code' },
  { date: '12 Dec 2026', timeSlot: '10:15 AM', endTime: '11:15 AM', method: 'QR + Geo-Fence' },
  { date: '15 Dec 2026', timeSlot: '10:15 AM', endTime: '11:15 AM', method: 'Excel Import' },
  { date: '17 Dec 2026', timeSlot: '10:15 AM', endTime: '11:15 AM', method: 'QR + Geo-Fence' },
  { date: '19 Dec 2026', timeSlot: '10:15 AM', endTime: '11:15 AM', method: 'Manual' },
  { date: '22 Dec 2026', timeSlot: '10:15 AM', endTime: '11:15 AM', method: 'QR + Geo-Fence' },
  { date: '24 Dec 2026', timeSlot: '10:15 AM', endTime: '11:15 AM', method: 'QR + Geo-Fence' },
  { date: '28 Dec 2026', timeSlot: '10:15 AM', endTime: '11:15 AM', method: 'QR + Geo-Fence' },
];

const EVEN_ROLLS = Array.from({ length: 70 }, (_, i) => `CSE24${String(i + 1).padStart(2, '0')}`);
const ODD_ROLLS = Array.from({ length: 70 }, (_, i) => `CSE23${String(i + 1).padStart(2, '0')}`);

const EVEN_DEFAULTERS = new Set([2, 11, 18, 25, 34, 42, 51, 59, 66]); // includes CSE2403 Rohan Kulkarni
const ODD_DEFAULTERS = new Set([4, 9, 17, 23, 31, 44, 53, 62]);

export const TESTING_EVEN_SESSIONS: AttendanceSession[] = buildSessionsForSubject({
  idPrefix: 'ses-cs301',
  subjectCode: 'CS301',
  subjectName: 'Data Structures',
  classLabel: 'SY CSE • Div A',
  facultyName: 'Ms. Shwetali Tanaji Lohar',
  room: 'LH-204',
  rollNos: EVEN_ROLLS,
  dates: EVEN_DATES,
  defaulterIndices: EVEN_DEFAULTERS,
  seedOffset: 5,
});

export const TESTING_ODD_SESSIONS: AttendanceSession[] = buildSessionsForSubject({
  idPrefix: 'ses-cs501',
  subjectCode: 'CS501',
  subjectName: 'Design & Analysis of Algorithms',
  classLabel: 'TY CSE • Div A',
  facultyName: 'Mr. Suraj Shivaji Redekar',
  room: 'LH-301',
  rollNos: ODD_ROLLS,
  dates: ODD_DATES,
  defaulterIndices: ODD_DEFAULTERS,
  seedOffset: 19,
});

function computeStudentTotals(rollNo: string, sessions: AttendanceSession[]): { attended: number; total: number } {
  let attended = 0;
  let total = 0;
  for (const s of sessions) {
    const mark = s.marks[rollNo];
    if (mark) {
      total += 1;
      if (mark === 'Present' || mark === 'Late') attended += 1;
    }
  }
  return { attended, total };
}

export const TESTING_EVEN_STUDENTS: StudentRecord[] = EVEN_ROLLS.map((rollNo, idx) => {
  const num = idx + 1;
  const override = SY_OVERRIDES[num];
  const fullName = override?.name ?? buildStudentName(idx, 7);
  const email =
    override?.email ??
    `${fullName.toLowerCase().replace(/[^a-z]+/g, '.')}.${num}@amg.edu.in`;
  const { attended, total } = computeStudentTotals(rollNo, TESTING_EVEN_SESSIONS);
  const pct = total > 0 ? (attended / total) * 100 : 100;

  return {
    id: `stu-sy-${num}`,
    rollNo,
    enrollmentNo: override?.enrollmentNo ?? `EN20240${String(100 + num).padStart(4, '0')}`,
    name: fullName,
    email,
    phone: `98220${String(10000 + num)}`,
    department: 'CSE',
    yearLevel: 'SY',
    classLabel: 'SY CSE',
    division: 'Div A',
    labBatch: batchForRollIndex(idx),
    semester: 'Sem IV',
    attended,
    total,
    status: pct < 75 ? 'Defaulter' : 'Active',
  };
});

export const TESTING_ODD_STUDENTS: StudentRecord[] = ODD_ROLLS.map((rollNo, idx) => {
  const num = idx + 1;
  const fullName = buildStudentName(idx, 23);
  const email = `${fullName.toLowerCase().replace(/[^a-z]+/g, '.')}.${num}@amg.edu.in`;
  const { attended, total } = computeStudentTotals(rollNo, TESTING_ODD_SESSIONS);
  const pct = total > 0 ? (attended / total) * 100 : 100;

  return {
    id: `stu-ty-${num}`,
    rollNo,
    enrollmentNo: `EN20230${String(200 + num).padStart(4, '0')}`,
    name: fullName,
    email,
    phone: `98221${String(20000 + num)}`,
    department: 'CSE',
    yearLevel: 'TY',
    classLabel: 'TY CSE',
    division: 'Div A',
    labBatch: batchForRollIndex(idx),
    semester: 'Sem V',
    attended,
    total,
    status: pct < 75 ? 'Defaulter' : 'Active',
  };
});

// Complete One-Week (Mon–Sat) Timetable — Even Semester (SY CSE • Div A, Sem IV)
// Timing: 09:15-10:15 | 10:15-11:15 | Short Break 11:15-11:30 | 11:30-12:30 | 12:30-01:30 | Lunch 01:30-02:15 | 02:15-03:15 | 03:15-04:15
export const COMPLETE_WEEK_EVEN_TIMETABLE: TimetableSlot[] = [
  // MONDAY
  { id: 'tt-even-mon-1', day: 'Mon', time: '09:15 AM', endTime: '10:15 AM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS301', subjectName: 'Data Structures', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Shwetali Tanaji Lohar' },
  { id: 'tt-even-mon-2', day: 'Mon', time: '10:15 AM', endTime: '11:15 AM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS304', subjectName: 'Operating Systems', type: 'Lecture', room: 'LH-204', facultyName: 'Mrs. Samruddhi Shrijeet Patil' },
  { id: 'tt-even-mon-3', day: 'Mon', time: '11:30 AM', endTime: '12:30 PM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'MA301', subjectName: 'Discrete Mathematics', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Aarati Prakash Patil' },
  { id: 'tt-even-mon-4', day: 'Mon', time: '12:30 PM', endTime: '01:30 PM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS301', subjectName: 'Data Structures', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Shwetali Tanaji Lohar' },
  { id: 'tt-even-mon-5', day: 'Mon', time: '02:15 PM', endTime: '04:15 PM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS301L', subjectName: 'Data Structures Lab', type: 'Lab', labBatch: 'B1', room: 'Lab-02', facultyName: 'Ms. Shwetali Tanaji Lohar' },

  // TUESDAY
  { id: 'tt-even-tue-1', day: 'Tue', time: '09:15 AM', endTime: '10:15 AM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'MA301', subjectName: 'Discrete Mathematics', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Aarati Prakash Patil' },
  { id: 'tt-even-tue-2', day: 'Tue', time: '10:15 AM', endTime: '11:15 AM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS301', subjectName: 'Data Structures', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Shwetali Tanaji Lohar' },
  { id: 'tt-even-tue-3', day: 'Tue', time: '11:30 AM', endTime: '12:30 PM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS304', subjectName: 'Operating Systems', type: 'Lecture', room: 'LH-204', facultyName: 'Mrs. Samruddhi Shrijeet Patil' },
  { id: 'tt-even-tue-4', day: 'Tue', time: '12:30 PM', endTime: '01:30 PM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'MA301', subjectName: 'Discrete Mathematics', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Aarati Prakash Patil' },
  { id: 'tt-even-tue-5', day: 'Tue', time: '02:15 PM', endTime: '04:15 PM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS301L', subjectName: 'Data Structures Lab', type: 'Lab', labBatch: 'B2', room: 'Lab-02', facultyName: 'Ms. Shwetali Tanaji Lohar' },

  // WEDNESDAY
  { id: 'tt-even-wed-1', day: 'Wed', time: '09:15 AM', endTime: '10:15 AM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS301', subjectName: 'Data Structures', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Shwetali Tanaji Lohar' },
  { id: 'tt-even-wed-2', day: 'Wed', time: '10:15 AM', endTime: '11:15 AM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'MA301', subjectName: 'Discrete Mathematics', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Aarati Prakash Patil' },
  { id: 'tt-even-wed-3', day: 'Wed', time: '11:30 AM', endTime: '12:30 PM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS304', subjectName: 'Operating Systems', type: 'Lecture', room: 'LH-204', facultyName: 'Mrs. Samruddhi Shrijeet Patil' },
  { id: 'tt-even-wed-4', day: 'Wed', time: '12:30 PM', endTime: '01:30 PM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS301', subjectName: 'Data Structures', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Shwetali Tanaji Lohar' },
  { id: 'tt-even-wed-5', day: 'Wed', time: '02:15 PM', endTime: '04:15 PM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS301L', subjectName: 'Data Structures Lab', type: 'Lab', labBatch: 'B3', room: 'Lab-02', facultyName: 'Ms. Shwetali Tanaji Lohar' },

  // THURSDAY
  { id: 'tt-even-thu-1', day: 'Thu', time: '09:15 AM', endTime: '10:15 AM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS304', subjectName: 'Operating Systems', type: 'Lecture', room: 'LH-204', facultyName: 'Mrs. Samruddhi Shrijeet Patil' },
  { id: 'tt-even-thu-2', day: 'Thu', time: '10:15 AM', endTime: '11:15 AM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS301', subjectName: 'Data Structures', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Shwetali Tanaji Lohar' },
  { id: 'tt-even-thu-3', day: 'Thu', time: '11:30 AM', endTime: '12:30 PM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'MA301', subjectName: 'Discrete Mathematics', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Aarati Prakash Patil' },
  { id: 'tt-even-thu-4', day: 'Thu', time: '12:30 PM', endTime: '01:30 PM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS304', subjectName: 'Operating Systems', type: 'Lecture', room: 'LH-204', facultyName: 'Mrs. Samruddhi Shrijeet Patil' },
  { id: 'tt-even-thu-5', day: 'Thu', time: '02:15 PM', endTime: '03:15 PM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS301', subjectName: 'Data Structures', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Shwetali Tanaji Lohar' },
  { id: 'tt-even-thu-6', day: 'Thu', time: '03:15 PM', endTime: '04:15 PM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS307L', subjectName: 'Web Technologies Lab', type: 'Lab', labBatch: 'B1', room: 'Lab-04', facultyName: 'Miss Shradha Prakash Patil' },

  // FRIDAY
  { id: 'tt-even-fri-1', day: 'Fri', time: '09:15 AM', endTime: '10:15 AM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS301', subjectName: 'Data Structures', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Shwetali Tanaji Lohar' },
  { id: 'tt-even-fri-2', day: 'Fri', time: '10:15 AM', endTime: '11:15 AM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS304', subjectName: 'Operating Systems', type: 'Lecture', room: 'LH-204', facultyName: 'Mrs. Samruddhi Shrijeet Patil' },
  { id: 'tt-even-fri-3', day: 'Fri', time: '11:30 AM', endTime: '12:30 PM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'MA301', subjectName: 'Discrete Mathematics', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Aarati Prakash Patil' },
  { id: 'tt-even-fri-4', day: 'Fri', time: '12:30 PM', endTime: '01:30 PM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS301', subjectName: 'Data Structures', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Shwetali Tanaji Lohar' },
  { id: 'tt-even-fri-5', day: 'Fri', time: '02:15 PM', endTime: '04:15 PM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS301L', subjectName: 'Data Structures Lab', type: 'Lab', labBatch: 'B1', room: 'Lab-02', facultyName: 'Ms. Shwetali Tanaji Lohar' },

  // SATURDAY
  { id: 'tt-even-sat-1', day: 'Sat', time: '09:15 AM', endTime: '10:15 AM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS301', subjectName: 'Data Structures', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Shwetali Tanaji Lohar' },
  { id: 'tt-even-sat-2', day: 'Sat', time: '10:15 AM', endTime: '11:15 AM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'MA301', subjectName: 'Discrete Mathematics', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Aarati Prakash Patil' },
  { id: 'tt-even-sat-3', day: 'Sat', time: '11:30 AM', endTime: '12:30 PM', yearLevel: 'SY', semester: 'Sem IV', division: 'SY CSE • Div A', subjectCode: 'CS304', subjectName: 'Operating Systems', type: 'Lecture', room: 'LH-204', facultyName: 'Mrs. Samruddhi Shrijeet Patil' },
];

// Complete One-Week (Mon–Sat) Timetable — Odd Semester (TY CSE • Div A, Sem V)
// Timing: 09:15-10:15 | 10:15-11:15 | Short Break 11:15-11:30 | 11:30-12:30 | 12:30-01:30 | Lunch 01:30-02:15 | 02:15-03:15 | 03:15-04:15
export const COMPLETE_WEEK_ODD_TIMETABLE: TimetableSlot[] = [
  // MONDAY
  { id: 'tt-odd-mon-1', day: 'Mon', time: '09:15 AM', endTime: '10:15 AM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS402', subjectName: 'Cloud Computing', type: 'Lecture', room: 'LH-301', facultyName: 'Mr. Satish Prakashrao Pise' },
  { id: 'tt-odd-mon-2', day: 'Mon', time: '10:15 AM', endTime: '11:15 AM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS501', subjectName: 'Design & Analysis of Algorithms', type: 'Lecture', room: 'LH-301', facultyName: 'Mr. Suraj Shivaji Redekar' },
  { id: 'tt-odd-mon-3', day: 'Mon', time: '11:30 AM', endTime: '12:30 PM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS502', subjectName: 'Computer Networks', type: 'Lecture', room: 'LH-301', facultyName: 'Ms. Priyanka Rajendra Jadhav' },
  { id: 'tt-odd-mon-4', day: 'Mon', time: '12:30 PM', endTime: '01:30 PM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS503', subjectName: 'Data Mining & Warehousing', type: 'Lecture', room: 'LH-301', facultyName: 'Mrs. Shubhangi R. Patil' },
  { id: 'tt-odd-mon-5', day: 'Mon', time: '02:15 PM', endTime: '04:15 PM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS501L', subjectName: 'DAA Lab', type: 'Lab', labBatch: 'B1', room: 'Lab-03', facultyName: 'Mr. Suraj Shivaji Redekar' },

  // TUESDAY
  { id: 'tt-odd-tue-1', day: 'Tue', time: '09:15 AM', endTime: '10:15 AM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS402', subjectName: 'Cloud Computing', type: 'Lecture', room: 'LH-301', facultyName: 'Mr. Satish Prakashrao Pise' },
  { id: 'tt-odd-tue-2', day: 'Tue', time: '10:15 AM', endTime: '11:15 AM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS501', subjectName: 'Design & Analysis of Algorithms', type: 'Lecture', room: 'LH-301', facultyName: 'Mr. Suraj Shivaji Redekar' },
  { id: 'tt-odd-tue-3', day: 'Tue', time: '11:30 AM', endTime: '12:30 PM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS502', subjectName: 'Computer Networks', type: 'Lecture', room: 'LH-301', facultyName: 'Ms. Priyanka Rajendra Jadhav' },
  { id: 'tt-odd-tue-4', day: 'Tue', time: '12:30 PM', endTime: '01:30 PM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS504', subjectName: 'Software Engineering', type: 'Lecture', room: 'LH-301', facultyName: 'Mrs. Almas Amol Mahaldar' },
  { id: 'tt-odd-tue-5', day: 'Tue', time: '02:15 PM', endTime: '04:15 PM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS501L', subjectName: 'DAA Lab', type: 'Lab', labBatch: 'B2', room: 'Lab-03', facultyName: 'Mr. Suraj Shivaji Redekar' },

  // WEDNESDAY
  { id: 'tt-odd-wed-1', day: 'Wed', time: '09:15 AM', endTime: '10:15 AM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS502', subjectName: 'Computer Networks', type: 'Lecture', room: 'LH-301', facultyName: 'Ms. Priyanka Rajendra Jadhav' },
  { id: 'tt-odd-wed-2', day: 'Wed', time: '10:15 AM', endTime: '11:15 AM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS501', subjectName: 'Design & Analysis of Algorithms', type: 'Lecture', room: 'LH-301', facultyName: 'Mr. Suraj Shivaji Redekar' },
  { id: 'tt-odd-wed-3', day: 'Wed', time: '11:30 AM', endTime: '12:30 PM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS402', subjectName: 'Cloud Computing', type: 'Lecture', room: 'LH-301', facultyName: 'Mr. Satish Prakashrao Pise' },
  { id: 'tt-odd-wed-4', day: 'Wed', time: '12:30 PM', endTime: '01:30 PM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS404', subjectName: 'Software Testing & QA', type: 'Lecture', room: 'LH-301', facultyName: 'Mr. Pravin Kumar Karve' },
  { id: 'tt-odd-wed-5', day: 'Wed', time: '02:15 PM', endTime: '04:15 PM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS501L', subjectName: 'DAA Lab', type: 'Lab', labBatch: 'B3', room: 'Lab-03', facultyName: 'Mr. Suraj Shivaji Redekar' },

  // THURSDAY
  { id: 'tt-odd-thu-1', day: 'Thu', time: '09:15 AM', endTime: '10:15 AM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS502', subjectName: 'Computer Networks', type: 'Lecture', room: 'LH-301', facultyName: 'Ms. Priyanka Rajendra Jadhav' },
  { id: 'tt-odd-thu-2', day: 'Thu', time: '10:15 AM', endTime: '11:15 AM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS501', subjectName: 'Design & Analysis of Algorithms', type: 'Lecture', room: 'LH-301', facultyName: 'Mr. Suraj Shivaji Redekar' },
  { id: 'tt-odd-thu-3', day: 'Thu', time: '11:30 AM', endTime: '12:30 PM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS505', subjectName: 'Digital Image Processing', type: 'Lecture', room: 'LH-301', facultyName: 'Mr. Ketan Nandkishor Mahajan' },
  { id: 'tt-odd-thu-4', day: 'Thu', time: '12:30 PM', endTime: '01:30 PM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS501', subjectName: 'Design & Analysis of Algorithms', type: 'Lecture', room: 'LH-301', facultyName: 'Mr. Suraj Shivaji Redekar' },
  { id: 'tt-odd-thu-5', day: 'Thu', time: '02:15 PM', endTime: '04:15 PM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS402L', subjectName: 'Cloud & Cybersecurity Lab', type: 'Lab', labBatch: 'B1', room: 'Lab-05', facultyName: 'Dr. Omkar Gahatage' },

  // FRIDAY
  { id: 'tt-odd-fri-1', day: 'Fri', time: '09:15 AM', endTime: '10:15 AM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS402', subjectName: 'Cloud Computing', type: 'Lecture', room: 'LH-301', facultyName: 'Mr. Satish Prakashrao Pise' },
  { id: 'tt-odd-fri-2', day: 'Fri', time: '10:15 AM', endTime: '11:15 AM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS501', subjectName: 'Design & Analysis of Algorithms', type: 'Lecture', room: 'LH-301', facultyName: 'Mr. Suraj Shivaji Redekar' },
  { id: 'tt-odd-fri-3', day: 'Fri', time: '11:30 AM', endTime: '12:30 PM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS502', subjectName: 'Computer Networks', type: 'Lecture', room: 'LH-301', facultyName: 'Ms. Priyanka Rajendra Jadhav' },
  { id: 'tt-odd-fri-4', day: 'Fri', time: '12:30 PM', endTime: '01:30 PM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS501', subjectName: 'Design & Analysis of Algorithms', type: 'Lecture', room: 'LH-301', facultyName: 'Mr. Suraj Shivaji Redekar' },
  { id: 'tt-odd-fri-5', day: 'Fri', time: '02:15 PM', endTime: '04:15 PM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS404L', subjectName: 'Automation Testing Lab', type: 'Lab', labBatch: 'B1', room: 'Lab-03', facultyName: 'Mr. Pravin Kumar Karve' },

  // SATURDAY
  { id: 'tt-odd-sat-1', day: 'Sat', time: '09:15 AM', endTime: '10:15 AM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS501', subjectName: 'Design & Analysis of Algorithms', type: 'Lecture', room: 'LH-301', facultyName: 'Mr. Suraj Shivaji Redekar' },
  { id: 'tt-odd-sat-2', day: 'Sat', time: '10:15 AM', endTime: '11:15 AM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS402', subjectName: 'Cloud Computing', type: 'Lecture', room: 'LH-301', facultyName: 'Mr. Satish Prakashrao Pise' },
  { id: 'tt-odd-sat-3', day: 'Sat', time: '11:30 AM', endTime: '12:30 PM', yearLevel: 'TY', semester: 'Sem V', division: 'TY CSE • Div A', subjectCode: 'CS502', subjectName: 'Computer Networks', type: 'Lecture', room: 'LH-301', facultyName: 'Ms. Priyanka Rajendra Jadhav' },
];
