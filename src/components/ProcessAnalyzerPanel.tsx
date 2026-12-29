import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CRITICAL_SYSTEM_PROCESSES,
  GameModeConfig,
  REFINEMENT_QUESTIONS,
} from '../data/optimizationData';
import {
  PROCESS_RESOURCE_LABELS,
  ParsedProcess,
  ProcessResource,
  normalizeDesktopProcesses,
  parseProcessText,
} from '../utils/processParser';
import {
  generateDiagnosticCommand,
  generateFolderScanCommand,
  sanitizeProcessName,
} from '../utils/scriptGenerator';

interface ProcessAnalyzerPanelProps {
  config: GameModeConfig;
  onAddCustomProcess: (name: string, mode: 'close' | 'suspend') => void;
  onRemoveCustomProcess: (name: string, mode: 'close' | 'suspend') => void;
}

type ResourceFilter = 'all' | ProcessResource;

export function ProcessAnalyzerPanel({
  config,
  onAddCustomProcess,
  onRemoveCustomProcess,
}: ProcessAnalyzerPanelProps) {
  const [rawText, setRawText] = useState('');
  const [parsed, setParsed] = useState<ParsedProcess[]>([]);
  const [parseFeedback, setParseFeedback] = useState('');
  const [scanning, setScanning] = useState(false);
  const [filter, setFilter] = useState<ResourceFilter>('all');
  const [query, setQuery] = useState('');
  const [showFallback, setShowFallback] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [customMode, setCustomMode] = useState<'close' | 'suspend'>('close');
  const [copiedCmd, setCopiedCmd] = useState<'proc' | 'folder' | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const isDesktopApp =
    typeof window !== 'undefined' && Boolean(window.modoJogoDesktop?.isDesktop);

  const diagCmd = generateDiagnosticCommand();
  const folderCmd = generateFolderScanCommand(config.gameFolder);

  const closeLower = useMemo(
    () => new Set(config.customCloseProcesses.map((p) => p.toLowerCase())),
    [config.customCloseProcesses]
  );
  const suspendLower = useMemo(
    () => new Set(config.customSuspendProcesses.map((p) => p.toLowerCase())),
    [config.customSuspendProcesses]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return parsed.filter((proc) => {
      if (filter !== 'all' && !proc.categories.includes(filter)) return false;
      if (!q) return true;
      return proc.name.toLowerCase().includes(q);
    });
  }, [parsed, filter, query]);

  const handleCaptureLive = async () => {
    if (!window.modoJogoDesktop?.scanProcesses) {
      setShowFallback(true);
      setParseFeedback(
        'A captura direta com um clique funciona no executável Modo-Jogo-RTX.exe. No navegador, use o comando abaixo e cole o resultado.'
      );
      return;
    }

    setScanning(true);
    setParseFeedback('Lendo VRAM, RAM, CPU e Disco dos processos ativos...');
    try {
      const result = await window.modoJogoDesktop.scanProcesses();
      if (!result.ok) {
        setParseFeedback(
          result.error || 'Não foi possível capturar os processos agora.'
        );
        return;
      }
      const list = normalizeDesktopProcesses(result.processes);
      setParsed(list);
      setParseFeedback(
        `${list.length} processo(s) capturado(s) ao vivo (VRAM, RAM, CPU e Disco em MB/s). Marque os que deseja fechar ou pausar.`
      );
    } catch {
      setParseFeedback('Erro ao comunicar com o leitor de processos do Windows.');
    } finally {
      setScanning(false);
    }
  };

  const handleCopyCommand = async (cmd: string, kind: 'proc' | 'folder') => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(kind);
      setTimeout(() => setCopiedCmd(null), 1800);
    } catch {
      setParseFeedback(
        'Não foi possível copiar automaticamente. Selecione o texto do comando.'
      );
    }
  };

  const handleAnalyze = (textOverride?: string) => {
    const source = textOverride ?? rawText;
    if (!source.trim()) {
      setParsed([]);
      setParseFeedback(
        'Cole o resultado do comando, uma lista CSV/TXT ou use a captura direta no .exe.'
      );
      return;
    }
    const items = parseProcessText(source);
    setParsed(items);
    if (items.length === 0) {
      setParseFeedback(
        'Não foi possível identificar nomes de processos no texto colado.'
      );
    } else {
      setParseFeedback(
        `${items.length} processo(s) classificado(s) localmente (VRAM, RAM, CPU e Disco).`
      );
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      setRawText(content);
      handleAnalyze(content);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleToggleProcess = (proc: ParsedProcess) => {
    if (proc.isCritical) return;
    const key = proc.name.toLowerCase();
    const inClose = closeLower.has(key);
    const inSuspend = suspendLower.has(key);
    if (inClose) {
      onRemoveCustomProcess(proc.name, 'close');
    } else if (inSuspend) {
      onRemoveCustomProcess(proc.name, 'suspend');
    } else {
      const defaultMode: 'close' | 'suspend' =
        proc.categories.includes('vram') ? 'close' : 'suspend';
      onAddCustomProcess(proc.name, defaultMode);
    }
  };

  const handleSelectSafe = () => {
    for (const proc of filtered) {
      if (proc.safety !== 'seguro') continue;
      const key = proc.name.toLowerCase();
      if (!closeLower.has(key) && !suspendLower.has(key)) {
        const mode: 'close' | 'suspend' =
          proc.categories.includes('vram') ? 'close' : 'suspend';
        onAddCustomProcess(proc.name, mode);
      }
    }
  };

  const handleClearListed = () => {
    for (const proc of filtered) {
      const key = proc.name.toLowerCase();
      if (closeLower.has(key)) onRemoveCustomProcess(proc.name, 'close');
      if (suspendLower.has(key)) onRemoveCustomProcess(proc.name, 'suspend');
    }
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeProcessName(customInput);
    if (!clean) return;
    if (CRITICAL_SYSTEM_PROCESSES.has(clean.toLowerCase())) {
      setParseFeedback(
        `"${clean}" é protegido pelo Windows e não pode ser adicionado.`
      );
      return;
    }
    onAddCustomProcess(clean, customMode);
    setCustomInput('');
    setParseFeedback(
      `"${clean}" adicionado na lista para ${customMode === 'close' ? 'fechar' : 'pausar'}.`
    );
  };

  const formatMetrics = (proc: ParsedProcess) => {
    const parts: string[] = [];
    if (proc.vramMb > 0) parts.push(`VRAM ${proc.vramMb.toFixed(0)} MB`);
    parts.push(`RAM ${proc.ramMb.toFixed(0)} MB`);
    if (proc.cpuPct > 0) parts.push(`CPU ${proc.cpuPct.toFixed(1)}%`);
    if (proc.diskMbSec > 0) {
      parts.push(`Disco ${proc.diskMbSec.toFixed(2)} MB/s`);
    } else {
      parts.push(`Disco 0.00 MB/s`);
    }
    return parts.join(' · ');
  };

  return (
    <section id="meu-pc" className="scroll-mt-24 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-[#F1F5F9]">
            Processos do seu PC (VRAM, RAM, CPU e Disco)
          </h2>
          <p className="text-sm text-[#94A3B8]">
            Capture os 40 processos que mais consomem recursos e marque os que
            deseja fechar ou pausar — no mesmo padrão do menu Serviços.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCaptureLive}
            disabled={scanning}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#10B981] px-4 text-xs font-semibold text-[#052E1E] transition-colors hover:bg-[#34D399] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {scanning ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            )}
            {scanning
              ? 'Capturando...'
              : isDesktopApp
                ? 'Capturar 40 processos agora'
                : 'Capturar processos (no .exe)'}
          </button>

          <button
            type="button"
            onClick={() => setShowFallback((v) => !v)}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#283141] bg-[#0C0F14] px-3.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#475569] hover:text-white cursor-pointer whitespace-nowrap"
          >
            {showFallback ? 'Ocultar comando manual' : 'Usar comando manual'}
          </button>
        </div>
      </div>

      {parseFeedback && (
        <p className="text-xs font-medium text-[#34D399]">{parseFeedback}</p>
      )}

      {/* Optional fallback for browser mode */}
      {showFallback && (
        <div className="space-y-3 rounded-xl border border-[#1E2530] bg-[#12161E] p-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2 rounded-lg border border-[#1E2530] bg-[#0C0F14] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#CBD5E1]">
                  1. Copiar comando (VRAM/RAM/CPU/Disco)
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyCommand(diagCmd, 'proc')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#34D399] hover:text-[#6EE7B7] cursor-pointer whitespace-nowrap"
                >
                  {copiedCmd === 'proc' ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copiar comando
                    </>
                  )}
                </button>
              </div>
              <pre className="max-h-20 overflow-x-auto rounded bg-[#080A0E] px-2.5 py-2 font-mono text-[10.5px] leading-relaxed text-[#94A3B8]">
                {diagCmd}
              </pre>
            </div>

            <div className="space-y-2 rounded-lg border border-[#1E2530] bg-[#0C0F14] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#CBD5E1]">
                  2. Listar .exe da pasta do launcher/jogo
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyCommand(folderCmd, 'folder')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#34D399] hover:text-[#6EE7B7] cursor-pointer whitespace-nowrap"
                >
                  {copiedCmd === 'folder' ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copiar comando
                    </>
                  )}
                </button>
              </div>
              <pre className="max-h-20 overflow-x-auto rounded bg-[#080A0E] px-2.5 py-2 font-mono text-[10.5px] leading-relaxed text-[#94A3B8]">
                {folderCmd}
              </pre>
            </div>
          </div>

          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={3}
            placeholder='Cole aqui o JSON copiado pelo comando, saída CSV do "tasklist /fo csv" ou um nome de processo por linha...'
            className="w-full rounded-lg border border-[#283141] bg-[#0C0F14] px-3.5 py-2.5 font-mono text-xs text-[#EDF2F7] placeholder-[#64748B] focus:border-[#10B981] focus:outline-none"
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleAnalyze()}
              className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#052E1E] transition-colors hover:bg-[#34D399] cursor-pointer whitespace-nowrap"
            >
              Classificar lista colada
            </button>

            <input
              ref={fileRef}
              type="file"
              accept=".txt,.csv,.json,.log"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#283141] bg-[#0C0F14] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#475569] hover:text-white cursor-pointer whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Enviar .json / .csv / .txt
            </button>
          </div>
        </div>
      )}

      {/* ServicesPanel-style filter bar + dense selectable table */}
      {parsed.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === 'all'
                    ? 'bg-[#1E293B] text-[#F8FAFC]'
                    : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                }`}
              >
                Todos ({parsed.length})
              </button>
              {(Object.keys(PROCESS_RESOURCE_LABELS) as ProcessResource[]).map(
                (cat) => {
                  const count = parsed.filter((p) =>
                    p.categories.includes(cat)
                  ).length;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFilter(cat)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        filter === cat
                          ? 'bg-[#1E293B] text-[#F8FAFC]'
                          : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                      }`}
                    >
                      {PROCESS_RESOURCE_LABELS[cat]} ({count})
                    </button>
                  );
                }
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs font-medium">
                <button
                  type="button"
                  onClick={handleSelectSafe}
                  className="text-[#34D399] transition-colors hover:text-[#6EE7B7] cursor-pointer whitespace-nowrap"
                >
                  Só seguros
                </button>
                <span className="text-[#334155]" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={handleClearListed}
                  className="text-[#94A3B8] transition-colors hover:text-[#E2E8F0] cursor-pointer whitespace-nowrap"
                >
                  Desmarcar
                </button>
              </div>

              <div className="relative w-full sm:w-52 shrink-0">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filtrar processo..."
                  className="w-full rounded-lg border border-[#242D3C] bg-[#0C0F14] py-2 pl-8 pr-3 text-xs text-[#F1F5F9] placeholder-[#64748B] focus:border-[#10B981] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#1E2530] bg-[#12161E]">
            <div className="max-h-[420px] divide-y divide-[#1C2330] overflow-y-auto">
              {filtered.length === 0 ? (
                <div className="px-5 py-8 text-center text-sm text-[#8A99AE]">
                  Nenhum processo encontrado neste filtro.
                </div>
              ) : (
                filtered.map((proc) => {
                  const key = proc.name.toLowerCase();
                  const inClose = closeLower.has(key);
                  const inSuspend = suspendLower.has(key);
                  const checked = inClose || inSuspend;

                  return (
                    <div
                      key={proc.name}
                      className={`flex items-start gap-3.5 px-4 py-3 transition-colors ${
                        proc.isCritical
                          ? 'opacity-65'
                          : 'hover:bg-[#171D28]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={proc.isCritical}
                        onChange={() => handleToggleProcess(proc)}
                        className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-[#334155] bg-[#0C0F14] accent-[#10B981] disabled:cursor-not-allowed"
                        aria-label={`Selecionar processo ${proc.name}`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="font-mono text-sm font-medium text-[#EDF2F7]">
                              {proc.name}
                            </span>
                            {proc.count > 1 && (
                              <span className="text-xs text-[#64748B] tabular-nums">
                                ×{proc.count}
                              </span>
                            )}
                            <span className="text-[11px] font-medium text-[#34D399]">
                              {proc.categories
                                .map((c) => PROCESS_RESOURCE_LABELS[c])
                                .join(' · ')}
                            </span>
                          </div>
                          <span className="font-mono text-xs text-[#94A3B8] tabular-nums shrink-0">
                            {formatMetrics(proc)}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-[#8A99AE]">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span
                              className={
                                proc.safety === 'seguro'
                                  ? 'text-[#34D399]'
                                  : proc.safety === 'protegido'
                                    ? 'text-[#F59E0B]'
                                    : 'text-[#CBD5E1]'
                              }
                            >
                              {proc.safety === 'seguro'
                                ? 'Seguro'
                                : proc.safety === 'protegido'
                                  ? 'Protegido (sistema/NVIDIA)'
                                  : 'Opcional'}
                            </span>
                            {proc.alreadyTrackedLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>
                                  Já coberto por: {proc.alreadyTrackedLabel}
                                </span>
                              </>
                            )}
                          </div>

                          {checked && !proc.isCritical && (
                            <div className="flex items-center gap-2 shrink-0 text-[11px] font-medium">
                              <button
                                type="button"
                                onClick={() =>
                                  onAddCustomProcess(proc.name, 'close')
                                }
                                className={`cursor-pointer ${
                                  inClose
                                    ? 'text-[#34D399] underline underline-offset-2'
                                    : 'text-[#8A99AE] hover:text-white'
                                }`}
                              >
                                Fechar
                              </button>
                              <span className="text-[#334155]">·</span>
                              <button
                                type="button"
                                onClick={() =>
                                  onAddCustomProcess(proc.name, 'suspend')
                                }
                                className={`cursor-pointer ${
                                  inSuspend
                                    ? 'text-[#34D399] underline underline-offset-2'
                                    : 'text-[#8A99AE] hover:text-white'
                                }`}
                              >
                                Pausar
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Manual extra processes */}
      <div className="space-y-4 rounded-xl border border-[#1E2530] bg-[#12161E] p-4">
        <form
          onSubmit={handleAddManual}
          className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
        >
          <input
            type="text"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            placeholder="Adicionar processo manual (ex: wallpaper64.exe)"
            className="flex-1 rounded-lg border border-[#283141] bg-[#0C0F14] px-3 py-2 font-mono text-xs text-[#F1F5F9] placeholder-[#64748B] focus:border-[#10B981] focus:outline-none"
          />
          <select
            value={customMode}
            onChange={(e) =>
              setCustomMode(e.target.value as 'close' | 'suspend')
            }
            className="rounded-lg border border-[#283141] bg-[#0C0F14] px-3 py-2 text-xs text-[#F1F5F9] focus:border-[#10B981] focus:outline-none"
          >
            <option value="close">Fechar (libera VRAM)</option>
            <option value="suspend">Pausar (suspende CPU)</option>
          </select>
          <button
            type="submit"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#2D3B4E] bg-[#192231] px-3.5 text-xs font-medium text-[#F1F5F9] transition-colors hover:bg-[#223044] cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Adicionar
          </button>
        </form>

        {(config.customCloseProcesses.length > 0 ||
          config.customSuspendProcesses.length > 0) && (
          <div className="grid gap-4 border-t border-[#1E2530] pt-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#34D399]">
                Extras para fechar ({config.customCloseProcesses.length})
              </div>
              {config.customCloseProcesses.length === 0 ? (
                <p className="text-xs text-[#64748B]">Nenhum adicionado.</p>
              ) : (
                <div className="divide-y divide-[#1A212D]">
                  {config.customCloseProcesses.map((name) => (
                    <div
                      key={name}
                      className="flex items-center justify-between py-1.5 text-xs"
                    >
                      <span className="font-mono text-[#E2E8F0]">{name}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveCustomProcess(name, 'close')}
                        className="text-[#64748B] hover:text-[#F87171] cursor-pointer"
                        aria-label={`Remover ${name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#CBD5E1]">
                Extras para pausar ({config.customSuspendProcesses.length})
              </div>
              {config.customSuspendProcesses.length === 0 ? (
                <p className="text-xs text-[#64748B]">Nenhum adicionado.</p>
              ) : (
                <div className="divide-y divide-[#1A212D]">
                  {config.customSuspendProcesses.map((name) => (
                    <div
                      key={name}
                      className="flex items-center justify-between py-1.5 text-xs"
                    >
                      <span className="font-mono text-[#E2E8F0]">{name}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveCustomProcess(name, 'suspend')}
                        className="text-[#64748B] hover:text-[#F87171] cursor-pointer"
                        aria-label={`Remover ${name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* What optional info helps refine */}
      <div className="space-y-3 border-t border-[#1E2530] pt-5">
        <h3 className="text-sm font-semibold text-[#EDF2F7]">
          Informações opcionais que você pode me enviar para afinar ainda mais
        </h3>
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {REFINEMENT_QUESTIONS.map((q) => (
            <div key={q.title} className="space-y-1">
              <div className="text-xs font-semibold text-[#CBD5E1]">
                {q.title}
              </div>
              <p className="text-xs leading-relaxed text-[#8A99AE]">{q.why}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
