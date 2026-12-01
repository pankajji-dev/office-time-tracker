import * as XLSX from 'xlsx';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { formatHoursMinutes, formatSeconds } from './timeUtils';

export async function exportTimesheetExcel({ logs, assignedTasks, users, fromDate, toDate, selectedUserId }) {
  const filteredLogs = logs.filter((l) => {
    if (fromDate && l.logDate < fromDate) return false;
    if (toDate && l.logDate > toDate) return false;
    if (selectedUserId && selectedUserId !== 'ALL' && l.userId !== selectedUserId) return false;
    return true;
  });

  const filteredAssigned = assignedTasks.filter((t) => {
    if (fromDate && t.taskDate < fromDate) return false;
    if (toDate && t.taskDate > toDate) return false;
    if (selectedUserId && selectedUserId !== 'ALL' && t.userId !== selectedUserId) return false;
    return true;
  });

  const detailRows = filteredLogs.map((l, idx) => ({
    'S.No': idx + 1,
    Date: l.logDate,
    'Employee ID': l.userId,
    'Employee Name': l.userName,
    'Entry Type':
      l.entryType === 'tea_break'
        ? 'Tea Break'
        : l.entryType === 'lunch_break'
        ? 'Lunch Break'
        : l.assignedTaskId
        ? 'Assigned Task'
        : 'Self Task',
    Category: l.category || '-',
    'Project / Type': l.category === 'Non-Project' ? l.nonProjectType || '-' : l.project || '-',
    'Nature of Design': l.natureOfDesign || '-',
    'Nature of SubDesign': l.subDesign || '-',
    'Nature of Work': l.natureOfWork || '-',
    Comments: l.comments || '-',
    'Planned (Min)': l.plannedMinutes || 0,
    'Start Time': l.startTime || '-',
    'End Time': l.endTime || '-',
    'Actual Duration': formatSeconds(l.durationSeconds),
    'Actual (Min)': Number(((l.durationSeconds || 0) / 60).toFixed(1)),
    'Overtime': l.overtimeSeconds > 0 ? `+${formatSeconds(l.overtimeSeconds)}` : '00:00',
    Status: l.status || 'Completed',
  }));

  // Summary per employee
  const summaryMap = new Map();
  const targetUsers =
    selectedUserId && selectedUserId !== 'ALL'
      ? users.filter((u) => u.id === selectedUserId)
      : users;

  targetUsers.forEach((u) => {
    summaryMap.set(u.id, {
      'Employee ID': u.id,
      'Employee Name': u.name,
      Department: u.department || 'Design',
      'Total Tasks': 0,
      'Work Seconds': 0,
      'Overtime Seconds': 0,
      'Tea Break Seconds': 0,
    });
  });

  filteredLogs.forEach((l) => {
    if (!summaryMap.has(l.userId)) {
      summaryMap.set(l.userId, {
        'Employee ID': l.userId,
        'Employee Name': l.userName,
        Department: 'Design',
        'Total Tasks': 0,
        'Work Seconds': 0,
        'Overtime Seconds': 0,
        'Tea Break Seconds': 0,
      });
    }
    const rec = summaryMap.get(l.userId);
    if (l.entryType === 'tea_break') {
      rec['Tea Break Seconds'] += l.durationSeconds || 0;
    } else if (l.entryType === 'task') {
      rec['Total Tasks'] += 1;
      rec['Work Seconds'] += l.durationSeconds || 0;
      rec['Overtime Seconds'] += l.overtimeSeconds || 0;
    }
  });

  const summaryRows = Array.from(summaryMap.values()).map((r) => ({
    'Employee ID': r['Employee ID'],
    'Employee Name': r['Employee Name'],
    Department: r.Department,
    'Total Tasks': r['Total Tasks'],
    'Total Work Time': formatHoursMinutes(r['Work Seconds']),
    'Total Work Hours': Number((r['Work Seconds'] / 3600).toFixed(2)),
    'Total Overtime': formatHoursMinutes(r['Overtime Seconds']),
    'Total Tea Break': formatHoursMinutes(r['Tea Break Seconds']),
  }));

  const assignedRows = filteredAssigned.map((t, idx) => ({
    'S.No': idx + 1,
    Date: t.taskDate,
    'Employee ID': t.userId,
    'Employee Name': t.userName,
    'Time Interval': `${t.fromTime} - ${t.toTime}`,
    'Target (Min)': t.targetMinutes,
    Category: t.category,
    'Project / Type': t.category === 'Non-Project' ? t.nonProjectType || '-' : t.project || '-',
    'Nature of Design': t.natureOfDesign || '-',
    'Nature of SubDesign': t.subDesign || '-',
    'Nature of Work': t.natureOfWork || '-',
    Comments: t.comments || '-',
    Status: t.status,
    'Actual Duration': t.actualSeconds ? formatSeconds(t.actualSeconds) : '-',
  }));

  const wb = XLSX.utils.book_new();
  const wsDetail = XLSX.utils.json_to_sheet(
    detailRows.length > 0 ? detailRows : [{ Info: 'No records for selected range' }]
  );
  const wsSummary = XLSX.utils.json_to_sheet(
    summaryRows.length > 0 ? summaryRows : [{ Info: 'No employee summary available' }]
  );
  const wsAssigned = XLSX.utils.json_to_sheet(
    assignedRows.length > 0 ? assignedRows : [{ Info: 'No assigned tasks for selected range' }]
  );

  XLSX.utils.book_append_sheet(wb, wsDetail, 'Detailed Time Logs');
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Employee Summary');
  XLSX.utils.book_append_sheet(wb, wsAssigned, 'Assigned Tasks');

  const fileName = `Office_Timesheet_${fromDate || 'All'}_to_${toDate || 'All'}.xlsx`;
  if (Capacitor.isNativePlatform()) {
    const base64 = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
    const res = await Filesystem.writeFile({
      path: fileName,
      data: base64,
      directory: Directory.Cache,
    });
    await Share.share({
      title: fileName,
      text: 'Office Timesheet Excel Report',
      url: res.uri,
      dialogTitle: 'Save or Share Excel Report',
    });
  } else {
    XLSX.writeFile(wb, fileName);
  }
}
