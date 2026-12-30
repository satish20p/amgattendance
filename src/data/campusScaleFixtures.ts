import type {
  ClassDivision,
  FacultyMember,
  StudentRecord,
  Subject,
  TimetableSlot,
  YearLevel,
} from '../types';
import { INSTITUTE_FACULTY } from './facultyFixtures';
import { TESTING_EVEN_STUDENTS, TESTING_ODD_STUDENTS } from './testingFixtures';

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

function batchForRollIndex(idx: number): string {
  if (idx < 24) return 'B1';
  if (idx < 47) return 'B2';
  return 'B3';
}

function buildStudentName(index: number, offset: number): string {
  const first = FIRST_NAMES[(index + offset) % FIRST_NAMES.length];
  const last = LAST_NAMES[(index * 3 + offset) % LAST_NAMES.length];
  return `${first} ${last}`;
}

interface DivisionBlueprint {
  id: string;
  yearLevel: YearLevel;
  classLabel: string;
  division: 'Div A' | 'Div B' | 'Div C';
  semester: string;
  room: string;
  rollPrefix: string;
  enrollYear: string;
  counselor: string;
  nameOffset: number;
  phonePrefix: string;
  seedOffset: number;
}

const CSE_DIVISIONS: DivisionBlueprint[] = [
  // FY CSE (Sem I)
  { id: 'cls-fy-a', yearLevel: 'FY', classLabel: 'FY CSE', division: 'Div A', semester: 'Sem I', room: 'LH-101', rollPrefix: 'CSE26A', enrollYear: '2026', counselor: 'Miss Vidya Hindurao Patil', nameOffset: 3, phonePrefix: '98231', seedOffset: 11 },
  { id: 'cls-fy-b', yearLevel: 'FY', classLabel: 'FY CSE', division: 'Div B', semester: 'Sem I', room: 'LH-102', rollPrefix: 'CSE26B', enrollYear: '2026', counselor: 'Miss Vaibhavi Baban Koli', nameOffset: 17, phonePrefix: '98232', seedOffset: 29 },
  { id: 'cls-fy-c', yearLevel: 'FY', classLabel: 'FY CSE', division: 'Div C', semester: 'Sem I', room: 'LH-103', rollPrefix: 'CSE26C', enrollYear: '2026', counselor: 'Ms. Amruta Madan Itkarkar', nameOffset: 31, phonePrefix: '98233', seedOffset: 43 },
  // SY CSE (Sem IV)
  { id: 'cls-1', yearLevel: 'SY', classLabel: 'SY CSE', division: 'Div A', semester: 'Sem IV', room: 'LH-204', rollPrefix: 'CSE24', enrollYear: '2024', counselor: 'Ms. Shwetali Tanaji Lohar', nameOffset: 7, phonePrefix: '98220', seedOffset: 5 },
  { id: 'cls-2', yearLevel: 'SY', classLabel: 'SY CSE', division: 'Div B', semester: 'Sem IV', room: 'LH-205', rollPrefix: 'CSE24B', enrollYear: '2024', counselor: 'Mr. Anil B. Desai', nameOffset: 19, phonePrefix: '98224', seedOffset: 37 },
  { id: 'cls-sy-c', yearLevel: 'SY', classLabel: 'SY CSE', division: 'Div C', semester: 'Sem IV', room: 'LH-206', rollPrefix: 'CSE24C', enrollYear: '2024', counselor: 'Ms. Sarita A. Chavan', nameOffset: 41, phonePrefix: '98225', seedOffset: 53 },
  // TY CSE (Sem V)
  { id: 'cls-3', yearLevel: 'TY', classLabel: 'TY CSE', division: 'Div A', semester: 'Sem V', room: 'LH-301', rollPrefix: 'CSE23', enrollYear: '2023', counselor: 'Mr. Suraj Shivaji Redekar', nameOffset: 23, phonePrefix: '98221', seedOffset: 19 },
  { id: 'cls-ty-b', yearLevel: 'TY', classLabel: 'TY CSE', division: 'Div B', semester: 'Sem V', room: 'LH-302', rollPrefix: 'CSE23B', enrollYear: '2023', counselor: 'Mr. Ketan Nandkishor Mahajan', nameOffset: 29, phonePrefix: '98226', seedOffset: 61 },
  { id: 'cls-ty-c', yearLevel: 'TY', classLabel: 'TY CSE', division: 'Div C', semester: 'Sem V', room: 'LH-303', rollPrefix: 'CSE23C', enrollYear: '2023', counselor: 'Mrs. Shubhangi R. Patil', nameOffset: 47, phonePrefix: '98227', seedOffset: 71 },
  // BTech CSE (Sem VII)
  { id: 'cls-be-1', yearLevel: 'BTech', classLabel: 'BTech CSE', division: 'Div A', semester: 'Sem VII', room: 'LH-401', rollPrefix: 'CSE22A', enrollYear: '2022', counselor: 'Mrs. Diksha A. Jadhav', nameOffset: 13, phonePrefix: '98228', seedOffset: 79 },
  { id: 'cls-be-b', yearLevel: 'BTech', classLabel: 'BTech CSE', division: 'Div B', semester: 'Sem VII', room: 'LH-402', rollPrefix: 'CSE22B', enrollYear: '2022', counselor: 'Mr. Pravin Kumar Karve', nameOffset: 37, phonePrefix: '98229', seedOffset: 83 },
  { id: 'cls-be-c', yearLevel: 'BTech', classLabel: 'BTech CSE', division: 'Div C', semester: 'Sem VII', room: 'LH-403', rollPrefix: 'CSE22C', enrollYear: '2022', counselor: 'Mrs. Pooja Amrish Patil', nameOffset: 53, phonePrefix: '98230', seedOffset: 97 },
];

export const ALL_CSE_CLASSES: ClassDivision[] = CSE_DIVISIONS.map((bp) => ({
  id: bp.id,
  name: `${bp.classLabel} • ${bp.division}`,
  department: 'CSE',
  yearLevel: bp.yearLevel,
  semester: bp.semester,
  division: bp.division,
  labBatches: ['B1', 'B2', 'B3'],
  studentsCount: 70,
  room: bp.room,
  counselor: bp.counselor,
}));

function generateDivisionStudents(bp: DivisionBlueprint): StudentRecord[] {
  // Reuse deterministic existing cohorts for SY Div A (Aarav Deshmukh / CSE2401) and TY Div A
  if (bp.id === 'cls-1') return TESTING_EVEN_STUDENTS;
  if (bp.id === 'cls-3') return TESTING_ODD_STUDENTS;

  const divNum = bp.division === 'Div A' ? 1 : bp.division === 'Div B' ? 2 : 3;
  const students: StudentRecord[] = [];
  for (let idx = 0; idx < 70; idx++) {
    const num = idx + 1;
    const rollNo = `${bp.rollPrefix}${String(num).padStart(2, '0')}`;
    const fullName = buildStudentName(idx, bp.nameOffset);
    const slug = fullName.toLowerCase().replace(/[^a-z]+/g, '.');
    const hash = (idx * 11 + bp.seedOffset * 7) % 100;
    const total = 24;
    // ~11% defaulters (<75%) per division for realistic reports
    const attended = hash < 11 ? 12 + (hash % 5) : 19 + (hash % 6);
    const pct = (attended / total) * 100;
    students.push({
      id: `stu-${bp.yearLevel.toLowerCase()}-${bp.division.slice(-1).toLowerCase()}-${num}`,
      rollNo,
      enrollmentNo: `EN${bp.enrollYear}0${divNum}${String(num).padStart(3, '0')}`,
      name: fullName,
      email: `${slug}.${bp.yearLevel.toLowerCase()}${bp.division.slice(-1).toLowerCase()}${num}@amgoi.edu.in`,
      phone: `${bp.phonePrefix}${String(10000 + num)}`,
      department: 'CSE',
      yearLevel: bp.yearLevel,
      classLabel: bp.classLabel,
      division: bp.division,
      labBatch: batchForRollIndex(idx),
      semester: bp.semester,
      attended,
      total,
      status: pct < 75 ? 'Defaulter' : 'Active',
    });
  }
  return students;
}

export const ALL_CSE_STUDENTS: StudentRecord[] = CSE_DIVISIONS.flatMap(generateDivisionStudents);

interface SubjectTemplate {
  baseCode: string;
  name: string;
  type: 'Theory' | 'Lab';
  credits: number;
  roomHint?: string;
  facultyByDiv: { 'Div A': string; 'Div B': string; 'Div C': string };
}

const YEAR_SUBJECT_TEMPLATES: Record<YearLevel, SubjectTemplate[]> = {
  FY: [
    {
      baseCode: 'CS101',
      name: 'C Programming & Algorithms',
      type: 'Theory',
      credits: 4,
      facultyByDiv: {
        'Div A': 'Miss Vidya Hindurao Patil',
        'Div B': 'Miss Vaibhavi Baban Koli',
        'Div C': 'Ms. Amruta Madan Itkarkar',
      },
    },
    {
      baseCode: 'CS102',
      name: 'Python Programming',
      type: 'Theory',
      credits: 3,
      facultyByDiv: {
        'Div A': 'Ms. Sajida Hasan Mulani',
        'Div B': 'Ms. Shwetali Tanaji Lohar',
        'Div C': 'Mrs. Pooja Amrish Patil',
      },
    },
    {
      baseCode: 'CS103',
      name: 'Web Fundamentals & Design Thinking',
      type: 'Theory',
      credits: 3,
      facultyByDiv: {
        'Div A': 'Miss Shradha Prakash Patil',
        'Div B': 'Ms. Priyanka Rajendra Jadhav',
        'Div C': 'Ms. Pradnya P. Nagrale',
      },
    },
    {
      baseCode: 'CS101L',
      name: 'C Programming Lab',
      type: 'Lab',
      credits: 2,
      roomHint: 'Lab-01',
      facultyByDiv: {
        'Div A': 'Ms. Amruta Madan Itkarkar',
        'Div B': 'Miss Vidya Hindurao Patil',
        'Div C': 'Miss Vaibhavi Baban Koli',
      },
    },
    {
      baseCode: 'CS102L',
      name: 'Python Programming Lab',
      type: 'Lab',
      credits: 2,
      roomHint: 'Lab-02',
      facultyByDiv: {
        'Div A': 'Ms. Sajida Hasan Mulani',
        'Div B': 'Mrs. Pooja Amrish Patil',
        'Div C': 'Ms. Shwetali Tanaji Lohar',
      },
    },
  ],
  SY: [
    {
      baseCode: 'CS301',
      name: 'Data Structures',
      type: 'Theory',
      credits: 4,
      facultyByDiv: {
        'Div A': 'Ms. Shwetali Tanaji Lohar',
        'Div B': 'Ms. Amruta Madan Itkarkar',
        'Div C': 'Ms. Aarati Prakash Patil',
      },
    },
    {
      baseCode: 'CS304',
      name: 'Operating Systems',
      type: 'Theory',
      credits: 4,
      facultyByDiv: {
        'Div A': 'Mrs. Samruddhi Shrijeet Patil',
        'Div B': 'Ms. Pradnya P. Nagrale',
        'Div C': 'Mr. Ketan Nandkishor Mahajan',
      },
    },
    {
      baseCode: 'MA301',
      name: 'Discrete Mathematics',
      type: 'Theory',
      credits: 4,
      facultyByDiv: {
        'Div A': 'Ms. Aarati Prakash Patil',
        'Div B': 'Miss Vidya Hindurao Patil',
        'Div C': 'Mrs. Shubhangi R. Patil',
      },
    },
    {
      baseCode: 'CS305',
      name: 'Database Management Systems',
      type: 'Theory',
      credits: 4,
      facultyByDiv: {
        'Div A': 'Mr. Anil B. Desai',
        'Div B': 'Ms. Sarita A. Chavan',
        'Div C': 'Mr. Anil B. Desai',
      },
    },
    {
      baseCode: 'CS301L',
      name: 'Data Structures Lab',
      type: 'Lab',
      credits: 2,
      roomHint: 'Lab-02',
      facultyByDiv: {
        'Div A': 'Ms. Shwetali Tanaji Lohar',
        'Div B': 'Ms. Amruta Madan Itkarkar',
        'Div C': 'Miss Vaibhavi Baban Koli',
      },
    },
    {
      baseCode: 'CS305L',
      name: 'DBMS Lab',
      type: 'Lab',
      credits: 2,
      roomHint: 'Lab-04',
      facultyByDiv: {
        'Div A': 'Ms. Sarita A. Chavan',
        'Div B': 'Mr. Anil B. Desai',
        'Div C': 'Mrs. Samruddhi Shrijeet Patil',
      },
    },
  ],
  TY: [
    {
      baseCode: 'CS501',
      name: 'Design & Analysis of Algorithms',
      type: 'Theory',
      credits: 4,
      facultyByDiv: {
        'Div A': 'Mr. Suraj Shivaji Redekar',
        'Div B': 'Mr. Ketan Nandkishor Mahajan',
        'Div C': 'Ms. Aarati Prakash Patil',
      },
    },
    {
      baseCode: 'CS502',
      name: 'Computer Networks',
      type: 'Theory',
      credits: 4,
      facultyByDiv: {
        'Div A': 'Ms. Priyanka Rajendra Jadhav',
        'Div B': 'Mr. Satish Prakashrao Pise',
        'Div C': 'Ms. Priyanka Rajendra Jadhav',
      },
    },
    {
      baseCode: 'CS402',
      name: 'Cloud Computing',
      type: 'Theory',
      credits: 3,
      facultyByDiv: {
        'Div A': 'Mr. Satish Prakashrao Pise',
        'Div B': 'Dr. Omkar Gahatage',
        'Div C': 'Miss Shradha Prakash Patil',
      },
    },
    {
      baseCode: 'CS503',
      name: 'Data Mining & Software Engg',
      type: 'Theory',
      credits: 3,
      facultyByDiv: {
        'Div A': 'Mrs. Shubhangi R. Patil',
        'Div B': 'Mrs. Almas Amol Mahaldar',
        'Div C': 'Mrs. Shubhangi R. Patil',
      },
    },
    {
      baseCode: 'CS501L',
      name: 'DAA Lab',
      type: 'Lab',
      credits: 2,
      roomHint: 'Lab-03',
      facultyByDiv: {
        'Div A': 'Mr. Suraj Shivaji Redekar',
        'Div B': 'Mr. Ketan Nandkishor Mahajan',
        'Div C': 'Miss Vidya Hindurao Patil',
      },
    },
    {
      baseCode: 'CS402L',
      name: 'Cloud & Cybersecurity Lab',
      type: 'Lab',
      credits: 2,
      roomHint: 'Lab-05',
      facultyByDiv: {
        'Div A': 'Dr. Omkar Gahatage',
        'Div B': 'Mr. Satish Prakashrao Pise',
        'Div C': 'Miss Shradha Prakash Patil',
      },
    },
  ],
  BTech: [
    {
      baseCode: 'CS601',
      name: 'AI & Deep Learning',
      type: 'Theory',
      credits: 4,
      facultyByDiv: {
        'Div A': 'Mrs. Diksha A. Jadhav',
        'Div B': 'Mrs. Sneha Sushant Tandale',
        'Div C': 'Dr. Omkar Gahatage',
      },
    },
    {
      baseCode: 'CS602',
      name: 'Software Testing & QA',
      type: 'Theory',
      credits: 3,
      facultyByDiv: {
        'Div A': 'Mr. Pravin Kumar Karve',
        'Div B': 'Mrs. Almas Amol Mahaldar',
        'Div C': 'Mr. Pravin Kumar Karve',
      },
    },
    {
      baseCode: 'CS603',
      name: 'Machine Learning & Data Science',
      type: 'Theory',
      credits: 3,
      facultyByDiv: {
        'Div A': 'Mrs. Pooja Amrish Patil',
        'Div B': 'Mrs. Diksha A. Jadhav',
        'Div C': 'Mrs. Sneha Sushant Tandale',
      },
    },
    {
      baseCode: 'CS601L',
      name: 'Deep Learning Lab',
      type: 'Lab',
      credits: 2,
      roomHint: 'Lab-06',
      facultyByDiv: {
        'Div A': 'Mrs. Sneha Sushant Tandale',
        'Div B': 'Mrs. Diksha A. Jadhav',
        'Div C': 'Mrs. Pooja Amrish Patil',
      },
    },
    {
      baseCode: 'CS602L',
      name: 'Full Stack & Testing Lab',
      type: 'Lab',
      credits: 2,
      roomHint: 'Lab-05',
      facultyByDiv: {
        'Div A': 'Ms. Pradnya P. Nagrale',
        'Div B': 'Mr. Pravin Kumar Karve',
        'Div C': 'Mrs. Almas Amol Mahaldar',
      },
    },
  ],
};

function codeForDivision(baseCode: string, division: 'Div A' | 'Div B' | 'Div C'): string {
  // Div A keeps canonical codes so existing demo references (CS301, CS301L, CS501, CS501L, etc.) remain intact
  if (division === 'Div A') return baseCode;
  return `${baseCode}-${division.slice(-1)}`;
}

export const ALL_CSE_SUBJECTS: (Subject & { _roomHint?: string })[] = CSE_DIVISIONS.flatMap((bp) => {
  const templates = YEAR_SUBJECT_TEMPLATES[bp.yearLevel];
  return templates.map((tpl) => {
    const code = codeForDivision(tpl.baseCode, bp.division);
    const facultyName = tpl.facultyByDiv[bp.division];
    const divKey = bp.division.slice(-1).toLowerCase();
    return {
      id: `sub-${bp.yearLevel.toLowerCase()}-${divKey}-${tpl.baseCode.toLowerCase()}`,
      code,
      name: tpl.name,
      type: tpl.type,
      credits: tpl.credits,
      department: 'CSE',
      semester: bp.semester,
      facultyName,
      yearLevel: bp.yearLevel,
      classLabel: bp.classLabel,
      division: bp.division,
      ...(tpl.type === 'Lab' ? { labBatches: ['B1', 'B2', 'B3'] } : {}),
      _roomHint: tpl.roomHint,
    };
  });
});

// Clean public Subject objects without internal _roomHint
export const ALL_CSE_SUBJECTS_CLEAN: Subject[] = ALL_CSE_SUBJECTS.map(({ _roomHint: _, ...rest }) => rest);

// Synced faculty array: every faculty member's subjects[] exactly matches all assigned division subjects + labs
export const SYNCED_INSTITUTE_FACULTY: FacultyMember[] = INSTITUTE_FACULTY.map((f) => {
  const assigned = ALL_CSE_SUBJECTS_CLEAN
    .filter((s) => s.facultyName === f.name)
    .map((s) => s.code);
  return {
    ...f,
    subjects: assigned,
  };
});

// Build complete Mon–Sat weekly timetable for ALL 12 CSE divisions
// Official timings: 09:15-10:15 | 10:15-11:15 | Break 11:15-11:30 | 11:30-12:30 | 12:30-01:30 | Lunch 01:30-02:15 | Lab 02:15-04:15
const DAYS: ('Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat')[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MORNING_SLOTS = [
  { time: '09:15 AM', endTime: '10:15 AM' },
  { time: '10:15 AM', endTime: '11:15 AM' },
  { time: '11:30 AM', endTime: '12:30 PM' },
  { time: '12:30 PM', endTime: '01:30 PM' },
];
const LAB_ROOMS = [
  'Lab-01', 'Lab-02', 'Lab-03', 'Lab-04', 'Lab-05', 'Lab-06',
  'Lab-07', 'Lab-08', 'Lab-09', 'Lab-10', 'Lab-11', 'Lab-12',
];

function buildAllDivisionTimetables(): TimetableSlot[] {
  const slots: TimetableSlot[] = [];
  const busyFaculty = new Set<string>();
  const busyRoom = new Set<string>();

  const markBusy = (day: string, time: string, facultyName: string, room: string) => {
    busyFaculty.add(`${day}|${time}|${facultyName}`);
    busyRoom.add(`${day}|${time}|${room}`);
  };
  const unmarkFaculty = (day: string, time: string, facultyName: string) => {
    busyFaculty.delete(`${day}|${time}|${facultyName}`);
  };
  const isBusy = (day: string, time: string, facultyName: string, room: string) =>
    busyFaculty.has(`${day}|${time}|${facultyName}`) || busyRoom.has(`${day}|${time}|${room}`);

  CSE_DIVISIONS.forEach((bp, divIdx) => {
    const divSubjects = ALL_CSE_SUBJECTS.filter(
      (s) => s.yearLevel === bp.yearLevel && s.division === bp.division,
    );
    const theorySubs = divSubjects.filter((s) => s.type === 'Theory');
    const labSubs = divSubjects.filter((s) => s.type === 'Lab');
    const divName = `${bp.classLabel} • ${bp.division}`;

    DAYS.forEach((day, dayIdx) => {
      const periods = day === 'Sat' ? MORNING_SLOTS.slice(0, 3) : MORNING_SLOTS;
      const daySlots: TimetableSlot[] = [];

      periods.forEach((slot, periodIdx) => {
        // Count how many times each subject has already been scheduled today to keep daily timetables varied
        const countToday = (code: string) => daySlots.filter((s) => s.subjectCode === code).length;
        const rotated = theorySubs.map((_, offset) =>
          theorySubs[(dayIdx + periodIdx + divIdx + offset) % theorySubs.length],
        );
        const byBalance = [...rotated].sort((a, b) => countToday(a.code) - countToday(b.code));

        // Pick the least-used conflict-free subject today
        let chosen = byBalance[0];
        let foundFree = false;
        for (const candidate of byBalance) {
          if (!isBusy(day, slot.time, candidate.facultyName, bp.room)) {
            chosen = candidate;
            foundFree = true;
            break;
          }
        }
        // If every subject is busy at this slot, swap with an earlier period today where both faculty are free
        if (!foundFree) {
          outer: for (const candidate of byBalance) {
            for (const prev of daySlots) {
              if (prev.facultyName === candidate.facultyName) continue;
              const prevSubFreeNow = !busyFaculty.has(`${day}|${slot.time}|${prev.facultyName}`);
              const candFreeThen = !busyFaculty.has(`${day}|${prev.time}|${candidate.facultyName}`);
              if (prevSubFreeNow && candFreeThen) {
                unmarkFaculty(day, prev.time, prev.facultyName);
                const swappedCode = prev.subjectCode;
                const swappedName = prev.subjectName;
                const swappedFac = prev.facultyName;
                prev.subjectCode = candidate.code;
                prev.subjectName = candidate.name;
                prev.facultyName = candidate.facultyName;
                busyFaculty.add(`${day}|${prev.time}|${prev.facultyName}`);
                chosen = { ...candidate, code: swappedCode, name: swappedName, facultyName: swappedFac };
                foundFree = true;
                break outer;
              }
            }
          }
        }
        markBusy(day, slot.time, chosen.facultyName, bp.room);
        daySlots.push({
          id: `tt-${bp.id}-${day.toLowerCase()}-${periodIdx + 1}`,
          day,
          time: slot.time,
          endTime: slot.endTime,
          yearLevel: bp.yearLevel,
          semester: bp.semester,
          division: divName,
          subjectCode: chosen.code,
          subjectName: chosen.name,
          type: 'Lecture',
          room: bp.room,
          facultyName: chosen.facultyName,
        });
      });

      slots.push(...daySlots);

      // Afternoon 2-hr lab block (Mon–Fri) rotating B1 / B2 / B3 across the division's labs
      if (day !== 'Sat' && labSubs.length > 0) {
        const batches = ['B1', 'B2', 'B3'];
        let labSub = labSubs[(dayIdx + divIdx) % labSubs.length];
        for (let offset = 0; offset < labSubs.length; offset++) {
          const candidate = labSubs[(dayIdx + divIdx + offset) % labSubs.length];
          if (!busyFaculty.has(`${day}|02:15 PM|${candidate.facultyName}`)) {
            labSub = candidate;
            break;
          }
        }
        const batch = batches[(dayIdx + Math.floor(divIdx / 3)) % batches.length];
        let labRoom = labSub._roomHint ?? LAB_ROOMS[divIdx % LAB_ROOMS.length];
        if (busyRoom.has(`${day}|02:15 PM|${labRoom}`)) {
          const alt = LAB_ROOMS.find((r) => !busyRoom.has(`${day}|02:15 PM|${r}`));
          if (alt) labRoom = alt;
        }
        markBusy(day, '02:15 PM', labSub.facultyName, labRoom);
        slots.push({
          id: `tt-${bp.id}-${day.toLowerCase()}-lab`,
          day,
          time: '02:15 PM',
          endTime: '04:15 PM',
          yearLevel: bp.yearLevel,
          semester: bp.semester,
          division: divName,
          subjectCode: labSub.code,
          subjectName: labSub.name,
          type: 'Lab',
          labBatch: batch,
          room: labRoom,
          facultyName: labSub.facultyName,
        });
      }
    });
  });

  return slots;
}

export const ALL_DIVISION_TIMETABLES: TimetableSlot[] = buildAllDivisionTimetables();
