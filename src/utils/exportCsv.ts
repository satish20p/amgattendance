import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export const PROJECT_NAME = 'AMG Attendance Management';
export const INSTITUTE_NAME = 'Ashokrao Mane Group of Institution';

function safeBaseName(filename: string): string {
  return filename
    .replace(/\.(csv|xlsx|xls|pdf)$/i, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'amg-report';
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    `${escape(INSTITUTE_NAME)} - ${escape(PROJECT_NAME)}`,
    '',
    headers.map(escape).join(','),
    ...rows.map((r) => r.map(escape).join(',')),
  ].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${safeBaseName(filename)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface ReportSheet {
  sheetName: string;
  title: string;
  headers: string[];
  rows: (string | number)[][];
  metadataLines?: string[];
}

export function downloadExcelXlsx(
  filename: string,
  sheetName: string,
  title: string,
  headers: string[],
  rows: (string | number)[][],
  metadataLines: string[] = [],
) {
  downloadExcelWorkbook(filename, [
    { sheetName, title, headers, rows, metadataLines },
  ]);
}

export function downloadExcelWorkbook(filename: string, sheets: ReportSheet[]) {
  const workbook = XLSX.utils.book_new();
  const generatedStr = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  sheets.forEach((sheet, idx) => {
    const aoa: (string | number)[][] = [
      [INSTITUTE_NAME],
      [PROJECT_NAME],
      [sheet.title],
      [`Generated: ${generatedStr}`, ...(sheet.metadataLines ?? [])],
      [],
      sheet.headers,
      ...sheet.rows,
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(aoa);
    const colWidths = sheet.headers.map((h, colIdx) => {
      let maxLen = String(h ?? '').length;
      for (const r of sheet.rows) {
        const cellLen = String(r[colIdx] ?? '').length;
        if (cellLen > maxLen) maxLen = cellLen;
      }
      return { wch: Math.min(48, Math.max(12, maxLen + 3)) };
    });
    worksheet['!cols'] = colWidths;

    const lastCol = Math.max(0, sheet.headers.length - 1);
    worksheet['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
      { s: { r: 2, c: 0 }, e: { r: 2, c: lastCol } },
    ];

    const cleanName = (sheet.sheetName || `Sheet${idx + 1}`).replace(/[\\/?*[\]:]/g, '').slice(0, 31);
    XLSX.utils.book_append_sheet(workbook, worksheet, cleanName || `Sheet${idx + 1}`);
  });

  XLSX.writeFile(workbook, `${safeBaseName(filename)}.xlsx`);
}

export interface PdfTableSection {
  heading?: string;
  headers: string[];
  rows: (string | number)[][];
}

export function downloadPdfReport(
  filename: string,
  title: string,
  headers: string[],
  rows: (string | number)[][],
  metadataLines: string[] = [],
  summaryStats: { label: string; value: string }[] = [],
  extraSections: PdfTableSection[] = [],
) {
  const orientation = headers.length >= 6 ? 'landscape' : 'portrait';
  const doc = new jsPDF({ orientation, unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const generatedStr = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  // Navy Header Banner
  doc.setFillColor(23, 37, 84); // #172554
  doc.rect(0, 0, pageWidth, 82, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(INSTITUTE_NAME, 32, 30);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(219, 234, 254);
  doc.text(`${PROJECT_NAME}  •  ${title}`, 32, 50);

  doc.setFontSize(9);
  doc.setTextColor(191, 219, 254);
  const metaLine = [`Generated: ${generatedStr}`, ...metadataLines].join('   |   ');
  doc.text(metaLine, 32, 68);

  let cursorY = 102;

  // Optional Summary Stat Boxes
  if (summaryStats.length > 0) {
    const gap = 10;
    const availWidth = pageWidth - 64;
    const boxWidth = (availWidth - gap * (summaryStats.length - 1)) / summaryStats.length;
    summaryStats.forEach((stat, idx) => {
      const x = 32 + idx * (boxWidth + gap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(x, cursorY, boxWidth, 42, 4, 4, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(stat.label.toUpperCase(), x + 10, cursorY + 15);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(15, 23, 42);
      doc.text(stat.value, x + 10, cursorY + 33);
    });
    cursorY += 58;
  }

  const sections: PdfTableSection[] = [{ headers, rows }, ...extraSections];

  sections.forEach((sec, secIdx) => {
    if (sec.heading) {
      if (cursorY > pageHeight - 90) {
        doc.addPage();
        cursorY = 42;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(23, 37, 84);
      doc.text(sec.heading, 32, cursorY + 10);
      cursorY += 18;
    }

    autoTable(doc, {
      startY: cursorY,
      head: [sec.headers],
      body: sec.rows.map((r) => r.map((v) => String(v ?? ''))),
      theme: 'striped',
      margin: { left: 32, right: 32, bottom: 40 },
      headStyles: {
        fillColor: [37, 99, 235],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 9,
      },
      bodyStyles: {
        textColor: [30, 41, 59],
        fontSize: 8.5,
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      styles: {
        cellPadding: 6,
        overflow: 'linebreak',
      },
      didDrawPage: () => {
        const currentPage = doc.getNumberOfPages();
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(
          `${INSTITUTE_NAME} • ${PROJECT_NAME}`,
          32,
          pageHeight - 18,
        );
        doc.text(`Page ${currentPage}`, pageWidth - 64, pageHeight - 18);
      },
    });

    const lastAutoTable = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
    cursorY = (lastAutoTable?.finalY ?? cursorY) + (secIdx < sections.length - 1 ? 22 : 12);
  });

  doc.save(`${safeBaseName(filename)}.pdf`);
}

export function downloadBlankAttendanceTemplateXlsx(sampleRows: [string, string][] = []) {
  const rows =
    sampleRows.length > 0
      ? sampleRows
      : [
          ['CSE2401', 'Present'],
          ['CSE2402', 'Present'],
          ['CSE2403', 'Absent'],
          ['CSE2404', 'Late'],
        ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([['RollNo', 'Status'], ...rows]);
  ws['!cols'] = [{ wch: 16 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, ws, 'AttendanceTemplate');
  XLSX.writeFile(wb, 'amg-attendance-template.xlsx');
}

export function downloadStudentUploadTemplateXlsx(
  department: string,
  classesList: { name: string; yearLevel?: string; semester: string; division: string; labBatches?: string[] }[] = [],
) {
  const wb = XLSX.utils.book_new();
  const headers = [
    'RollNo',
    'EnrollmentNo',
    'FullName',
    'Email',
    'Phone',
    'Department',
    'Year',
    'Semester',
    'Class',
    'Division',
    'LabBatch',
    'Attended',
    'Total',
  ];
  const sampleRows: (string | number)[][] = [
    ['CSE2601', 'EN202600101', 'Sakshi Pawar', 'sakshi.pawar@amg.edu.in', '9822011101', department, 'FY', 'Sem I', `FY ${department}`, 'Div A', 'B1', 0, 0],
    ['CSE2602', 'EN202600102', 'Omkar More', 'omkar.more@amg.edu.in', '9822011102', department, 'FY', 'Sem I', `FY ${department}`, 'Div A', 'B2', 0, 0],
    ['CSE2501', 'EN202500201', 'Pratiksha Shinde', 'pratiksha.s@amg.edu.in', '9822011201', department, 'SY', 'Sem IV', `SY ${department}`, 'Div A', 'B1', 42, 48],
    ['CSE2502', 'EN202500202', 'Vedant Jadhav', 'vedant.j@amg.edu.in', '9822011202', department, 'SY', 'Sem IV', `SY ${department}`, 'Div B', 'B2', 39, 48],
    ['CSE2409', 'EN202400301', 'Neha Bhosale', 'neha.b@amg.edu.in', '9822011301', department, 'TY', 'Sem VI', `TY ${department}`, 'Div A', 'B1', 45, 50],
    ['CSE2301', 'EN202300401', 'Tejas Desai', 'tejas.d@amg.edu.in', '9822011401', department, 'BTech', 'Sem VII', `BTech ${department}`, 'Div A', 'B1', 38, 42],
  ];

  const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
  ws['!cols'] = [
    { wch: 13 },
    { wch: 15 },
    { wch: 22 },
    { wch: 28 },
    { wch: 14 },
    { wch: 12 },
    { wch: 9 },
    { wch: 11 },
    { wch: 14 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Students');

  const refRows: (string | number)[][] = [
    [INSTITUTE_NAME],
    [`${PROJECT_NAME} — Student Bulk Upload Guide`],
    [],
    ['Valid Year Values', 'FY, SY, TY, BTech'],
    ['Valid Semester Values', 'Sem I, Sem II, Sem III, Sem IV, Sem V, Sem VI, Sem VII, Sem VIII'],
    ['Lab Batches Example', 'B1, B2, B3, B4 (optional — can also be auto-split after upload)'],
    ['Notes', 'RollNo and FullName are required. Duplicate RollNo rows update existing records if selected.'],
    [],
    ['Existing Divisions in Portal', 'Year', 'Semester', 'Division', 'Lab Batches'],
    ...classesList.map((c) => [
      c.name,
      c.yearLevel ?? '',
      c.semester,
      c.division,
      (c.labBatches ?? ['B1', 'B2', 'B3']).join(', '),
    ]),
  ];
  const refWs = XLSX.utils.aoa_to_sheet(refRows);
  refWs['!cols'] = [{ wch: 30 }, { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, refWs, 'Instructions_Divisions');

  XLSX.writeFile(wb, `amg-${department.toLowerCase()}-student-upload-template.xlsx`);
}

function buildWeeklyGridSheet(
  title: string,
  subtitle: string,
  slots: {
    day: string;
    time: string;
    endTime?: string;
    subjectCode: string;
    subjectName: string;
    type: string;
    labBatch?: string;
    room: string;
    facultyName: string;
  }[],
): XLSX.WorkSheet {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const scheduleRows: { start: string; label: string; breakLabel?: string }[] = [
    { start: '09:15 AM', label: '09:15 AM – 10:15 AM' },
    { start: '10:15 AM', label: '10:15 AM – 11:15 AM' },
    { start: 'SHORT', label: '11:15 AM – 11:30 AM', breakLabel: 'SHORT BREAK' },
    { start: '11:30 AM', label: '11:30 AM – 12:30 PM' },
    { start: '12:30 PM', label: '12:30 PM – 01:30 PM' },
    { start: 'LUNCH', label: '01:30 PM – 02:15 PM', breakLabel: 'LUNCH BREAK' },
    { start: '02:15 PM', label: '02:15 PM – 03:15 PM' },
    { start: '03:15 PM', label: '03:15 PM – 04:15 PM' },
  ];

  const aoa: (string | number)[][] = [
    [INSTITUTE_NAME],
    [`${PROJECT_NAME} — ${title}`],
    [subtitle],
    [],
    ['Time Slot', ...days],
  ];

  scheduleRows.forEach((sched) => {
    if (sched.breakLabel) {
      aoa.push([sched.label, sched.breakLabel, sched.breakLabel, sched.breakLabel, sched.breakLabel, sched.breakLabel, sched.breakLabel]);
      return;
    }
    const row: string[] = [sched.label];
    days.forEach((day) => {
      const matched = slots.filter((s) => s.day === day && s.time === sched.start);
      const continuingLab =
        sched.start === '03:15 PM'
          ? slots.filter((s) => s.day === day && s.time === '02:15 PM' && s.endTime === '04:15 PM')
          : [];
      const combined = [...matched, ...continuingLab];
      if (combined.length === 0) {
        row.push('—');
      } else {
        row.push(
          combined
            .map((s) => {
              const isCont = sched.start === '03:15 PM' && s.time === '02:15 PM';
              const badge = s.labBatch ? `[${s.type} ${s.labBatch}]` : `[${s.type}]`;
              const tag = isCont ? '(Cont. Lab 02:15–04:15)' : s.endTime ? `(${s.time}–${s.endTime})` : '';
              return `${s.subjectCode} - ${s.subjectName} ${badge} ${tag} | ${s.room} | ${s.facultyName}`;
            })
            .join('\n'),
        );
      }
    });
    aoa.push(row);
  });

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 22 },
    { wch: 32 },
    { wch: 32 },
    { wch: 32 },
    { wch: 32 },
    { wch: 32 },
    { wch: 32 },
  ];
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 6 } },
  ];
  return ws;
}

export function downloadTimetableUploadTemplateXlsx(
  department: string,
  classesList: { name: string; yearLevel?: string; semester: string }[] = [],
  subjectsList: { code: string; name: string; type: string; facultyName: string }[] = [],
  facultyList: { name: string; department: string }[] = [],
  customSlots?: {
    day: string;
    time: string;
    endTime?: string;
    yearLevel?: string;
    semester?: string;
    division: string;
    subjectCode: string;
    subjectName: string;
    type: string;
    labBatch?: string;
    room: string;
    facultyName: string;
  }[],
) {
  const wb = XLSX.utils.book_new();
  const headers = [
    'Day',
    'StartTime',
    'EndTime',
    'Year',
    'Semester',
    'ClassDivision',
    'SubjectCode',
    'SubjectName',
    'Type',
    'LabBatch',
    'Room',
    'FacultyName',
  ];

  const slotsToExport =
    customSlots && customSlots.length > 0
      ? customSlots
      : [
          { day: 'Mon', time: '09:15 AM', endTime: '10:15 AM', yearLevel: 'SY', semester: 'Sem IV', division: `SY ${department} • Div A`, subjectCode: 'CS301', subjectName: 'Data Structures', type: 'Lecture', room: 'LH-204', facultyName: 'Ms. Shwetali Tanaji Lohar' },
          { day: 'Mon', time: '02:15 PM', endTime: '04:15 PM', yearLevel: 'SY', semester: 'Sem IV', division: `SY ${department} • Div A`, subjectCode: 'CS301L', subjectName: 'Data Structures Lab', type: 'Lab', labBatch: 'B1', room: 'Lab-02', facultyName: 'Ms. Shwetali Tanaji Lohar' },
          { day: 'Mon', time: '10:15 AM', endTime: '11:15 AM', yearLevel: 'TY', semester: 'Sem V', division: `TY ${department} • Div A`, subjectCode: 'CS501', subjectName: 'Design & Analysis of Algorithms', type: 'Lecture', room: 'LH-301', facultyName: 'Mr. Suraj Shivaji Redekar' },
          { day: 'Mon', time: '02:15 PM', endTime: '04:15 PM', yearLevel: 'TY', semester: 'Sem V', division: `TY ${department} • Div A`, subjectCode: 'CS501L', subjectName: 'DAA Lab', type: 'Lab', labBatch: 'B1', room: 'Lab-03', facultyName: 'Mr. Suraj Shivaji Redekar' },
        ];

  const flatRows: (string | number)[][] = slotsToExport.map((s) => [
    s.day,
    s.time,
    s.endTime ?? '',
    s.yearLevel ?? '',
    s.semester ?? '',
    s.division,
    s.subjectCode,
    s.subjectName,
    s.type,
    s.labBatch ?? '',
    s.room,
    s.facultyName,
  ]);

  const ws = XLSX.utils.aoa_to_sheet([headers, ...flatRows]);
  ws['!cols'] = [
    { wch: 8 },
    { wch: 11 },
    { wch: 11 },
    { wch: 8 },
    { wch: 10 },
    { wch: 20 },
    { wch: 13 },
    { wch: 30 },
    { wch: 10 },
    { wch: 10 },
    { wch: 11 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Timetable');

  // Visual weekly grid sheet per Class & Division found in slots
  const uniqueDivisions = Array.from(new Set(slotsToExport.map((s) => s.division)));
  uniqueDivisions.forEach((divName) => {
    const divSlots = slotsToExport.filter((s) => s.division === divName);
    const sample = divSlots[0];
    const semTag = sample?.semester ? `${sample.semester}` : '';
    const isEven = /IV|II|VI|VIII/i.test(semTag) && !/VII/i.test(semTag);
    const semLabel = semTag ? `${semTag} (${isEven ? 'Even' : 'Odd'} Sem)` : 'Weekly Schedule';
    const sheetTitle = `${divName.replace(/[^a-zA-Z0-9]+/g, '_')}`.slice(0, 24) + '_Grid';
    const gridWs = buildWeeklyGridSheet(
      `${divName} — Complete One-Week Timetable`,
      `${semLabel}  |  Lab Batches: B1, B2, B3  |  Class Strength: 70 Students (Testing)`,
      divSlots,
    );
    XLSX.utils.book_append_sheet(wb, gridWs, sheetTitle.replace(/[\\/?*[\]:]/g, '').slice(0, 31));
  });

  const refRows: (string | number)[][] = [
    [INSTITUTE_NAME],
    [`${PROJECT_NAME} — Complete 1-Week Timetable Upload Guide`],
    [],
    ['How to Upload', 'Edit the "Timetable" tab and upload it directly in HOD → Timetable Management → Upload Timetable Excel.'],
    ['Valid Days', 'Mon, Tue, Wed, Thu, Fri, Sat'],
    ['Valid Year Values', 'FY, SY, TY, BTech'],
    ['Valid Type Values', 'Lecture, Lab'],
    ['LabBatch', 'Optional. Fill B1 / B2 / B3 for Lab slots, leave blank for Theory lectures.'],
    ['Testing Cohorts Included', 'Even Sem: SY CSE • Div A (Sem IV, 70 Students, CS301 Data Structures)  |  Odd Sem: TY CSE • Div A (Sem V, 70 Students, CS501 DAA)'],
    [],
    ['Class / Division Options', 'Year', 'Semester'],
    ...classesList.map((c) => [c.name, c.yearLevel ?? '', c.semester]),
    [],
    ['Subject Code', 'Subject Name', 'Type', 'Lead Faculty'],
    ...subjectsList.map((s) => [s.code, s.name, s.type, s.facultyName]),
    [],
    ['Faculty Name', 'Department'],
    ...facultyList.map((f) => [f.name, f.department]),
  ];
  const refWs = XLSX.utils.aoa_to_sheet(refRows);
  refWs['!cols'] = [{ wch: 28 }, { wch: 48 }, { wch: 14 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, refWs, 'Reference_Data');

  XLSX.writeFile(wb, `amg-${department.toLowerCase()}-1week-timetable-template.xlsx`);
}

export function normalizeHeaderKey(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export async function parseSpreadsheetFile(file: File): Promise<string[][]> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'csv' || ext === 'txt') {
    const text = await file.text();
    return text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.split(',').map((cell) => cell.trim().replace(/^"|"$/g, '')));
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const worksheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(worksheet, {
    header: 1,
    defval: '',
  });
  return matrix
    .map((row) => row.map((cell) => String(cell ?? '').trim()))
    .filter((row) => row.some((cell) => cell.length > 0));
}

export function generateQrToken(subjectCode: string): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `AMG-${subjectCode.toUpperCase()}-${digits}`;
}

export function formatNowTime(): string {
  const now = new Date();
  return now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
}
