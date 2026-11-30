import React, { useState, useRef } from 'react';
import { storage } from '../../services/storage';
import { 
  exportPropertiesToCsv, 
  downloadCsvFile, 
  parseCsvString, 
  processCsvImport, 
  getSampleCsvTemplate 
} from '../../services/csvService';
import { Property, ImportJob } from '../../types/property';
import { Download, Upload, FileText, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';

interface CsvTransferViewProps {
  properties: Property[];
  onRefreshProperties: () => void;
}

export const CsvTransferView: React.FC<CsvTransferViewProps> = ({
  properties,
  onRefreshProperties,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [csvContent, setCsvContent] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [parsedRows, setParsedRows] = useState<Array<Record<string, string>>>([]);
  const [isDryRun, setIsDryRun] = useState(true);
  const [importResult, setImportResult] = useState<ImportJob | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const handleExportAll = () => {
    const csv = exportPropertiesToCsv(properties);
    downloadCsvFile(csv, `buildsmore-portfolio-${new Date().toISOString().slice(0, 10)}.csv`);
  };

  const handleDownloadSample = () => {
    const template = getSampleCsvTemplate();
    downloadCsvFile(template, 'buildsmore-sample-template.csv');
  };

  const processFile = (file: File) => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = (e.target?.result as string) || '';
      setCsvContent(text);
      const rows = parseCsvString(text);
      setParsedRows(rows);
      setImportResult(null);
    };
    reader.readAsText(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleExecuteImport = () => {
    if (parsedRows.length === 0) return;
    setIsProcessing(true);

    setTimeout(() => {
      const job = processCsvImport(parsedRows, isDryRun);
      setImportResult(job);
      setIsProcessing(false);
      if (!isDryRun) {
        onRefreshProperties();
      }
    }, 400);
  };

  return (
    <div className="space-y-6">
      
      {/* Top Split: Export vs Import Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Export Card */}
        <div className="bg-white border border-slate-200 p-6 rounded-2xl space-y-4 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EEF3FB] text-[#163B8C] flex items-center justify-center shrink-0">
              <Download className="w-5 h-5" />
            </div>
            <h3 className="text-xl font-extrabold text-[#0D2558] tracking-tight">
              Export Portfolio to CSV
            </h3>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Generate an RFC 4180, Excel-compatible CSV export containing all {properties.length} active property records, 
            specifications, pricing, and coordinates with UTF-8 Byte Order Mark.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              onClick={handleExportAll}
              className="px-5 py-2.5 bg-[#DC1F26] hover:bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 cursor-pointer shadow-sm transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Export {properties.length} Records</span>
            </button>

            <button
              onClick={handleDownloadSample}
              className="px-4 py-2.5 bg-[#EEF3FB] border border-[#163B8C]/20 hover:bg-[#0D2558] hover:text-white text-xs font-bold text-[#0D2558] rounded-xl cursor-pointer transition-colors"
            >
              Download Sample Template
            </button>
          </div>
        </div>

        {/* Import Uploader Card */}
        <div className="bg-white border border-slate-200 p-6 rounded-2xl space-y-4 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-50 text-[#DC1F26] flex items-center justify-center shrink-0">
              <Upload className="w-5 h-5" />
            </div>
            <h3 className="text-xl font-extrabold text-[#0D2558] tracking-tight">
              Import Property Records
            </h3>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Upload CSV data files. Supports dry-run validation, duplicate detection, and schema reconciliation.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            className="hidden"
          />

          <div
            onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
              dragActive ? 'border-[#163B8C] bg-[#EEF3FB]' : 'border-slate-300 hover:border-[#163B8C] bg-[#F7F9FC]'
            }`}
          >
            <FileText className="w-8 h-8 text-[#163B8C] mx-auto mb-2" />
            <p className="text-xs text-[#0D2558] font-bold">
              {fileName ? fileName : 'Click to select CSV or drag and drop file'}
            </p>
            <span className="text-[11px] text-slate-500 font-medium mt-1 block">
              RFC 4180 or Microsoft Excel UTF-8 CSV
            </span>
          </div>
        </div>

      </div>

      {/* Parsed CSV Preview & Actions */}
      {parsedRows.length > 0 && (
        <div className="bg-white border border-slate-200 p-6 rounded-2xl space-y-6 shadow-xs">
          
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#DC1F26] block">
                File Parsed: {fileName}
              </span>
              <h4 className="text-xl font-extrabold text-[#0D2558] tracking-tight">
                Detected {parsedRows.length} Property Rows
              </h4>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isDryRun}
                  onChange={(e) => setIsDryRun(e.target.checked)}
                  className="accent-[#163B8C] w-4 h-4 rounded"
                />
                <span>Dry-Run Validation Only (No DB Writes)</span>
              </label>

              <button
                disabled={isProcessing}
                onClick={handleExecuteImport}
                className="px-5 py-2.5 bg-[#0D2558] hover:bg-[#163B8C] text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 cursor-pointer disabled:opacity-50 shadow-sm transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
                <span>{isProcessing ? 'Processing...' : (isDryRun ? 'Run Dry-Run Analysis' : 'Import to Central Database')}</span>
              </button>
            </div>
          </div>

          {/* Sample Rows Table Preview */}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F7F9FC] border-b border-slate-200 text-slate-500 uppercase text-[10px] font-bold tracking-wider">
                  <th className="py-2.5 px-3.5">Title</th>
                  <th className="py-2.5 px-3.5">Price</th>
                  <th className="py-2.5 px-3.5">Category</th>
                  <th className="py-2.5 px-3.5">City</th>
                  <th className="py-2.5 px-3.5">Beds</th>
                  <th className="py-2.5 px-3.5">Area</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {parsedRows.slice(0, 5).map((r, i) => (
                  <tr key={i} className="hover:bg-[#F7F9FC] transition-colors">
                    <td className="py-2.5 px-3.5 text-[#0D2558] font-bold text-sm">{r['title'] || r['name'] || '—'}</td>
                    <td className="py-2.5 px-3.5 text-[#DC1F26] font-bold tabular-nums">{r['price'] || '—'}</td>
                    <td className="py-2.5 px-3.5">{r['category'] || 'Residential'}</td>
                    <td className="py-2.5 px-3.5">{r['city'] || '—'}</td>
                    <td className="py-2.5 px-3.5">{r['bedrooms'] || '—'}</td>
                    <td className="py-2.5 px-3.5">{r['interiorareasqft'] || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {parsedRows.length > 5 && (
            <p className="text-[11px] text-slate-500 font-medium text-right">
              + {parsedRows.length - 5} more rows parsed
            </p>
          )}

        </div>
      )}

      {/* Import Execution Results */}
      {importResult && (
        <div className="bg-white border border-slate-200 p-6 rounded-2xl space-y-4 shadow-xs">
          <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
            <h4 className="text-lg font-extrabold text-[#0D2558] tracking-tight">
              {importResult.isDryRun ? 'CSV Dry-Run Validation Summary' : 'CSV Import Execution Complete'}
            </h4>
            <span className="text-xs font-bold px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full">
              Status: {importResult.status}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
            <div className="p-3.5 bg-[#F7F9FC] rounded-xl border border-slate-200">
              <span className="text-[10px] font-bold text-slate-500 uppercase block">Total Rows</span>
              <span className="text-xl font-extrabold text-[#0D2558] tabular-nums">{importResult.totalRecords}</span>
            </div>
            <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-200">
              <span className="text-[10px] font-bold text-emerald-700 uppercase block">New Properties</span>
              <span className="text-xl font-extrabold text-emerald-700 tabular-nums">+{importResult.newRecords}</span>
            </div>
            <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-200">
              <span className="text-[10px] font-bold text-amber-700 uppercase block">Existing Updates</span>
              <span className="text-xl font-extrabold text-amber-700 tabular-nums">~{importResult.updatedRecords}</span>
            </div>
            <div className="p-3.5 bg-red-50 rounded-xl border border-red-200">
              <span className="text-[10px] font-bold text-[#DC1F26] uppercase block">Errors / Invalid</span>
              <span className="text-xl font-extrabold text-[#DC1F26] tabular-nums">{importResult.failedRecords}</span>
            </div>
          </div>

          <p className="text-xs font-medium text-slate-700 bg-[#F7F9FC] p-3.5 rounded-xl border border-slate-200">
            {importResult.reportSummary}
          </p>
        </div>
      )}

    </div>
  );
};
