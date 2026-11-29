import { jsPDF } from 'jspdf';
import { MedicalApplication } from '../types';
import { formatDoctorName, formatDisplayDate } from '../utils/formatters';

export const getDefaultApplicationLetterText = (app: Partial<MedicalApplication>): string => {
  return `I, ${app.studentName || '[Student Name]'}, bearing Registration Number ${app.registrationNumber || '[Reg No]'}, student of ${app.programme || '[Programme]'}, Semester ${app.semester || '1'}, request medical leave from ${app.medicalStartDate || '[Start Date]'} to ${app.medicalEndDate || '[End Date]'} due to ${app.diseaseName || '[Disease]'}.\n\nI was treated/consulted by ${formatDoctorName(app.doctorName || '[Doctor Name]')} at ${app.hospitalName || '[Hospital Name]'}.\n\nI request you to kindly consider my medical leave for the above-mentioned period.`;
};

export const generateMedicalLeavePDF = (app: MedicalApplication): jsPDF => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 18;
  const contentWidth = pageWidth - (margin * 2);

  // --- HEADER SECTION ---
  // Top Header Banner (DAV University Deep Navy & Gold Accent)
  doc.setFillColor(11, 37, 69); // #0B2545 Deep Navy
  doc.rect(0, 0, pageWidth, 24, 'F');
  
  doc.setFillColor(217, 119, 6); // #D97706 Gold
  doc.rect(0, 24, pageWidth, 2, 'F');

  // University Header Text
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('DAV UNIVERSITY', pageWidth / 2, 11, { align: 'center' });
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Jalandhar - Pathankot National Highway (NH-44), Sarmastpur, Jalandhar, Punjab 144012', pageWidth / 2, 16.5, { align: 'center' });
  doc.setFontSize(7.5);
  doc.text('OFFICE OF ACADEMIC AFFAIRS • OFFICIAL MEDICAL LEAVE SANCTION RECORD', pageWidth / 2, 21, { align: 'center' });

  // Reset text color to default dark slate
  doc.setTextColor(15, 23, 42); // #0F172A

  // --- DOCUMENT REF & DATE ---
  let yPos = 35;
  const formattedAppDate = new Date(app.createdAt || Date.now()).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Ref No: DAVU/MED/${app.registrationNumber}/${new Date().getFullYear()}`, margin, yPos);
  doc.text(`Date: ${formattedAppDate}`, pageWidth - margin, yPos, { align: 'right' });

  yPos += 10;

  // --- ADDRESS BLOCK ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('To', margin, yPos);
  yPos += 5;
  doc.text('The Academic Affairs & Faculty Dean', margin, yPos);
  yPos += 5;
  doc.text('DAV University, Jalandhar', margin, yPos);
  yPos += 8;

  // --- SUBJECT LINE ---
  doc.setFillColor(241, 245, 249); // Soft slate highlight #F1F5F9
  doc.roundedRect(margin, yPos - 3.5, contentWidth, 8.5, 1, 1, 'F');
  
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(11, 37, 69);
  doc.text(`Subject: Application for Medical Leave Approval (Reg No: ${app.registrationNumber})`, margin + 4, yPos + 2.5);

  doc.setTextColor(15, 23, 42);
  yPos += 13;

  // --- SALUTATION ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Respected Sir/Madam,', margin, yPos);
  yPos += 7;

  // --- BODY PARAGRAPHS ---
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  
  if (app.applicationLetter && app.applicationLetter.trim()) {
    const paragraphs = app.applicationLetter.trim().split('\n\n');
    paragraphs.forEach((p) => {
      const lines = doc.splitTextToSize(p.trim(), contentWidth);
      doc.text(lines, margin, yPos);
      yPos += (lines.length * 4.8) + 3;
    });
    yPos += 2;
  } else {
    const bodyText1 = `I, ${app.studentName}, bearing Registration Number ${app.registrationNumber}, student of ${app.programme}, Semester ${app.semester}, request medical leave from ${app.medicalStartDate} to ${app.medicalEndDate} due to ${app.diseaseName}.`;
    
    const lines1 = doc.splitTextToSize(bodyText1, contentWidth);
    doc.text(lines1, margin, yPos);
    yPos += (lines1.length * 5) + 3;

    const bodyText2 = `I was treated/consulted by ${formatDoctorName(app.doctorName)} at ${app.hospitalName}.`;
    const lines2 = doc.splitTextToSize(bodyText2, contentWidth);
    doc.text(lines2, margin, yPos);
    yPos += (lines2.length * 5) + 3;

    const bodyText3 = `I request you to kindly consider and sanction my medical leave for the above-mentioned period.`;
    doc.text(bodyText3, margin, yPos);
    yPos += 7;
  }

  // --- SINCERELY SECTION ---
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Yours sincerely,', margin, yPos);
  yPos += 5;

  doc.setFont('helvetica', 'bold');
  doc.text(`${app.studentName}`, margin, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(` • Reg No: ${app.registrationNumber} • Programme: ${app.programme} • Sem: ${app.semester}`, margin + 28, yPos);
  yPos += 9;

  // --- SUMMARY BOX FOR UNIVERSITY OFFICE USE ---
  const isDeanApproved = app.deanApproval?.decision === 'approved' || app.status === 'dean_approved';
  const approvedDatesList = app.deanApproval?.approvedDates || app.approvedDates || [];
  const approvedCount = approvedDatesList.length > 0 ? approvedDatesList.length : (app.deanApproval?.totalDaysApproved || 0);

  doc.setDrawColor(203, 213, 225); // #CBD5E1 border
  doc.setFillColor(250, 250, 250);
  doc.roundedRect(margin, yPos, contentWidth, 32, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(11, 37, 69);
  doc.text('SUMMARY OF APPLICATION & MEDICAL DETAILS', margin + 5, yPos + 6);

  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  
  // Column 1
  doc.setFont('helvetica', 'bold'); doc.text('Student Name:', margin + 5, yPos + 12);
  doc.setFont('helvetica', 'normal'); doc.text(app.studentName, margin + 30, yPos + 12);

  doc.setFont('helvetica', 'bold'); doc.text('Reg. Number:', margin + 5, yPos + 17);
  doc.setFont('helvetica', 'normal'); doc.text(app.registrationNumber, margin + 30, yPos + 17);

  doc.setFont('helvetica', 'bold'); doc.text('Leave Window:', margin + 5, yPos + 22);
  doc.setFont('helvetica', 'normal'); doc.text(`${app.medicalStartDate} to ${app.medicalEndDate}`, margin + 30, yPos + 22);

  doc.setFont('helvetica', 'bold'); doc.text('Ailment/Disease:', margin + 5, yPos + 27);
  doc.setFont('helvetica', 'normal'); doc.text(app.diseaseName, margin + 30, yPos + 27);

  // Column 2
  const col2X = margin + 92;
  doc.setFont('helvetica', 'bold'); doc.text('Doctor Name:', col2X, yPos + 12);
  doc.setFont('helvetica', 'normal'); doc.text(formatDoctorName(app.doctorName), col2X + 26, yPos + 12);

  doc.setFont('helvetica', 'bold'); doc.text('Hospital/Clinic:', col2X, yPos + 17);
  doc.setFont('helvetica', 'normal'); doc.text(app.hospitalName, col2X + 26, yPos + 17);

  doc.setFont('helvetica', 'bold'); doc.text('HOD Review:', col2X, yPos + 22);
  const hodStatusText = app.hodApproval?.decision === 'approved' 
    ? `Verified (${app.hodApproval?.approvedByName || 'HOD'})`
    : app.hodApproval?.decision === 'rejected'
      ? 'Rejected by HOD'
      : 'Pending HOD';
  doc.setFont('helvetica', 'normal'); doc.text(hodStatusText, col2X + 26, yPos + 22);

  doc.setFont('helvetica', 'bold'); doc.text('Dean Status:', col2X, yPos + 27);
  doc.setFont('helvetica', 'normal'); 
  doc.text(
    isDeanApproved ? `Approved (${approvedCount} Days Sanctioned)` : (app.status === 'dean_rejected' ? 'Rejected by Dean' : 'Pending Dean Review'), 
    col2X + 26, 
    yPos + 27
  );

  yPos += 37;

  // --- DEDICATED OFFICIAL DEAN APPROVAL & SANCTIONED DATES SECTION ---
  if (isDeanApproved) {
    const formattedDatesText = approvedDatesList.length > 0
      ? approvedDatesList.map(d => formatDisplayDate(d)).join(', ')
      : `${app.medicalStartDate} to ${app.medicalEndDate}`;

    // Emerald Sanction Box
    doc.setDrawColor(16, 185, 129); // emerald-500
    doc.setFillColor(236, 253, 245); // emerald-50
    
    // Calculate required height based on dates text wrapping
    doc.setFontSize(8);
    const dateLines = doc.splitTextToSize(`Days Selected & Approved by Dean: ${formattedDatesText}`, contentWidth - 10);
    const sanctionBoxHeight = 22 + (dateLines.length * 4);

    doc.roundedRect(margin, yPos, contentWidth, sanctionBoxHeight, 2, 2, 'FD');

    const isSpecialCaseApp = Boolean(app.isSpecialCase || app.deanApproval?.isSpecialCase);

    // Header Inside Sanction Box
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(isSpecialCaseApp ? 88 : 6, isSpecialCaseApp ? 28 : 95, isSpecialCaseApp ? 135 : 70);
    const sanctionTitle = isSpecialCaseApp 
      ? 'OFFICIAL SPECIAL CASE SANCTION (DEAN DISCRETIONARY APPROVAL)' 
      : 'OFFICIAL SANCTION & DAYS APPROVED BY DEAN';
    doc.text(sanctionTitle, margin + 5, yPos + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(isSpecialCaseApp ? 107 : 4, isSpecialCaseApp ? 33 : 120, isSpecialCaseApp ? 168 : 87);
    const sanctionCountBadge = isSpecialCaseApp 
      ? `Special Case: ${approvedCount} Days Granted by Dean Discretion`
      : `Total: ${approvedCount} of 15 Max Semester Days Granted`;
    doc.text(sanctionCountBadge, pageWidth - margin - 5, yPos + 6, { align: 'right' });

    // Authority info
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    const deanNameStr = app.deanApproval?.approvedByName || 'Faculty Dean';
    const deanCatStr = app.assignedDeanCategoryName || app.deanCategory || 'Dean Authority';
    const approvalDateStr = app.deanApproval?.approvedAt 
      ? new Date(app.deanApproval.approvedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      : formattedAppDate;
    
    doc.text(`Sanctioning Dean: ${deanNameStr} (${deanCatStr}) • Approved On: ${approvalDateStr}`, margin + 5, yPos + 12);

    // List of Selected & Approved Days
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(6, 95, 70);
    doc.text(dateLines, margin + 5, yPos + 18);

    if (app.deanApproval?.reason) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`Dean Remarks: "${app.deanApproval.reason}"`, margin + 5, yPos + 18 + (dateLines.length * 4));
    }

    yPos += sanctionBoxHeight + 6;
  }

  // --- INSTRUCTION / OFFICIAL NOTE ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(180, 83, 9); // Amber text
  
  if (isDeanApproved) {
    doc.text('OFFICIAL ATTENDANCE RECORD INSTRUCTION:', margin, yPos);
    yPos += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const instText = `This medical leave sanction letter constitutes official university authorization for ${approvedCount} medical leave day(s) for Semester ${app.semester || '1'}. Present this signed certificate to the Department Attendance Coordinator for official attendance record adjustment.`;
    const instLines = doc.splitTextToSize(instText, contentWidth);
    doc.text(instLines, margin, yPos);
    yPos += (instLines.length * 3.8) + 8;
  } else {
    doc.text('IMPORTANT INSTRUCTION FOR PHYSICAL SUBMISSION:', margin, yPos);
    yPos += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const instText = 'Student must print this signed application and physically submit it along with original medical certificate / doctor prescription to the DAV University Academic Office for offline verification & approval.';
    const instLines = doc.splitTextToSize(instText, contentWidth);
    doc.text(instLines, margin, yPos);
    yPos += (instLines.length * 3.8) + 8;
  }

  // --- SIGNATURE BOXES ---
  // Ensure signature line stays within bottom safe zone
  if (yPos > 255) {
    yPos = 255;
  }

  doc.setLineWidth(0.3);
  doc.setDrawColor(148, 163, 184);

  // Student Sign Box
  doc.line(margin, yPos, margin + 45, yPos);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text("Student's Signature", margin + 6, yPos + 4);

  // Dean / Office Sign Box
  doc.line(pageWidth - margin - 55, yPos, pageWidth - margin, yPos);
  const signLabel = isDeanApproved ? "Dean / Academic Office Sanction & Seal" : "Academic Office Stamp & Sign";
  doc.text(signLabel, pageWidth - margin - 52, yPos + 4);

  // Page Footer
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text('Official Digital Academic Record • DAV University Medical Leave Portal • Generated from Secure System', pageWidth / 2, 287, { align: 'center' });

  return doc;
};

export const downloadMedicalLeavePDF = (app: MedicalApplication): void => {
  const doc = generateMedicalLeavePDF(app);
  doc.save(`DAVU_Medical_Leave_${app.registrationNumber}_${app.medicalStartDate}.pdf`);
};

export const printMedicalLeavePDF = (app: MedicalApplication): void => {
  const doc = generateMedicalLeavePDF(app);
  const blob = doc.output('blob');
  const blobUrl = URL.createObjectURL(blob);
  const printWindow = window.open(blobUrl, '_blank');
  if (printWindow) {
    printWindow.focus();
  }
};
