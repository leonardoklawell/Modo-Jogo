import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { downloadTextFile } from '../utils/scriptGenerator';

export type ScriptTab = 'singleBat' | 'vramMonitor' | 'ps1' | 'restore';

interface ScriptPreviewPaneProps {
  singleBatCode: string;
  vramMonitorBatCode: string;
  ps1Code: string;
  restoreBatCode: string;
  onDownloadMainBat: () => void;
  onDownloadVramMonitor: () => void;
  downloadMessage: string;
}

export function ScriptPreviewPane({
  singleBatCode,
  vramMonitorBatCode,
  ps1Code,
  restoreBatCode,
  onDownloadMainBat,
  onDownloadVramMonitor,
  downloadMessage,
}: ScriptPreviewPaneProps) {
  const [activeTab, setActiveTab] = useState<ScriptTab>('singleBat');
  const [copied, setCopied] = useState(false);

  const fileMeta = {
    singleBat: {
      filename: 'ModoJogo_RTX.bat',
      code: singleBatCode,
      bom: false,
      note: 'Arquivo único completo: pede Administrador, otimiza o Windows, abre o aplicativo configurado e restaura tudo ao fechar — sem monitoramento nem logs em disco.',
    },
    vramMonitor: {
      filename: 'Monitor_VRAM_RTX.bat',
      code: vramMonitorBatCode,
      bom: false,
      note: 'Script separado (sem Admin, sem logs): mostra ao vivo quais processos usam a VRAM da GPU e exibe um relatório ao pressionar Ctrl+C.',
    },
    ps1: {
      filename: 'ModoJogo_RTX.ps1',
      code: ps1Code,
      bom: true,
      note: 'Apenas o script PowerShell interno do Modo Jogo (caso queira revisar ou executar manualmente).',
    },
    restore: {
      filename: 'Restaurar_Windows.bat',
      code: restoreBatCode,
      bom: false,
      note: 'Opcional: botão extra de resgate caso o computador desligue ou reinicie no meio do teste.',
    },
  }[activeTab];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fileMeta.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadSingle = () => {
    downloadTextFile(fileMeta.filename, fileMeta.code, fileMeta.bom);
  };

  const lineCount = fileMeta.code.split('\r\n').length;

  return (
    <div className="overflow-hidden rounded-xl border border-[#1E2530] bg-[#12161E]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2530] bg-[#0F131A] px-3 py-2.5">
        <div className="flex items-center gap-1 overflow-x-auto">
          {(['singleBat', 'vramMonitor', 'ps1', 'restore'] as ScriptTab[]).map((tab) => {
            const label =
              tab === 'singleBat'
                ? 'ModoJogo_RTX.bat'
                : tab === 'vramMonitor'
                  ? 'Monitor_VRAM_RTX.bat'
                  : tab === 'ps1'
                    ? 'ModoJogo_RTX.ps1'
                    : 'Restaurar_Windows.bat';
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`rounded-md px-2.5 py-1.5 font-mono text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#1E293B] text-[#34D399]'
                    : 'text-[#8A99AE] hover:text-[#E2E8F0]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <span className="font-mono text-[11px] text-[#64748B] tabular-nums pr-1">
          {lineCount} linhas
        </span>
      </div>

      <div className="border-b border-[#1E2530] px-4 py-2.5 text-xs text-[#94A3B8]">
        {fileMeta.note}
      </div>

      <div className="max-h-[420px] overflow-auto bg-[#0A0D12] p-4">
        <pre className="font-mono text-[11.5px] leading-[1.6] text-[#CBD5E1] whitespace-pre">
          <code>{fileMeta.code}</code>
        </pre>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 border-t border-[#1E2530] bg-[#0F131A] p-4">
        <button
          type="button"
          onClick={onDownloadMainBat}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#10B981] px-4 text-xs font-semibold text-[#052E1E] transition-colors hover:bg-[#34D399] cursor-pointer whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Baixar ModoJogo_RTX.bat
        </button>

        <button
          type="button"
          onClick={activeTab === 'vramMonitor' ? onDownloadVramMonitor : handleDownloadSingle}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#283141] bg-[#151B25] px-3.5 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#475569] cursor-pointer whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Baixar {activeTab === 'ps1' ? '.ps1' : activeTab === 'vramMonitor' ? 'Monitor_VRAM_RTX.bat' : 'aba atual'}
        </button>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#283141] bg-[#151B25] px-3.5 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#475569] cursor-pointer whitespace-nowrap"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
              Copiado
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copiar código
            </>
          )}
        </button>

        {downloadMessage && (
          <span className="text-xs text-[#34D399]">{downloadMessage}</span>
        )}
      </div>
    </div>
  );
}
