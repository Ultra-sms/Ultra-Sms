import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileUp,
  Layers,
  Play,
  Plus,
  Server,
  Settings,
  ShieldBan,
  Sliders,
  Trash2,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { BotConfig, PanelConfig } from '../types/bot';

type AdminSubTab = 'overview' | 'stock' | 'providers' | 'dxa' | 'users';

export function AdminPanelView() {
  const {
    isLiveMode,
    adminConfig,
    allBatches,
    allUsers,
    withdrawals,
    saveAdminConfig,
    uploadNumberBatch,
    deleteNumberBatch,
    processWithdrawalDecision,
    adjustUserBalance,
    toggleUserBan,
    importBotDataJson,
    exportBotDataJson,
    seedAdminDefaults,
    busyAction,
    pushToast,
  } = useApp();

  const [subTab, setSubTab] = useState<AdminSubTab>('overview');

  // Stock upload form state
  const [batchService, setBatchService] = useState('WHATSAPP');
  const [batchCountry, setBatchCountry] = useState('Bangladesh');
  const [batchRate, setBatchRate] = useState(String(adminConfig.otp_reward || 2.5));
  const [batchFilename, setBatchFilename] = useState('manual_upload.txt');
  const [batchText, setBatchText] = useState('');

  // bot_data.json import/export state
  const [botJsonText, setBotJsonText] = useState('');

  // DXA / Config editable draft
  const [draftConfig, setDraftConfig] = useState<BotConfig>(adminConfig);

  // Sync draft when adminConfig updates from Firestore
  React.useEffect(() => {
    setDraftConfig(adminConfig);
  }, [adminConfig]);

  // Provider API key inputs
  const [keyProvider, setKeyProvider] = useState<'stex' | 'voltx' | 'zenex' | 'mino'>('stex');
  const [newApiKey, setNewApiKey] = useState('');
  const [newPrefix, setNewPrefix] = useState('');

  // Panel creator state
  const [panelName, setPanelName] = useState('');
  const [panelType, setPanelType] = useState<'Auto Captcha Panel' | 'API Panel'>('Auto Captcha Panel');
  const [panelLoginUrl, setPanelLoginUrl] = useState('');
  const [panelUser, setPanelUser] = useState('');
  const [panelPass, setPanelPass] = useState('');
  const [panelMsgLink, setPanelMsgLink] = useState('');
  const [panelTestOutput, setPanelTestOutput] = useState<{
    statusMessage: string;
    sampleRows: Array<{ number: string; message: string; otp: string | null }>;
  } | null>(null);
  const [testingPanelId, setTestingPanelId] = useState<string | null>(null);

  // User search filter
  const [userSearch, setUserSearch] = useState('');

  const totalStockAvailable = allBatches.reduce((sum, b) => sum + b.available_count, 0);
  const pendingWithdrawals = withdrawals.filter((w) => w.status === 'pending');

  const handleTxtFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBatchFilename(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setBatchText(String(reader.result || ''));
    };
    reader.readAsText(file);
  };

  const handleUploadBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const count = await uploadNumberBatch({
      filename: batchFilename,
      service: batchService,
      country: batchCountry,
      rate: Number(batchRate || adminConfig.otp_reward),
      rawNumbersText: batchText,
    });
    if (count > 0) setBatchText('');
  };

  const handleDownloadBatch = (filename: string, numbers: string[]) => {
    const blob = new Blob([numbers.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'numbers.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportBotData = () => {
    const json = exportBotDataJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bot_data.json';
    a.click();
    URL.revokeObjectURL(url);
    pushToast('success', 'Exported bot_data.json compatible with Python bot.');
  };

  const handleBotJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setBotJsonText(String(reader.result || ''));
    reader.readAsText(file);
  };

  const handleAddProviderKey = async () => {
    const k = newApiKey.trim();
    if (!k) return;
    const field = `${keyProvider}_keys` as 'stex_keys' | 'voltx_keys' | 'zenex_keys' | 'mino_keys';
    const next = {
      ...draftConfig,
      [field]: Array.from(new Set([...(draftConfig[field] || []), k])),
    };
    setDraftConfig(next);
    setNewApiKey('');
    await saveAdminConfig(next);
  };

  const handleRemoveProviderKey = async (
    field: 'stex_keys' | 'voltx_keys' | 'zenex_keys' | 'mino_keys',
    k: string,
  ) => {
    const next = {
      ...draftConfig,
      [field]: (draftConfig[field] || []).filter((item) => item !== k),
    };
    setDraftConfig(next);
    await saveAdminConfig(next);
  };

  const handleAddPanel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!panelName.trim() || !panelMsgLink.trim()) {
      pushToast('error', 'Panel name and message link are required.');
      return;
    }
    const newPanel: PanelConfig = {
      id: `panel_${Date.now()}`,
      name: panelName.trim(),
      type: panelType,
      login_url: panelLoginUrl.trim() || undefined,
      username: panelUser.trim() || undefined,
      password: panelPass.trim() || undefined,
      msg_link: panelMsgLink.trim(),
      num_col_name: 'number',
      msg_col_name: 'message',
      num_col_idx: 1,
      msg_col_idx: 2,
      active: true,
    };
    const next = { ...draftConfig, panels: [...draftConfig.panels, newPanel] };
    setDraftConfig(next);
    await saveAdminConfig(next);
    setPanelName('');
    setPanelLoginUrl('');
    setPanelUser('');
    setPanelPass('');
    setPanelMsgLink('');
  };

  const handleTestPanel = async (p: PanelConfig) => {
    setTestingPanelId(p.id);
    setPanelTestOutput(null);
    try {
      const res = await fetch('/api/panels/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(p),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        statusMessage: string;
        sampleRows: Array<{ number: string; message: string; otp: string | null }>;
      };
      setPanelTestOutput({ statusMessage: data.statusMessage, sampleRows: data.sampleRows || [] });
      pushToast(data.ok ? 'success' : 'error', data.statusMessage);
    } catch {
      pushToast('error', 'Panel test request failed.');
    } finally {
      setTestingPanelId(null);
    }
  };

  const filteredUsers = allUsers.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.user_id.toLowerCase().includes(q) ||
      (u.display_name || '').toLowerCase().includes(q) ||
      (u.telegram_id || '').toLowerCase().includes(q)
    );
  });

  const tabs: Array<{ id: AdminSubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview & Bot Sync', icon: Database },
    { id: 'stock', label: 'Stock & .TXT Upload', icon: Layers },
    { id: 'providers', label: 'Providers & Panels', icon: Server },
    { id: 'dxa', label: 'DXA & Checkers', icon: Sliders },
    { id: 'users', label: 'Users & Payouts', icon: Users },
  ];

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`admin-subtab-${t.id}`}
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                active
                  ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-slate-900'
                  : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. OVERVIEW & PYTHON BOT SYNC */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500">Registered Users</div>
              <div className="font-mono-num text-2xl font-bold mt-1">{allUsers.length}</div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500">Stock Batches</div>
              <div className="font-mono-num text-2xl font-bold mt-1">{allBatches.length}</div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500">Numbers Available</div>
              <div className="font-mono-num text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {totalStockAvailable}
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500">Pending Withdrawals</div>
              <div className="font-mono-num text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                {pendingWithdrawals.length}
              </div>
            </div>
          </div>

          <section className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="font-display font-semibold text-base">
                  Python Bot Shared Firestore & bot_data.json Sync
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Import your old bot&apos;s bot_data.json or export current settings back to Python bot format.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {isLiveMode && (
                  <button
                    type="button"
                    disabled={busyAction === 'seed'}
                    onClick={seedAdminDefaults}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    Initialize Firestore Defaults
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleExportBotData}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export bot_data.json
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Import bot_data.json
                  </label>
                  <label className="inline-flex items-center gap-1 text-xs text-sky-600 dark:text-sky-400 font-semibold cursor-pointer">
                    <FileUp className="w-3.5 h-3.5" />
                    Choose .json file
                    <input type="file" accept=".json" onChange={handleBotJsonFile} className="hidden" />
                  </label>
                </div>
                <textarea
                  rows={5}
                  value={botJsonText}
                  onChange={(e) => setBotJsonText(e.target.value)}
                  placeholder='Paste contents of bot_data.json ({ "bot_settings": {...}, "number_batches": {...}, "users": {...} })'
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await importBotDataJson(botJsonText);
                      setBotJsonText('');
                    } catch {
                      pushToast('error', 'Invalid JSON format in bot_data.json.');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Sync JSON into Shared Database
                </button>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 p-4 text-xs space-y-2.5">
                <div className="font-semibold text-slate-900 dark:text-white">
                  Connecting Your Python Bot (`main.py`) to This Same Firestore
                </div>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  Both apps share the same collections: <code className="font-mono-num">settings/bot_config</code>,{' '}
                  <code className="font-mono-num">users</code>, <code className="font-mono-num">withdrawals</code>, and{' '}
                  <code className="font-mono-num">number_batches</code> inside database{' '}
                  <code className="font-mono-num">ai-studio-5acf7dd4-c82e-4f5b-aaca-6874a3c437c7</code>.
                </p>
                <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 font-mono-num text-[11px] overflow-x-auto">
{`# In main.py -> init_firebase():
db = firestore.client(
  database_id="ai-studio-5acf7dd4-c82e-4f5b-aaca-6874a3c437c7"
)`}
                </pre>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* 2. STOCK & .TXT UPLOAD */}
      {subTab === 'stock' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-base">Upload Number Batch (.txt)</h2>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 cursor-pointer">
                <FileUp className="w-4 h-4" />
                Load .txt
                <input type="file" accept=".txt" onChange={handleTxtFileSelect} className="hidden" />
              </label>
            </div>

            <form onSubmit={handleUploadBatch} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Service</label>
                  <input
                    type="text"
                    required
                    value={batchService}
                    onChange={(e) => setBatchService(e.target.value.toUpperCase())}
                    data-testid="admin-batch-service"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Country</label>
                  <input
                    type="text"
                    required
                    value={batchCountry}
                    onChange={(e) => setBatchCountry(e.target.value)}
                    data-testid="admin-batch-country"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">OTP Rate (৳)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    required
                    value={batchRate}
                    onChange={(e) => setBatchRate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Batch Filename</label>
                  <input
                    type="text"
                    value={batchFilename}
                    onChange={(e) => setBatchFilename(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-500 mb-1">Phone Numbers (one per line)</label>
                <textarea
                  rows={5}
                  required
                  value={batchText}
                  onChange={(e) => setBatchText(e.target.value)}
                  data-testid="admin-batch-numbers"
                  placeholder={'8801711000111\n8801711000222\n8801711000333'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num text-xs"
                />
              </div>

              <button
                type="submit"
                data-testid="admin-batch-submit"
                className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
              >
                Upload & Publish to Mini App
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-5">
            <h2 className="font-display font-semibold text-base pb-3 border-b border-slate-100 dark:border-slate-800">
              Active Stock Batches ({allBatches.length})
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-1">
              {allBatches.map((b) => (
                <div key={b.batch_id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {b.service} · {b.country}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num mt-0.5">
                      {b.filename} • Rate ৳{b.rate} • {b.available_count}/{b.total_count} left
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadBatch(b.filename, b.numbers)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Export .txt
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteNumberBatch(b.batch_id)}
                      aria-label={`Delete ${b.filename}`}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 3. PROVIDERS & AUTO CAPTCHA PANELS */}
      {subTab === 'providers' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* SMS API Providers */}
          <section className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
            <h2 className="font-display font-semibold text-base">
              External SMS Providers (Stex / Voltx / Zenex / Mino)
            </h2>

            <div className="flex flex-wrap gap-2">
              {(['stex', 'voltx', 'zenex', 'mino'] as const).map((prov) => {
                const autoKey = `${prov}_auto` as 'stex_auto' | 'voltx_auto' | 'zenex_auto' | 'mino_auto';
                const enabled = draftConfig[autoKey];
                return (
                  <button
                    key={prov}
                    type="button"
                    onClick={async () => {
                      const next = { ...draftConfig, [autoKey]: !enabled };
                      setDraftConfig(next);
                      await saveAdminConfig(next);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      enabled
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {prov.toUpperCase()} Auto-Range: {enabled ? 'ON' : 'OFF'}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2">
              <select
                value={keyProvider}
                onChange={(e) => setKeyProvider(e.target.value as 'stex' | 'voltx' | 'zenex' | 'mino')}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
              >
                <option value="stex">StexSMS</option>
                <option value="voltx">VoltxSMS</option>
                <option value="zenex">ZenexSMS</option>
                <option value="mino">MinoSMS</option>
              </select>
              <input
                type="password"
                value={newApiKey}
                onChange={(e) => setNewApiKey(e.target.value)}
                placeholder="Paste provider API key..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num text-xs"
              />
              <button
                type="button"
                onClick={handleAddProviderKey}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>

            <div className="space-y-2 text-xs">
              {(['stex_keys', 'voltx_keys', 'zenex_keys', 'mino_keys'] as const).map((field) =>
                (draftConfig[field] || []).map((k) => (
                  <div
                    key={`${field}_${k}`}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 font-mono-num"
                  >
                    <span>
                      <strong>{field.replace('_keys', '').toUpperCase()}</strong> · ••••{k.slice(-6)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveProviderKey(field, k)}
                      className="text-rose-600 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )),
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="text-xs font-semibold">Allowed Range Search Prefixes</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newPrefix}
                  onChange={(e) => setNewPrefix(e.target.value)}
                  placeholder="Add country/range prefix e.g. 88017"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const p = newPrefix.replace(/\D+/g, '');
                    if (!p) return;
                    const next = {
                      ...draftConfig,
                      search_countries: Array.from(new Set([...draftConfig.search_countries, p])),
                    };
                    setDraftConfig(next);
                    setNewPrefix('');
                    await saveAdminConfig(next);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                >
                  Add Prefix
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {draftConfig.search_countries.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={async () => {
                      const next = {
                        ...draftConfig,
                        search_countries: draftConfig.search_countries.filter((x) => x !== p),
                      };
                      setDraftConfig(next);
                      await saveAdminConfig(next);
                    }}
                    className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 font-mono-num text-xs hover:bg-rose-100 dark:hover:bg-rose-950 cursor-pointer"
                    title="Click to remove prefix"
                  >
                    {p} ×
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* SMS Panels (API & Auto Captcha) */}
          <section className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
            <h2 className="font-display font-semibold text-base">
              OTP Forwarding Panels (API & Auto Captcha)
            </h2>

            <form onSubmit={handleAddPanel} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={panelName}
                  onChange={(e) => setPanelName(e.target.value)}
                  placeholder="Panel name"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
                <select
                  value={panelType}
                  onChange={(e) => setPanelType(e.target.value as 'Auto Captcha Panel' | 'API Panel')}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                >
                  <option value="Auto Captcha Panel">Auto Captcha Panel</option>
                  <option value="API Panel">API Panel</option>
                </select>
              </div>
              {panelType === 'Auto Captcha Panel' && (
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={panelLoginUrl}
                    onChange={(e) => setPanelLoginUrl(e.target.value)}
                    placeholder="Login URL"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                  <input
                    type="text"
                    value={panelUser}
                    onChange={(e) => setPanelUser(e.target.value)}
                    placeholder="Username"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                  <input
                    type="password"
                    value={panelPass}
                    onChange={(e) => setPanelPass(e.target.value)}
                    placeholder="Password"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={panelMsgLink}
                  onChange={(e) => setPanelMsgLink(e.target.value)}
                  placeholder="CDR / Messages endpoint URL"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Add Panel
                </button>
              </div>
            </form>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {draftConfig.panels.length === 0 ? (
                <div className="py-4 text-xs text-slate-500">No panels configured yet.</div>
              ) : (
                draftConfig.panels.map((p) => (
                  <div key={p.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold truncate">
                        {p.name} ({p.type})
                      </div>
                      <div className="text-slate-400 truncate font-mono-num">{p.msg_link}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={testingPanelId === p.id}
                        onClick={() => handleTestPanel(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        Test
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const next = {
                            ...draftConfig,
                            panels: draftConfig.panels.filter((item) => item.id !== p.id),
                          };
                          setDraftConfig(next);
                          await saveAdminConfig(next);
                        }}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {panelTestOutput && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 text-xs space-y-1.5">
                <div className="font-semibold">{panelTestOutput.statusMessage}</div>
                {panelTestOutput.sampleRows.map((row, idx) => (
                  <div key={idx} className="font-mono-num text-[11px] text-slate-600 dark:text-slate-300">
                    {row.number} → OTP: <strong>{row.otp || 'N/A'}</strong> ({row.message})
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 4. DXA CONTROL & CHECKERS */}
      {subTab === 'dxa' && (
        <section className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display font-semibold text-base">
              DXA Controls, Checker Gateways & Force Join
            </h2>
            <button
              type="button"
              disabled={busyAction === 'save_config'}
              onClick={() => saveAdminConfig(draftConfig)}
              data-testid="admin-save-dxa"
              className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
            >
              Save All Settings
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs font-semibold cursor-pointer">
              <span>Withdrawals</span>
              <input
                type="checkbox"
                checked={draftConfig.withdraw_on}
                onChange={(e) => setDraftConfig({ ...draftConfig, withdraw_on: e.target.checked })}
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs font-semibold cursor-pointer">
              <span>WS Checker</span>
              <input
                type="checkbox"
                checked={draftConfig.ws_checker_on}
                onChange={(e) => setDraftConfig({ ...draftConfig, ws_checker_on: e.target.checked })}
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs font-semibold cursor-pointer">
              <span>TG Checker</span>
              <input
                type="checkbox"
                checked={draftConfig.tg_checker_on}
                onChange={(e) => setDraftConfig({ ...draftConfig, tg_checker_on: e.target.checked })}
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs font-semibold cursor-pointer">
              <span>Force Join</span>
              <input
                type="checkbox"
                checked={draftConfig.fj_on}
                onChange={(e) => setDraftConfig({ ...draftConfig, fj_on: e.target.checked })}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Min Withdraw (৳)</label>
              <input
                type="number"
                value={draftConfig.min_withdraw}
                onChange={(e) => setDraftConfig({ ...draftConfig, min_withdraw: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">OTP Reward (৳)</label>
              <input
                type="number"
                step="0.1"
                value={draftConfig.otp_reward}
                onChange={(e) => setDraftConfig({ ...draftConfig, otp_reward: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Refer Reward (৳)</label>
              <input
                type="number"
                step="0.1"
                value={draftConfig.refer_reward}
                onChange={(e) => setDraftConfig({ ...draftConfig, refer_reward: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Cooldown (sec)</label>
              <input
                type="number"
                value={draftConfig.cooldown}
                onChange={(e) => setDraftConfig({ ...draftConfig, cooldown: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Numbers / Req</label>
              <input
                type="number"
                min={1}
                max={20}
                value={draftConfig.num_req}
                onChange={(e) => setDraftConfig({ ...draftConfig, num_req: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Number Shares</label>
              <input
                type="number"
                min={1}
                value={draftConfig.num_share}
                onChange={(e) => setDraftConfig({ ...draftConfig, num_share: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Withdrawal Methods (comma separated)</label>
              <input
                type="text"
                value={draftConfig.w_methods.join(', ')}
                onChange={(e) =>
                  setDraftConfig({
                    ...draftConfig,
                    w_methods: e.target.value
                      .split(',')
                      .map((x) => x.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">OTP Group Link</label>
              <input
                type="text"
                value={draftConfig.otp_link}
                onChange={(e) => setDraftConfig({ ...draftConfig, otp_link: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Master Checker API URL</label>
              <input
                type="text"
                value={draftConfig.master_api_url}
                onChange={(e) => setDraftConfig({ ...draftConfig, master_api_url: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Master Checker API Key</label>
              <input
                type="password"
                value={draftConfig.master_api_key}
                onChange={(e) => setDraftConfig({ ...draftConfig, master_api_key: e.target.value })}
                placeholder="Stored in admin-only settings/bot_config"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-num"
              />
            </div>
          </div>
        </section>
      )}

      {/* 5. USERS & PAYOUT APPROVALS */}
      {subTab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-5">
            <h2 className="font-display font-semibold text-base pb-3 border-b border-slate-100 dark:border-slate-800">
              Withdrawal Queue ({withdrawals.length})
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-1">
              {withdrawals.map((w) => (
                <div key={w.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold text-sm">
                      {w.full_name} · <span className="font-mono-num">৳{w.amount}</span>
                    </div>
                    <div className="text-slate-500 font-mono-num mt-0.5">
                      {w.method}: {w.number} · Status: <strong className="capitalize">{w.status}</strong>
                    </div>
                  </div>
                  {w.status === 'pending' && w.id && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => processWithdrawalDecision(w.id!, 'approved')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => processWithdrawalDecision(w.id!, 'rejected')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-semibold cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-semibold text-base">Users ({filteredUsers.length})</h2>
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search ID or name..."
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredUsers.map((u) => (
                <div key={u.user_id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold text-sm">
                      {u.display_name || `User ${u.user_id}`}{' '}
                      {u.banned && <span className="text-rose-600 text-xs">(BANNED)</span>}
                    </div>
                    <div className="text-slate-500 font-mono-num">
                      ID: {u.user_id} · Bal: ৳{u.balance.toFixed(2)} · OTPs: {u.total_otps}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => adjustUserBalance(u.user_id, 10)}
                      className="px-2 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-semibold cursor-pointer"
                    >
                      +৳10
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustUserBalance(u.user_id, -10)}
                      className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
                    >
                      -৳10
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleUserBan(u.user_id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                        u.banned
                          ? 'bg-emerald-600 text-white'
                          : 'bg-rose-600 text-white'
                      }`}
                    >
                      <ShieldBan className="w-3 h-3" />
                      {u.banned ? 'Unban' : 'Ban'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
