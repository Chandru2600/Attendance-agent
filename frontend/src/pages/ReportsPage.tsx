import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, AlertTriangle, ArrowLeft, Users, CheckCircle2, TrendingUp, Download, BookOpen, Filter, FileText, Bell } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { api } from '../services/api';
import { ClassSemesterReport, SessionTrendItem } from '../types';
import { NotificationDispatcherModal } from '../components/NotificationDispatcherModal';

export const ReportsPage: React.FC = () => {
  const navigate = useNavigate();

  const [report, setReport] = useState<ClassSemesterReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [sessionViewRange, setSessionViewRange] = useState<'LAST_7' | 'ALL'>('LAST_7');
  const [notificationModalOpen, setNotificationModalOpen] = useState(false);

  useEffect(() => {
    fetchReport();
  }, []);

  const fetchReport = async () => {
    try {
      setLoading(true);
      const data = await api.getClassReport();
      setReport(data);
    } catch (err) {
      console.error('Failed to load class report:', err);
    } finally {
      setLoading(false);
    }
  };

  // Extract unique subjects from session trends and student summaries
  const availableSubjects = useMemo(() => {
    if (!report?.sessionTrends) return [];
    const map = new Map<string, { id: string; code: string; name: string }>();
    report.sessionTrends.forEach((st) => {
      if (!map.has(st.subjectCode)) {
        map.set(st.subjectCode, { id: st.subjectId, code: st.subjectCode, name: st.subjectName });
      }
    });
    return Array.from(map.values());
  }, [report]);

  // Filtered session trends for bar chart (Last 7 classes by default)
  const filteredTrends = useMemo(() => {
    if (!report?.sessionTrends) return [];
    const source = selectedSubject === 'ALL'
      ? report.sessionTrends
      : report.sessionTrends.filter((st) => st.subjectCode === selectedSubject);

    if (sessionViewRange === 'LAST_7') {
      return source.slice(-7);
    }
    return source;
  }, [report, selectedSubject, sessionViewRange]);


  // Dynamic Metrics based on selected filter
  const metrics = useMemo(() => {
    if (!report) {
      return { avgRate: 0, totalHeld: 0, peakRate: 0, defaulters: 0 };
    }

    if (selectedSubject === 'ALL') {
      return {
        avgRate: report.averagePercentage,
        totalHeld: report.totalSessions,
        peakRate: report.highestPercentage,
        defaulters: report.lowAttendanceCount,
      };
    }

    const matching = report.sessionTrends.filter((st) => st.subjectCode === selectedSubject);
    if (matching.length === 0) {
      return { avgRate: 0, totalHeld: 0, peakRate: 0, defaulters: 0 };
    }

    const sum = matching.reduce((acc, curr) => acc + curr.attendanceRate, 0);
    const avg = Math.round((sum / matching.length) * 100) / 100;
    const peak = Math.max(...matching.map((m) => m.attendanceRate));

    // Calculate subject-specific defaulters from student summaries
    let subDefaulters = 0;
    report.studentSummaries?.forEach((ss) => {
      const sub = ss.subjects?.find((s) => s.subjectCode === selectedSubject);
      if (sub && sub.conducted > 0 && sub.percentage < (report.threshold || 75)) {
        subDefaulters += 1;
      }
    });

    return {
      avgRate: avg,
      totalHeld: matching.length,
      peakRate: peak,
      defaulters: subDefaulters,
    };
  }, [report, selectedSubject]);

  // Comprehensive Institutional PDF Export Handler
  const handleExportPDF = () => {
    if (!report) return;

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();

    // 1. Header Banner
    doc.setFillColor(15, 23, 42); // slate-900
    doc.rect(0, 0, pageWidth, 90, 'F');

    // Title & Institution
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(255, 255, 255);
    doc.text('AUTONOMOUS ATTENDANCE AGENT', 40, 38);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(148, 163, 184); // slate-400
    doc.text('OFFICIAL SEMESTER ATTENDANCE & ELIGIBILITY REPORT', 40, 56);

    doc.setFontSize(8);
    doc.setTextColor(99, 102, 241); // indigo-400
    doc.text('MULTI-FACTOR BIOMETRIC • GPS GEOFENCED • ACOUSTIC VERIFIED', 40, 72);

    // 2. Metadata Box (Spacious 2-column layout to prevent any horizontal text collision)
    const boxX = 40;
    const boxY = 105;
    const boxWidth = pageWidth - 80;
    const boxHeight = 64;

    doc.setFillColor(248, 250, 252);
    doc.roundedRect(boxX, boxY, boxWidth, boxHeight, 4, 4, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(boxX, boxY, boxWidth, boxHeight, 4, 4, 'S');

    doc.setFontSize(8.5);

    // Left Column (usable width ~240pt)
    const col1LabelX = 55;
    const col1ValX = 145;

    // Right Column (usable width ~240pt)
    const col2LabelX = 315;
    const col2ValX = 410;

    const row1Y = 122;
    const row2Y = 140;
    const row3Y = 158;

    // Row 1: Class / Cohort & Generated Date
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('Class / Cohort:', col1LabelX, row1Y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text('3rd Year CSE (Section A)', col1ValX, row1Y);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('Generated Date:', col2LabelX, row1Y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(
      new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
      col2ValX,
      row1Y
    );

    // Row 2: Semester & Min Requirement
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('Semester:', col1LabelX, row2Y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text('Semester 5 (2026-2027)', col1ValX, row2Y);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('Min Requirement:', col2LabelX, row2Y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(`${report.threshold || 75}% Attendance`, col2ValX, row2Y);

    // Row 3: Subject Filter & Total Enrolled
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('Subject Filter:', col1LabelX, row3Y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    const subjectFilterText = selectedSubject === 'ALL' ? 'All Enrolled Subjects' : selectedSubject;
    doc.text(subjectFilterText, col1ValX, row3Y);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('Total Enrolled:', col2LabelX, row3Y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(`${report.studentSummaries?.length || 0} Students`, col2ValX, row3Y);

    // 3. Statistical KPI Summary
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Cohort Attendance Summary', 40, 187);

    const kpiY = 197;
    const kpiWidth = (pageWidth - 80 - 30) / 4;

    const kpis = [
      { label: 'Avg Attendance', value: `${metrics.avgRate}%`, color: [16, 185, 129] },
      { label: 'Sessions Held', value: `${metrics.totalHeld}`, color: [99, 102, 241] },
      { label: 'Peak Attendance', value: `${metrics.peakRate}%`, color: [59, 130, 246] },
      { label: 'Defaulters (<75%)', value: `${metrics.defaulters}`, color: metrics.defaulters > 0 ? [239, 68, 68] : [16, 185, 129] },
    ];

    kpis.forEach((kpi, idx) => {
      const x = 40 + idx * (kpiWidth + 10);
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(x, kpiY, kpiWidth, 42, 4, 4, 'F');
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(x, kpiY, kpiWidth, 42, 4, 4, 'S');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(kpi.label, x + 10, kpiY + 16);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(kpi.color[0], kpi.color[1], kpi.color[2]);
      doc.text(kpi.value, x + 10, kpiY + 34);
    });

    // 4. Whole Students Attendance Table
    const tableData = (report.studentSummaries || []).map((st, index) => {
      let attended = st.overallAttended;
      let conducted = st.overallConducted;
      let pct = st.overallPercentage;

      if (selectedSubject !== 'ALL') {
        const sub = st.subjects?.find((s) => s.subjectCode === selectedSubject);
        attended = sub ? sub.attended : 0;
        conducted = sub ? sub.conducted : 0;
        pct = sub ? sub.percentage : 0;
      }

      const isDefaulter = pct < (report.threshold || 75);

      return [
        (index + 1).toString(),
        st.rollNumber,
        st.studentName,
        attended.toString(),
        conducted.toString(),
        `${pct}%`,
        isDefaulter ? 'DEFAULTER (<75%)' : 'ELIGIBLE (>=75%)',
      ];
    });

    autoTable(doc, {
      startY: 254,
      margin: { left: 40, right: 40 },
      head: [['#', 'Roll Number', 'Student Name', 'Attended', 'Conducted', 'Attendance %', 'Status']],
      body: tableData,
      theme: 'grid',
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontSize: 8.5,
        fontStyle: 'bold',
        halign: 'left',
      },
      styles: {
        fontSize: 8,
        textColor: [30, 41, 59],
        cellPadding: 5,
        lineColor: [226, 232, 240],
        lineWidth: 0.5,
      },
      columnStyles: {
        0: { cellWidth: 24, halign: 'center' },
        1: { cellWidth: 80, fontStyle: 'bold' },
        2: { cellWidth: 'auto' },
        3: { cellWidth: 55, halign: 'center' },
        4: { cellWidth: 55, halign: 'center' },
        5: { cellWidth: 70, halign: 'center', fontStyle: 'bold' },
        6: { cellWidth: 100, halign: 'center', fontStyle: 'bold' },
      },
      didParseCell: (data) => {
        if (data.section === 'body') {
          const rowRaw = tableData[data.row.index];
          const isDefaulter = rowRaw[6].includes('DEFAULTER');
          if (data.column.index === 6) {
            if (isDefaulter) {
              data.cell.styles.textColor = [220, 38, 38];
              data.cell.styles.fillColor = [254, 242, 242];
            } else {
              data.cell.styles.textColor = [22, 163, 74];
              data.cell.styles.fillColor = [240, 253, 244];
            }
          }
          if (data.column.index === 5 && isDefaulter) {
            data.cell.styles.textColor = [220, 38, 38];
          }
        }
      },
      didDrawPage: (data) => {
        const pageCount = (doc as any).internal.getNumberOfPages();
        doc.setFontSize(7.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(148, 163, 184);
        doc.text(
          `Autonomous Attendance Agent • Official Academic Record • Page ${data.pageNumber} of ${pageCount}`,
          40,
          doc.internal.pageSize.getHeight() - 20
        );
      },
    });

    // 5. Signature Blocks at End of Document
    const finalY = (doc as any).lastAutoTable.finalY + 40;
    const pageHeight = doc.internal.pageSize.getHeight();

    if (finalY + 60 > pageHeight) {
      doc.addPage();
    }

    const sigY = (finalY + 60 > pageHeight) ? 60 : finalY;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.75);

    const colWidth = (pageWidth - 80) / 3;

    doc.line(40, sigY + 30, 40 + colWidth - 20, sigY + 30);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('Course Faculty / Teacher', 40, sigY + 44);
    doc.setFont('helvetica', 'normal');
    doc.text('Signature & Date', 40, sigY + 54);

    doc.line(40 + colWidth, sigY + 30, 40 + colWidth * 2 - 20, sigY + 30);
    doc.setFont('helvetica', 'bold');
    doc.text('Head of Department (HOD)', 40 + colWidth, sigY + 44);
    doc.setFont('helvetica', 'normal');
    doc.text('Department Seal & Signature', 40 + colWidth, sigY + 54);

    doc.line(40 + colWidth * 2, sigY + 30, pageWidth - 40, sigY + 30);
    doc.setFont('helvetica', 'bold');
    doc.text('Dean of Academics / Principal', 40 + colWidth * 2, sigY + 44);
    doc.setFont('helvetica', 'normal');
    doc.text('Institutional Stamp', 40 + colWidth * 2, sigY + 54);

    const dateStr = new Date().toISOString().split('T')[0];
    const subjectPrefix = selectedSubject !== 'ALL' ? `${selectedSubject}_` : '';
    doc.save(`Attendance_Report_${subjectPrefix}${dateStr}.pdf`);
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-400 text-sm">Generating semester analytics report...</div>;
  }

  if (!report) {
    return <div className="p-12 text-center text-red-400 text-sm">Failed to load semester report.</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-panel p-4 sm:p-7 rounded-2xl border border-white/[0.08]">
        <div className="flex items-center space-x-3.5 sm:space-x-4">
          <button
            onClick={() => navigate('/teacher')}
            className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-400 hover:text-white transition shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="inline-flex items-center space-x-2 text-indigo-400 text-xs font-medium mb-1">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Institutional Reports</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">Semester Attendance Analytics</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              {report.totalStudents} Students Enrolled • {report.totalSessions} Total Sessions Conducted
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Subject Filter Dropdown */}
          <div className="flex items-center space-x-2 bg-slate-900 border border-white/[0.1] rounded-xl px-3 py-2 flex-1 sm:flex-initial min-w-[140px]">
            <Filter className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="bg-transparent text-xs text-white focus:outline-none cursor-pointer w-full"
            >
              <option value="ALL" className="bg-slate-900 text-white">All Subjects</option>
              {availableSubjects.map((s) => (
                <option key={s.code} value={s.code} className="bg-slate-900 text-white">
                  {s.code} - {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Automated Notification Dispatcher Button */}
          <button
            onClick={() => setNotificationModalOpen(true)}
            className="px-3.5 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-600 hover:to-rose-600 text-white text-xs font-semibold flex items-center justify-center space-x-2 shadow-sm shadow-amber-500/20 transition cursor-pointer shrink-0"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Dispatch Alerts (WhatsApp/Email)</span>
          </button>

          {/* Official PDF Export Button */}
          <button
            onClick={handleExportPDF}
            className="btn-primary px-3.5 sm:px-4 py-2 rounded-xl text-white text-xs font-medium flex items-center justify-center space-x-2 shadow-sm shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Export Official PDF</span>
          </button>
        </div>
      </div>


      {/* Analytics KPI Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="glass-card p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-white/[0.07]">
          <span className="text-xs font-medium text-slate-400">Average Attendance</span>
          <p className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1.5 sm:mt-3">{metrics.avgRate}%</p>
          <p className="text-[11px] text-slate-400 mt-1">
            {selectedSubject === 'ALL' ? 'Across all subjects' : `For ${selectedSubject}`}
          </p>
        </div>

        <div className="glass-card p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-white/[0.07]">
          <span className="text-xs font-medium text-slate-400">Sessions Conducted</span>
          <p className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1.5 sm:mt-3">{metrics.totalHeld}</p>
          <p className="text-[11px] text-slate-400 mt-1">Conducted lecture sessions</p>
        </div>

        <div className="glass-card p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-white/[0.07]">
          <span className="text-xs font-medium text-slate-400">Peak Session Rate</span>
          <p className="text-2xl sm:text-3xl font-bold tracking-tight text-emerald-400 mt-1.5 sm:mt-3">{metrics.peakRate}%</p>
          <p className="text-[11px] text-slate-400 mt-1">Highest recorded session</p>
        </div>

        <div className="glass-card p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-white/[0.07]">
          <span className="text-xs font-medium text-slate-400">At-Risk Students (&lt;75%)</span>
          <p className="text-2xl sm:text-3xl font-bold tracking-tight text-amber-400 mt-1.5 sm:mt-3">{metrics.defaulters}</p>
          <p className="text-[11px] text-slate-400 mt-1">Below required threshold</p>
        </div>
      </div>

      {/* Session-by-Session Attendance Bar Chart */}
      <div className="glass-panel p-4 sm:p-6 rounded-2xl border border-white/[0.08] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <BarChart3 className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm sm:text-base font-semibold text-white">
              {sessionViewRange === 'LAST_7' ? 'Last 7 Classes Attendance' : 'All Classes Attendance'}
            </h3>
            <span className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              Bar Graph
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="text-xs font-mono text-slate-400 hidden md:inline">Requirement: &ge; 75%</span>

            {/* View Mode Toggle: Last 7 Classes vs All Sessions */}
            <div className="flex items-center bg-slate-900 border border-white/[0.08] rounded-xl p-1 text-xs">
              <button
                type="button"
                onClick={() => setSessionViewRange('LAST_7')}
                className={`px-3 py-1 rounded-lg font-medium transition ${
                  sessionViewRange === 'LAST_7'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Last 7 Classes
              </button>
              <button
                type="button"
                onClick={() => setSessionViewRange('ALL')}
                className={`px-3 py-1 rounded-lg font-medium transition ${
                  sessionViewRange === 'ALL'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                All Sessions ({report.sessionTrends?.length || 0})
              </button>
            </div>
          </div>
        </div>

        <div className="h-64 sm:h-72 w-full pt-2 sm:pt-4">
          {filteredTrends.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={filteredTrends} margin={{ top: 15, right: 15, left: -10, bottom: 5 }}>
                <defs>
                  <linearGradient id="barGradientEligible" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.9} />
                    <stop offset="100%" stopColor="#059669" stopOpacity={0.7} />
                  </linearGradient>
                  <linearGradient id="barGradientDefaulter" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity={0.9} />
                    <stop offset="100%" stopColor="#4f46e5" stopOpacity={0.7} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
                <XAxis 
                  dataKey="session" 
                  stroke="#64748b" 
                  tick={{ fontSize: 11, fill: '#94a3b8' }} 
                  tickLine={false}
                />
                <YAxis 
                  stroke="#64748b" 
                  domain={[0, 100]} 
                  ticks={[0, 25, 50, 75, 100]} 
                  tick={{ fontSize: 11, fill: '#94a3b8' }} 
                  unit="%" 
                  tickLine={false}
                  axisLine={false}
                />
                <ReferenceLine 
                  y={75} 
                  stroke="#ef4444" 
                  strokeDasharray="4 4" 
                  strokeWidth={1.5}
                  label={{ value: '75% Cutoff', fill: '#ef4444', fontSize: 10, position: 'insideTopRight' }} 
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255, 255, 255, 0.04)' }}
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      const isEligible = data.attendanceRate >= 75;
                      return (
                        <div className="bg-slate-900 border border-white/[0.12] rounded-xl p-3 shadow-2xl space-y-1 text-xs text-white min-w-[200px]">
                          <div className="font-semibold text-slate-200 flex items-center justify-between">
                            <span>{data.session}</span>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${isEligible ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'}`}>
                              {data.attendanceRate}%
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400">{data.subjectName} ({data.subjectCode})</p>
                          <div className="pt-1.5 border-t border-white/[0.08] flex items-center justify-between text-[11px]">
                            <span className="text-slate-400">Present:</span>
                            <span className="font-medium text-emerald-400">{data.present} students</span>
                          </div>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-400">Absent / Total:</span>
                            <span className="font-medium text-slate-300">{data.absent} / {report.totalStudents}</span>
                          </div>
                          <div className="pt-1 text-[10px] text-right font-medium">
                            {isEligible ? (
                              <span className="text-emerald-400">&ge; 75% Requirement Met</span>
                            ) : (
                              <span className="text-amber-400">&lt; 75% Defaulter Warning</span>
                            )}
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar
                  dataKey="attendanceRate"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={48}
                  name="Attendance %"
                >
                  {filteredTrends.map((entry, index) => (
                    <Cell
                      key={`bar-cell-${index}`}
                      fill={entry.attendanceRate >= 75 ? 'url(#barGradientEligible)' : 'url(#barGradientDefaulter)'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-slate-500 text-xs">
              No session trend records available for this filter.
            </div>
          )}
        </div>
      </div>

      {/* Low Attendance Defaulter Directory */}
      <div className="glass-panel p-4 sm:p-6 rounded-2xl border border-white/[0.08] space-y-4">
        <div className="flex items-center space-x-2 text-amber-400">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <h3 className="text-sm sm:text-base font-semibold text-white">Student Compliance &amp; Defaulters List (&lt;75% Attendance)</h3>
        </div>

        {report.lowAttendanceStudents && report.lowAttendanceStudents.length > 0 ? (
          <div className="overflow-x-auto -mx-4 sm:mx-0 px-4 sm:px-0">
            <table className="min-w-[500px] w-full text-left text-xs">
              <thead className="bg-white/[0.02] uppercase text-slate-400 border-b border-white/[0.06] font-medium">
                <tr>
                  <th className="p-3">Student Name</th>
                  <th className="p-3">USN / Roll No</th>
                  <th className="p-3 text-center">Attended / Total</th>
                  <th className="p-3 text-right">Attendance %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {report.lowAttendanceStudents.map((st) => (
                  <tr key={st.studentId} className="hover:bg-white/[0.02] transition">
                    <td className="p-3 font-medium text-white">{st.name}</td>
                    <td className="p-3 font-mono text-slate-400">{st.rollNumber}</td>
                    <td className="p-3 text-center text-slate-300">
                      {st.attended} / {st.conducted}
                    </td>
                    <td className="p-3 text-right font-mono font-semibold text-amber-400 text-sm">
                      {st.percentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-emerald-400/80 py-4 text-center">
            ✓ All students in this class currently meet the 75% attendance threshold.
          </p>
        )}
      </div>

      <NotificationDispatcherModal
        isOpen={notificationModalOpen}
        onClose={() => setNotificationModalOpen(false)}
      />
    </div>
  );
};
