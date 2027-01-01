import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Expense,
  Room,
  RoomMember,
  RoomPeriodSummary,
  Settlement,
} from '../types';
import { formatCurrency, formatSettlementSentence } from './money';
import { formatDisplayDate } from './date';

export interface ExportReportOptions {
  room: Room;
  periodLabel: string;
  members: RoomMember[];
  expenses: Expense[];
  settlements: Settlement[];
  summary: RoomPeriodSummary;
}

/**
 * Safely escape a cell value for CSV export.
 */
function csvCell(value: string | number | boolean | undefined | null): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFilename(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'roomkhata';
}

export function exportExpensesCSV(options: ExportReportOptions): void {
  const { room, periodLabel, members, expenses, summary } = options;
  const memberName = (id: string) =>
    members.find((m) => m.userId === id)?.displayName ?? 'Unknown';

  const lines: string[] = [];
  lines.push([csvCell('RoomKhata Report'), csvCell(room.name), csvCell(periodLabel)].join(','));
  lines.push('');
  lines.push(
    ['Date', 'Title', 'Category', 'Paid By', 'Type', 'Split Type', 'Amount', 'Description'].join(',')
  );

  const sorted = [...expenses].sort((a, b) => a.date.localeCompare(b.date));
  for (const exp of sorted) {
    lines.push(
      [
        csvCell(exp.date),
        csvCell(exp.title),
        csvCell(exp.categoryName),
        csvCell(memberName(exp.paidBy)),
        csvCell(exp.isShared ? 'Shared' : 'Personal'),
        csvCell(exp.isShared ? exp.splitType : 'none'),
        csvCell((exp.amountPaise / 100).toFixed(2)),
        csvCell(exp.description ?? ''),
      ].join(',')
    );
  }

  lines.push('');
  lines.push(['Summary Metric', 'Amount'].join(','));
  lines.push(['Total Room Expenses', (summary.totalRoomExpensePaise / 100).toFixed(2)].join(','));
  lines.push(['Total Shared Expenses', (summary.totalSharedExpensePaise / 100).toFixed(2)].join(','));
  lines.push(['Total Personal Expenses', (summary.totalPersonalExpensePaise / 100).toFixed(2)].join(','));

  lines.push('');
  lines.push(
    [
      'Member',
      'Total Spent',
      'Shared Paid',
      'Personal Paid',
      'Assigned Share',
      'Settlements Paid',
      'Settlements Received',
      'Net Balance',
    ].join(',')
  );

  for (const mb of summary.memberBalances) {
    lines.push(
      [
        csvCell(mb.displayName),
        (mb.totalMoneySpentPaise / 100).toFixed(2),
        (mb.totalSharedPaidPaise / 100).toFixed(2),
        (mb.totalPersonalPaidPaise / 100).toFixed(2),
        (mb.totalAssignedSharePaise / 100).toFixed(2),
        (mb.settlementsPaidPaise / 100).toFixed(2),
        (mb.settlementsReceivedPaise / 100).toFixed(2),
        (mb.netBalancePaise / 100).toFixed(2),
      ].join(',')
    );
  }

  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `roomkhata-${safeFilename(room.name)}-${safeFilename(periodLabel)}.csv`);
}

export function exportRoomBackupJSON(data: Record<string, unknown>, roomName: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `roomkhata-backup-${safeFilename(roomName)}.json`);
}

/**
 * Generates a crisp A4 PDF report using jsPDF + jspdf-autotable.
 * Note: Uses ASCII-safe "Rs." for INR in standard PDF Helvetica font so currency symbols never garble.
 */
export function exportReportPDF(options: ExportReportOptions): void {
  const { room, periodLabel, members, expenses, settlements, summary } = options;
  const memberName = (id: string) =>
    members.find((m) => m.userId === id)?.displayName ?? 'Former Member';
  const fmt = (paise: number, showSign = false) =>
    formatCurrency(paise, room.currency, { asciiSymbol: true, showSign });

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(15, 118, 110); // #0f766e teal-700
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('RoomKhata', 14, 15);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Shared Room Expense & Settlement Report', 14, 22);

  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(room.name, pageWidth - 14, 15, { align: 'right' });
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(periodLabel, pageWidth - 14, 22, { align: 'right' });
  doc.setFontSize(8);
  doc.text(`Generated: ${formatDisplayDate(new Date().toISOString())}`, pageWidth - 14, 28, {
    align: 'right',
  });

  // Summary strip
  doc.setTextColor(30, 41, 59);
  const startY = 42;
  const activeMemberNames = members
    .filter((m) => m.active)
    .map((m) => m.displayName)
    .join(', ');
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('Members:', 14, startY);
  doc.setFont('helvetica', 'normal');
  doc.text(activeMemberNames || '—', 32, startY, { maxWidth: pageWidth - 46 });

  autoTable(doc, {
    startY: startY + 5,
    head: [['Total Room Expenses', 'Shared Expenses', 'Personal Expenses', 'Avg. Share / Member', 'Paid Settlements']],
    body: [
      [
        fmt(summary.totalRoomExpensePaise),
        fmt(summary.totalSharedExpensePaise),
        fmt(summary.totalPersonalExpensePaise),
        fmt(summary.averageSharePerMemberPaise),
        fmt(summary.totalSettlementsPaidPaise),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [241, 245, 249], textColor: [51, 65, 85], fontSize: 8 },
    bodyStyles: { fontSize: 10, fontStyle: 'bold', textColor: [15, 23, 42], halign: 'center' },
    styles: { cellPadding: 3 },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let nextY = (doc as any).lastAutoTable?.finalY + 8 || 70;

  // Expense table
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`Itemized Expenses (${expenses.length})`, 14, nextY);

  const sortedExpenses = [...expenses].sort((a, b) => a.date.localeCompare(b.date));
  autoTable(doc, {
    startY: nextY + 3,
    head: [['Date', 'Expense', 'Category', 'Paid By', 'Type', 'Amount']],
    body:
      sortedExpenses.length > 0
        ? sortedExpenses.map((e) => [
            formatDisplayDate(e.date),
            e.description ? `${e.title}\n(${e.description})` : e.title,
            e.categoryName,
            memberName(e.paidBy),
            e.isShared ? 'Shared' : 'Personal',
            fmt(e.amountPaise),
          ])
        : [['—', 'No expenses recorded in this period', '—', '—', '—', fmt(0)]],
    theme: 'striped',
    headStyles: { fillColor: [15, 118, 110], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: {
      5: { halign: 'right', fontStyle: 'bold' },
    },
    styles: { cellPadding: 2.5 },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  nextY = (doc as any).lastAutoTable?.finalY + 8 || nextY + 30;

  // Member breakdown
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Member Contribution & Balance Summary', 14, nextY);

  autoTable(doc, {
    startY: nextY + 3,
    head: [['Member', 'Shared Paid', 'Personal', 'Assigned Share', 'Settled Out', 'Settled In', 'Net Balance']],
    body: summary.memberBalances.map((mb) => [
      mb.displayName,
      fmt(mb.totalSharedPaidPaise),
      fmt(mb.totalPersonalPaidPaise),
      fmt(mb.totalAssignedSharePaise),
      fmt(mb.settlementsPaidPaise),
      fmt(mb.settlementsReceivedPaise),
      `${fmt(mb.netBalancePaise, true)} (${mb.status === 'receives' ? 'Gets' : mb.status === 'owes' ? 'Owes' : 'Clear'})`,
    ]),
    theme: 'grid',
    headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right', fontStyle: 'bold' },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  nextY = (doc as any).lastAutoTable?.finalY + 8 || nextY + 30;

  // Settlement instructions
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Final Settlement Instructions', 14, nextY);

  const instructionRows =
    summary.instructions.length > 0
      ? summary.instructions.map((ins) => [
          ins.fromMemberName,
          ins.toMemberName,
          fmt(ins.amountPaise),
          formatSettlementSentence(ins, room.currency).replace(/₹/g, 'Rs. '),
        ])
      : [['—', '—', fmt(0), 'All members are completely settled up!']];

  autoTable(doc, {
    startY: nextY + 3,
    head: [['From (Owes)', 'To (Receives)', 'Amount', 'Instruction']],
    body: instructionRows,
    theme: 'striped',
    headStyles: { fillColor: [16, 185, 129], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    columnStyles: { 2: { halign: 'right', fontStyle: 'bold' } },
  });

  if (settlements.length > 0) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    nextY = (doc as any).lastAutoTable?.finalY + 8 || nextY + 24;
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Recorded Settlements', 14, nextY);
    autoTable(doc, {
      startY: nextY + 3,
      head: [['Date', 'From', 'To', 'Status', 'Note', 'Amount']],
      body: settlements.map((s) => [
        formatDisplayDate(s.paymentDate),
        memberName(s.fromMemberId),
        memberName(s.toMemberId),
        s.status === 'paid' ? 'Paid' : 'Pending',
        s.note ?? '—',
        fmt(s.amountPaise),
      ]),
      theme: 'grid',
      headStyles: { fillColor: [71, 85, 105], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 8 },
      columnStyles: { 5: { halign: 'right', fontStyle: 'bold' } },
    });
  }

  // Footer
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `RoomKhata • ${room.name} • ${periodLabel} • Page ${i} of ${totalPages}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'center' }
    );
  }

  doc.save(`roomkhata-${safeFilename(room.name)}-${safeFilename(periodLabel)}.pdf`);
}
