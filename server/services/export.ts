import { createObjectCsvStringifier } from 'csv-writer';
import * as XLSX from 'xlsx';
import PDFDocument from 'pdfkit';
import { Response } from 'express';

export interface ExportColumn {
  id: string;
  title: string;
  format?: (value: any) => string;
}

export interface ExportOptions {
  filename: string;
  columns: ExportColumn[];
  data: any[];
  title?: string;
}

/**
 * Export data to CSV format - streams directly to response without temp files
 */
export async function exportToCSV(options: ExportOptions, res: Response): Promise<void> {
  const { filename, columns, data } = options;

  // Format data for CSV
  const formattedData = data.map(row => {
    const formatted: any = {};
    columns.forEach(col => {
      const value = row[col.id];
      formatted[col.id] = col.format ? col.format(value) : value ?? '';
    });
    return formatted;
  });

  // Create CSV stringifier (no file I/O)
  const csvStringifier = createObjectCsvStringifier({
    header: columns.map(col => ({ id: col.id, title: col.title }))
  });

  // Generate CSV string
  const headerString = csvStringifier.getHeaderString();
  const recordsString = csvStringifier.stringifyRecords(formattedData);
  const csvContent = headerString + recordsString;

  // Send directly to response
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
  res.send(csvContent);
}

/**
 * Export data to Excel format - streams directly to response
 */
export function exportToExcel(options: ExportOptions, res: Response): void {
  const { filename, columns, data } = options;

  // Format data for Excel
  const formattedData = data.map(row => {
    const formatted: any = {};
    columns.forEach(col => {
      const value = row[col.id];
      formatted[col.title] = col.format ? col.format(value) : value ?? '';
    });
    return formatted;
  });

  // Create worksheet
  const ws = XLSX.utils.json_to_sheet(formattedData);
  
  // Auto-size columns
  const colWidths = columns.map(col => {
    const maxLength = Math.max(
      col.title.length,
      ...data.map(row => {
        const value = row[col.id];
        const formatted = col.format ? col.format(value) : value;
        return String(formatted ?? '').length;
      })
    );
    return { wch: Math.min(maxLength + 2, 50) };
  });
  ws['!cols'] = colWidths;

  // Create workbook
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');

  // Generate buffer and stream directly to response
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}.xlsx"`);
  res.send(buffer);
}

/**
 * Export data to PDF format - streams directly to response
 */
export function exportToPDF(options: ExportOptions, res: Response): void {
  const { filename, columns, data, title } = options;

  const doc = new PDFDocument({ margin: 50, size: 'A4', layout: 'landscape' });
  
  // Set response headers
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}.pdf"`);
  
  // Pipe directly to response (no file I/O)
  doc.pipe(res);

  // Add title
  if (title) {
    doc.fontSize(18).font('Helvetica-Bold').text(title, { align: 'center' });
    doc.moveDown();
  }

  // Add timestamp
  doc.fontSize(10).font('Helvetica').text(`Generated: ${new Date().toLocaleString()}`, { align: 'right' });
  doc.moveDown();

  // Table configuration
  const tableTop = doc.y;
  const itemHeight = 20;
  const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const columnWidth = pageWidth / columns.length;

  // Draw header
  doc.fontSize(10).font('Helvetica-Bold');
  columns.forEach((col, i) => {
    doc.text(
      col.title,
      doc.page.margins.left + i * columnWidth,
      tableTop,
      { width: columnWidth, align: 'left' }
    );
  });

  // Draw header line
  doc.moveTo(doc.page.margins.left, tableTop + 15)
    .lineTo(doc.page.width - doc.page.margins.right, tableTop + 15)
    .stroke();

  // Draw data rows
  doc.fontSize(9).font('Helvetica');
  let yPosition = tableTop + itemHeight;

  data.forEach((row, rowIndex) => {
    // Check if we need a new page
    if (yPosition > doc.page.height - doc.page.margins.bottom - 50) {
      doc.addPage();
      yPosition = doc.page.margins.top;
      
      // Redraw header on new page
      doc.fontSize(10).font('Helvetica-Bold');
      columns.forEach((col, i) => {
        doc.text(
          col.title,
          doc.page.margins.left + i * columnWidth,
          yPosition,
          { width: columnWidth, align: 'left' }
        );
      });
      doc.moveTo(doc.page.margins.left, yPosition + 15)
        .lineTo(doc.page.width - doc.page.margins.right, yPosition + 15)
        .stroke();
      yPosition += itemHeight;
      doc.fontSize(9).font('Helvetica');
    }

    // Draw row data
    columns.forEach((col, i) => {
      const value = row[col.id];
      const formatted = col.format ? col.format(value) : value ?? '';
      doc.text(
        String(formatted),
        doc.page.margins.left + i * columnWidth,
        yPosition,
        { width: columnWidth - 5, align: 'left', ellipsis: true }
      );
    });

    yPosition += itemHeight;

    // Draw row separator (every 5 rows)
    if ((rowIndex + 1) % 5 === 0) {
      doc.moveTo(doc.page.margins.left, yPosition - 5)
        .lineTo(doc.page.width - doc.page.margins.right, yPosition - 5)
        .stroke('#eeeeee');
    }
  });

  // Add footer
  const totalPages = doc.bufferedPageRange().count;
  for (let i = 0; i < totalPages; i++) {
    doc.switchToPage(i);
    doc.fontSize(8).text(
      `Page ${i + 1} of ${totalPages}`,
      doc.page.margins.left,
      doc.page.height - doc.page.margins.bottom + 10,
      { align: 'center' }
    );
  }

  doc.end();
}
