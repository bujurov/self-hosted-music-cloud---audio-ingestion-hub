import { Check, Copy, Download, FileDown } from 'lucide-react';

interface ExtensionCodePanelProps {
  activeTab: 'simulator' | 'guide' | 'code'; codeFiles: Record<string, string>; selectedFile: string; copiedCode: boolean;
  onSelectFile: (filename: string) => void; onCopyCode: (text: string) => void;
  onDownloadFile: (filename: string, content: string) => void; onDownloadAll: () => void;
}
export function ExtensionCodePanel({ activeTab, codeFiles, selectedFile, copiedCode, onSelectFile, onCopyCode, onDownloadFile, onDownloadAll }: ExtensionCodePanelProps) {
  return (
    <>
      {/* Tab 2: Extension Code Files */}
      {activeTab === 'code' && (
        <div className="bg-[#18181b] rounded-xl border border-[#27272a] overflow-hidden space-y-0">
          {/* File Tab Strip & Actions */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 p-3 bg-[#09090b] border-b border-[#27272a]">
            <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              {Object.keys(codeFiles).map((filename) => (
                <button
                  key={filename}
                  onClick={() => onSelectFile(filename)}
                  className={`px-3 py-1.5 rounded text-xs font-mono transition-colors whitespace-nowrap ${
                    selectedFile === filename
                      ? 'bg-[#18181b] text-[#f27d26] font-bold border border-[#f27d26]/40'
                      : 'text-[#a1a1aa] hover:text-[#fafafa]'
                  }`}
                >
                  {filename}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-auto">
              <button
                onClick={() => onCopyCode(codeFiles[selectedFile] || '')}
                className="px-2.5 py-1.5 rounded bg-[#18181b] hover:bg-[#27272a] text-[#a1a1aa] hover:text-[#fafafa] text-xs font-mono flex items-center gap-1.5 border border-[#27272a] transition-colors"
                title="Скопировать код текущего файла в буфер обмена"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode ? 'Скопировано!' : 'Копировать'}</span>
              </button>

              <button
                onClick={() => onDownloadFile(selectedFile, codeFiles[selectedFile] || '')}
                className="px-2.5 py-1.5 rounded bg-[#18181b] hover:bg-[#27272a] text-[#a1a1aa] hover:text-[#fafafa] text-xs font-mono flex items-center gap-1.5 border border-[#27272a] transition-colors"
                title="Скачать данный файл отдельно"
              >
                <FileDown className="w-3.5 h-3.5 text-[#f27d26]" />
                <span>Скачать {selectedFile}</span>
              </button>

              <button
                onClick={onDownloadAll}
                className="px-2.5 py-1.5 rounded bg-[#f27d26]/10 hover:bg-[#f27d26]/20 text-[#f27d26] text-xs font-mono flex items-center gap-1.5 border border-[#f27d26]/30 transition-colors"
                title="Скачать все файлы по очереди без архивации"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Все файлы</span>
              </button>
            </div>
          </div>

          <div className="p-4 bg-[#09090b] overflow-x-auto max-h-[460px] font-mono text-xs text-[#a1a1aa] leading-relaxed">
            <pre>{codeFiles[selectedFile] || '// Загрузка содержимого файла...'}</pre>
          </div>
        </div>
      )}

    </>
  );
}
