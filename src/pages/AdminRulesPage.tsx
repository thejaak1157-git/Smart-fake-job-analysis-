import { useEffect, useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { DetectionRuleDTO } from '../lib/shared-types.ts';

export function AdminRulesPage() {
  const [rules, setRules] = useState<DetectionRuleDTO[]>([]);
  const [drafts, setDrafts] = useState<
    Record<number, { weight: number; isEnabled: boolean; keywordsText: string; description: string }>
  >({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    authFetch('/api/admin/rules')
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Could not load detection rules');
        return json;
      })
      .then((json) => {
        if (!active) return;
        const rows: DetectionRuleDTO[] = json.rules || [];
        setRules(rows);
        const initDrafts: typeof drafts = {};
        for (const r of rows) {
          initDrafts[r.id] = {
            weight: r.weight,
            isEnabled: r.isEnabled,
            keywordsText: r.keywords.join(', '),
            description: r.description,
          };
        }
        setDrafts(initDrafts);
        setLoading(false);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load rules.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (rule: DetectionRuleDTO) => {
    const draft = drafts[rule.id];
    if (!draft) return;
    setSavingId(rule.id);
    setSavedNotice(null);
    setError(null);

    const keywords = draft.keywordsText
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);

    try {
      const res = await authFetch(`/api/admin/rules/${rule.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          weight: Number(draft.weight),
          isEnabled: draft.isEnabled,
          description: draft.description,
          keywords,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Could not save rule.');
      } else {
        setRules((prev) => prev.map((r) => (r.id === rule.id ? json.rule : r)));
        setSavedNotice(`Saved "${rule.name}" — changes apply immediately to new job analyses.`);
      }
    } catch {
      setError('Network error while saving rule.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <WorkspaceShell title="Manage Detection Rules" breadcrumb="Administration / Detection Rules">
      <div className="space-y-5">
        <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
          Adjust rule weights, enable or disable individual checks, and edit comma-separated
          keywords or email domains. All updates persist to PostgreSQL and take effect immediately
          on subsequent submissions.
        </p>

        {savedNotice && (
          <div className="rounded-xl border border-[#22C55E]/35 bg-[#22C55E]/10 px-4 py-3 text-xs text-[#86EFAC] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{savedNotice}</span>
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-4 py-3 text-xs text-[#FCA5A5]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="glass-surface rounded-2xl p-10 text-center text-sm text-slate-400">
            Loading detection rules…
          </div>
        ) : (
          <div className="space-y-4">
            {rules.map((rule) => {
              const draft = drafts[rule.id];
              if (!draft) return null;
              return (
                <div key={rule.id} className="glass-surface rounded-2xl p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="text-xs text-slate-400">
                        {rule.category} · <span className="font-mono">{rule.ruleKey}</span>
                      </div>
                      <h2 className="font-display text-lg font-semibold text-[#F8FAFC] mt-0.5">
                        {rule.name}
                      </h2>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={draft.isEnabled}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [rule.id]: { ...prev[rule.id], isEnabled: e.target.checked },
                            }))
                          }
                          className="accent-[#8B5CF6] w-4 h-4"
                        />
                        <span>{draft.isEnabled ? 'Enabled' : 'Disabled'}</span>
                      </label>

                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400">Weight</span>
                        <input
                          type="number"
                          min={0}
                          max={60}
                          value={draft.weight}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [rule.id]: {
                                ...prev[rule.id],
                                weight: Number(e.target.value),
                              },
                            }))
                          }
                          className="glass-input w-20 rounded-lg px-2.5 py-1.5 text-xs font-mono font-tabular text-center"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSave(rule)}
                        disabled={savingId === rule.id}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold transition-colors disabled:opacity-60 whitespace-nowrap"
                      >
                        <Save className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{savingId === rule.id ? 'Saving…' : 'Save Rule'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-5">
                      <label className="block text-xs text-slate-400 mb-1">Description</label>
                      <textarea
                        rows={2}
                        value={draft.description}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [rule.id]: { ...prev[rule.id], description: e.target.value },
                          }))
                        }
                        className="glass-input w-full rounded-xl px-3 py-2 text-xs leading-relaxed resize-y"
                      />
                    </div>
                    <div className="lg:col-span-7">
                      <label className="block text-xs text-slate-400 mb-1">
                        Keywords / Domains (comma-separated)
                      </label>
                      <textarea
                        rows={2}
                        value={draft.keywordsText}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [rule.id]: { ...prev[rule.id], keywordsText: e.target.value },
                          }))
                        }
                        className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono leading-relaxed resize-y"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
