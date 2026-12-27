import React, { useState } from 'react';
import {
  FileCode2,
  Copy,
  Check,
  Download,
  FolderTree,
  ExternalLink,
  Layers,
  Sparkles,
} from 'lucide-react';
import { ANDROID_PROJECT_FILES, AndroidSourceFile } from '../data/androidFiles';

export const AndroidCodeViewer: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<AndroidSourceFile>(ANDROID_PROJECT_FILES[0]);
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(selectedFile.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadFile = () => {
    const blob = new Blob([selectedFile.code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = selectedFile.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadAll = () => {
    // Downloads all files as combined export or file by file
    const combined = ANDROID_PROJECT_FILES.map(
      (f) => `// ==========================================\n// File: ${f.path}\n// ==========================================\n\n${f.code}\n\n`
    ).join('\n');

    const blob = new Blob([combined], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'NetFinder-Android-Kotlin-Project-Complete.kt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col h-[740px]">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between px-6 py-4 bg-slate-950/80 border-b border-slate-800 gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              Android Studio Project Code
              <span className="text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-800 px-2 py-0.5 rounded-full font-mono">
                Kotlin + Jetpack Compose
              </span>
            </h3>
            <p className="text-xs text-slate-400">
              Clean architecture: TelephonyManager, FusedLocation & Firebase Firestore
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy File</span>
              </>
            )}
          </button>
          <button
            onClick={handleDownloadFile}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save .kt</span>
          </button>
          <button
            onClick={handleDownloadAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-md shadow-indigo-600/25 transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export All Source</span>
          </button>
        </div>
      </div>

      {/* Main split view */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left File Tree Sidebar */}
        <div className="w-64 border-r border-slate-800 bg-slate-950/40 p-3 overflow-y-auto space-y-1 text-xs">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 py-2 flex items-center gap-2">
            <FolderTree className="w-3.5 h-3.5" />
            <span>Project Explorer</span>
          </div>

          {ANDROID_PROJECT_FILES.map((file) => {
            const isSelected = selectedFile.path === file.path;
            return (
              <button
                key={file.path}
                onClick={() => setSelectedFile(file)}
                className={`w-full text-left px-3 py-2 rounded-xl transition-all flex items-center gap-2.5 font-mono ${
                  isSelected
                    ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 font-semibold'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`}
              >
                <FileCode2 className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-indigo-400' : 'text-slate-500'}`} />
                <span className="truncate">{file.name}</span>
              </button>
            );
          })}

          <div className="mt-4 p-3 bg-indigo-950/40 rounded-2xl border border-indigo-500/30 text-[11px] text-slate-300 space-y-1.5">
            <div className="font-bold text-indigo-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span>GitHub Actions CI/CD</span>
            </div>
            <p className="text-[10px] text-slate-400 leading-normal">
              Push to GitHub triggers <code className="text-indigo-300">.github/workflows/build-apk.yml</code> automatically assembling <code className="text-emerald-400">app-debug.apk</code>.
            </p>
          </div>

          <div className="mt-2 p-3 bg-slate-900/80 rounded-2xl border border-slate-800 text-[11px] text-slate-400 space-y-1.5">
            <div className="font-bold text-slate-200 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>Android Studio Ready</span>
            </div>
            <p className="text-[10px] text-slate-400 leading-normal">
              Target SDK 35, Jetpack Compose Material 3 BOM, FusedLocationProviderClient, and TelephonyManager.
            </p>
          </div>
        </div>

        {/* Right Code Display */}
        <div className="flex-1 flex flex-col bg-slate-950 overflow-hidden">
          {/* File path breadcrumb */}
          <div className="px-5 py-2.5 bg-slate-900/60 border-b border-slate-800/80 text-xs font-mono text-slate-400 flex items-center justify-between">
            <span className="text-slate-300">{selectedFile.path}</span>
            <span className="uppercase text-[10px] bg-slate-800 px-2 py-0.5 rounded text-slate-400 font-bold">
              {selectedFile.language}
            </span>
          </div>

          {/* Preformatted Code Content */}
          <div className="flex-1 p-5 overflow-auto font-mono text-xs text-slate-200 leading-relaxed selection:bg-indigo-600 selection:text-white">
            <pre>{selectedFile.code}</pre>
          </div>
        </div>
      </div>
    </div>
  );
};
