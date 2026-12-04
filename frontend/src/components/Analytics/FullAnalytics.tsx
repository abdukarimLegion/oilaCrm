import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar, CartesianGrid, Cell, ComposedChart, Legend, Line, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis, BarChart, AreaChart, Area,
} from 'recharts';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Download, Flame, Gauge } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { analytics, AnalyticsSlice } from '../../services/api';
import { formatCompactMoney, formatMoney } from '../../utils/formatters';
import type { Language } from '../../types';

type Dict = Record<string, string>;
const L: Record<Language, Dict> = {
  uz_cyrl: {
    title: 'Тўлиқ таҳлил', m1: 'Жорий ой', m3: '3 ой', m6: '6 ой', m12: '12 ой', custom: 'Ихтиёрий',
    income: 'Даромад', expense: 'Харажат', net: 'Соф натижа', saving: 'Жамғариш улуши', daily: 'Ўртача кунлик харажат',
    vsPrev: 'олдинги давр билан', trend: 'Ойлик динамика', dailyChart: 'Кунлик харажат', cats: 'Харажат тоифалари',
    incomeCats: 'Даромад манбалари', members: 'Оила аъзолари', wallets: 'Ҳамёнлар', weekdays: 'Ҳафта кунлари бўйича харажат',
    budgets: 'Ойлик лимитлардан фойдаланиш', top: 'Энг катта харажатлар', anomalies: 'Одатдан ташқари кунлар',
    forecast: 'Жорий ой прогнози', projected: 'Ой охирига прогноз', limit: 'Ойлик лимит', over: 'лимитдан ошади',
    under: 'лимит доирасида', runway: 'Қолдиқ етади', days: 'кун', date: 'Сана', amount: 'Сумма', note: 'Изоҳ',
    export: 'CSV юклаш', loading: 'Юкланмоқда…', error: 'Таҳлилни юклаб бўлмади', retry: 'Қайта уриниш',
    empty: 'Танланган даврда маълумот йўқ', from: 'Бошланиши', to: 'Тугаши', count: 'та', noData: 'Лимит белгиланмаган',
  },
  uz_latn: {
    title: "To'liq tahlil", m1: 'Joriy oy', m3: '3 oy', m6: '6 oy', m12: '12 oy', custom: 'Ixtiyoriy',
    income: 'Daromad', expense: 'Xarajat', net: 'Sof natija', saving: "Jamg'arish ulushi", daily: "O'rtacha kunlik xarajat",
    vsPrev: "oldingi davr bilan", trend: 'Oylik dinamika', dailyChart: 'Kunlik xarajat', cats: 'Xarajat toifalari',
    incomeCats: 'Daromad manbalari', members: "Oila a'zolari", wallets: 'Hamyonlar', weekdays: 'Hafta kunlari bo\'yicha xarajat',
    budgets: 'Oylik limitlardan foydalanish', top: 'Eng katta xarajatlar', anomalies: "Odatdan tashqari kunlar",
    forecast: 'Joriy oy prognozi', projected: 'Oy oxiriga prognoz', limit: 'Oylik limit', over: 'limitdan oshadi',
    under: 'limit doirasida', runway: 'Qoldiq yetadi', days: 'kun', date: 'Sana', amount: 'Summa', note: 'Izoh',
    export: 'CSV yuklash', loading: 'Yuklanmoqda…', error: "Tahlilni yuklab bo'lmadi", retry: 'Qayta urinish',
    empty: "Tanlangan davrda ma'lumot yo'q", from: 'Boshlanishi', to: 'Tugashi', count: 'ta', noData: 'Limit belgilanmagan',
  },
  ru: {
    title: 'Полный анализ', m1: 'Тек. месяц', m3: '3 мес.', m6: '6 мес.', m12: '12 мес.', custom: 'Свой период',
    income: 'Доход', expense: 'Расход', net: 'Итог', saving: 'Норма сбережений', daily: 'Средний расход в день',
    vsPrev: 'к прошлому периоду', trend: 'Динамика по месяцам', dailyChart: 'Расходы по дням', cats: 'Категории расходов',
    incomeCats: 'Источники дохода', members: 'Члены семьи', wallets: 'Кошельки', weekdays: 'Расходы по дням недели',
    budgets: 'Использование месячных лимитов', top: 'Крупнейшие расходы', anomalies: 'Аномальные дни',
    forecast: 'Прогноз на месяц', projected: 'Прогноз на конец месяца', limit: 'Месячный лимит', over: 'выше лимита',
    under: 'в рамках лимита', runway: 'Остатка хватит на', days: 'дн.', date: 'Дата', amount: 'Сумма', note: 'Заметка',
    export: 'Скачать CSV', loading: 'Загрузка…', error: 'Не удалось загрузить анализ', retry: 'Повторить',
    empty: 'Нет данных за выбранный период', from: 'С', to: 'По', count: 'шт.', noData: 'Лимит не задан',
  },
  en: {
    title: 'Full analysis', m1: 'This month', m3: '3 mo', m6: '6 mo', m12: '12 mo', custom: 'Custom',
    income: 'Income', expense: 'Expenses', net: 'Net result', saving: 'Savings rate', daily: 'Avg daily spend',
    vsPrev: 'vs previous period', trend: 'Monthly trend', dailyChart: 'Daily spending', cats: 'Expense categories',
    incomeCats: 'Income sources', members: 'Family members', wallets: 'Wallets', weekdays: 'Spending by weekday',
    budgets: 'Monthly limit usage', top: 'Largest expenses', anomalies: 'Unusual spending days',
    forecast: 'Month forecast', projected: 'Projected month-end spend', limit: 'Monthly limit', over: 'over the limit',
    under: 'within the limit', runway: 'Balance lasts', days: 'days', date: 'Date', amount: 'Amount', note: 'Note',
    export: 'Export CSV', loading: 'Loading…', error: 'Could not load analysis', retry: 'Retry',
    empty: 'No data for the selected period', from: 'From', to: 'To', count: '', noData: 'No limit set',
  },
};

const WEEKDAYS: Record<Language, string[]> = {
  uz_cyrl: ['Дш', 'Сш', 'Чш', 'Пш', 'Жм', 'Шн', 'Як'],
  uz_latn: ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'],
  ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
};

type Preset = 'm1' | 'm3' | 'm6' | 'm12' | 'custom';
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function presetRange(p: Exclude<Preset, 'custom'>): [string, string] {
  const now = new Date();
  const months = { m1: 0, m3: 2, m6: 5, m12: 11 }[p];
  return [iso(new Date(now.getFullYear(), now.getMonth() - months, 1)), iso(now)];
}

const card = 'bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs';
const h3 = 'font-bold text-slate-900 dark:text-white text-sm mb-4';

export const FullAnalytics: React.FC = () => {
  const { language, currency, exchangeRate } = useApp();
  const t = L[language] ?? L.uz_latn;
  const [preset, setPreset] = useState<Preset>('m6');
  const [customFrom, setCustomFrom] = useState(() => presetRange('m3')[0]);
  const [customTo, setCustomTo] = useState(() => presetRange('m3')[1]);
  const [from, to] = preset === 'custom' ? [customFrom, customTo] : presetRange(preset);

  const q = useQuery({
    queryKey: ['analytics', from, to],
    queryFn: () => analytics.report(from, to),
    enabled: !!from && !!to && from <= to,
  });

  const name = (s: { nameCyrl: string; nameLatn: string }) => (language === 'uz_cyrl' ? s.nameCyrl : s.nameLatn);
  const money = (v: number) => formatMoney(v, currency, language, exchangeRate);
  const compact = (v: number) => formatCompactMoney(v, currency, language, exchangeRate);

  const r = q.data;
  const catMap = useMemo(() => new Map(r?.categories.map(c => [c.id, c]) ?? []), [r]);
  const walletMap = useMemo(() => new Map(r?.wallets.map(c => [c.id, c]) ?? []), [r]);
  const memberMap = useMemo(() => new Map(r?.members.map(c => [c.id, c]) ?? []), [r]);

  const exportCsv = () => {
    if (!r) return;
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows: unknown[][] = [
      ['month', 'income', 'expense', 'net', 'savingsRate%'],
      ...r.monthly.map(m => [m.month, m.income, m.expense, m.net, m.savingsRate ?? '']),
      [],
      ['category', 'type', 'amount', 'count', 'share%', 'previous', 'change%'],
      ...r.categories.map(c => [c.nameLatn, c.type, c.amount, c.count, c.share, c.previousAmount, c.changePct ?? '']),
    ];
    const csv = '﻿' + rows.map(row => row.map(esc).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `analytics_${r.from}_${r.to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const Delta: React.FC<{ cur: number; prev: number; goodWhenUp: boolean }> = ({ cur, prev, goodWhenUp }) => {
    if (prev === 0) return null;
    const pct = ((cur - prev) / Math.abs(prev)) * 100;
    const up = pct >= 0;
    const good = up === goodWhenUp;
    const Icon = up ? ArrowUpRight : ArrowDownRight;
    return (
      <span className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${good ? 'text-emerald-600' : 'text-rose-600'}`}>
        <Icon className="w-3 h-3" />{Math.abs(pct).toFixed(1)}%
        <span className="font-normal text-slate-400 ml-1">{t.vsPrev}</span>
      </span>
    );
  };

  const Slices: React.FC<{ rows: AnalyticsSlice[]; withDelta?: boolean; expenseOnly?: boolean }> = ({ rows, withDelta, expenseOnly }) => (
    <div className="space-y-3">
      {rows.map(s => {
        const value = expenseOnly ? s.expense : s.amount;
        return (
          <div key={s.id} className="text-xs">
            <div className="flex items-center justify-between mb-1 gap-2">
              <span className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{name(s)}</span>
                <span className="text-slate-400">{s.count}{t.count && ` ${t.count}`}</span>
              </span>
              <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                {money(value)}
                {withDelta && s.changePct !== null && (
                  <span className={`ml-2 ${(s.changePct > 0) === (s.type !== 'income') ? 'text-rose-600' : 'text-emerald-600'}`}>
                    {s.changePct > 0 ? '+' : ''}{s.changePct}%
                  </span>
                )}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${Math.min(100, s.share)}%`, backgroundColor: s.color }} />
            </div>
          </div>
        );
      })}
    </div>
  );

  const presets: Preset[] = ['m1', 'm3', 'm6', 'm12', 'custom'];

  return (
    <section className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t.title}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs">
            {presets.map(p => (
              <button key={p} onClick={() => setPreset(p)}
                className={`px-3 py-1.5 font-semibold ${preset === p ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'}`}>
                {t[p]}
              </button>
            ))}
          </div>
          {preset === 'custom' && (
            <div className="flex items-center gap-1 text-xs">
              <input type="date" aria-label={t.from} value={customFrom} max={customTo} onChange={e => setCustomFrom(e.target.value)}
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1" />
              <span>–</span>
              <input type="date" aria-label={t.to} value={customTo} min={customFrom} onChange={e => setCustomTo(e.target.value)}
                className="rounded-md border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1" />
            </div>
          )}
          <button onClick={exportCsv} disabled={!r}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50">
            <Download className="w-3.5 h-3.5" />{t.export}
          </button>
        </div>
      </div>

      {q.isLoading && <div className={`${card} text-sm text-slate-500`}>{t.loading}</div>}
      {q.isError && (
        <div className={`${card} text-sm text-rose-600 flex items-center justify-between`}>
          <span>{t.error}</span>
          <button onClick={() => q.refetch()} className="underline font-semibold">{t.retry}</button>
        </div>
      )}

      {r && r.summary.txCount === 0 && <div className={`${card} text-sm text-slate-500`}>{t.empty}</div>}

      {r && r.summary.txCount > 0 && (
        <>
          {/* KPI */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              { k: 'income', v: money(r.summary.income), d: <Delta cur={r.summary.income} prev={r.previous.income} goodWhenUp /> },
              { k: 'expense', v: money(r.summary.expense), d: <Delta cur={r.summary.expense} prev={r.previous.expense} goodWhenUp={false} /> },
              { k: 'net', v: money(r.summary.net), d: <Delta cur={r.summary.net} prev={r.previous.net} goodWhenUp /> },
              { k: 'saving', v: r.summary.savingsRate === null ? '—' : `${r.summary.savingsRate}%`, d: null },
              { k: 'daily', v: money(r.summary.avgDailyExpense), d: <Delta cur={r.summary.avgDailyExpense} prev={r.previous.avgDailyExpense} goodWhenUp={false} /> },
            ].map(x => (
              <div key={x.k} className={card}>
                <div className="text-[11px] uppercase tracking-wide text-slate-500">{t[x.k]}</div>
                <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white break-words">{x.v}</div>
                <div className="mt-1 min-h-4">{x.d}</div>
              </div>
            ))}
          </div>

          {/* Trend */}
          <div className={card}>
            <h3 className={h3}>{t.trend}</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={r.monthly}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={v => compact(v)} tick={{ fontSize: 11 }} width={64} />
                  <Tooltip formatter={(v: number) => money(v)} />
                  <Legend />
                  <Bar dataKey="income" name={t.income} fill="#10b981" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="expense" name={t.expense} fill="#f43f5e" radius={[3, 3, 0, 0]} />
                  <Line dataKey="net" name={t.net} stroke="#6366f1" strokeWidth={2} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Forecast + budgets */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className={card}>
              <h3 className={`${h3} flex items-center gap-2`}><Gauge className="w-4 h-4 text-indigo-500" />{t.forecast} ({r.forecast.month})</h3>
              <dl className="grid grid-cols-2 gap-4 text-xs">
                <div><dt className="text-slate-500">{t.expense}</dt><dd className="font-mono font-bold text-sm">{money(r.forecast.monthToDateExpense)}</dd></div>
                <div><dt className="text-slate-500">{t.projected}</dt><dd className="font-mono font-bold text-sm">{money(r.forecast.projectedExpense)}</dd></div>
                <div><dt className="text-slate-500">{t.limit}</dt><dd className="font-mono font-bold text-sm">{r.forecast.monthlyBudgetLimit > 0 ? money(r.forecast.monthlyBudgetLimit) : '—'}</dd></div>
                <div><dt className="text-slate-500">{t.runway}</dt><dd className="font-mono font-bold text-sm">{r.forecast.runwayDays === null ? '—' : `${r.forecast.runwayDays} ${t.days}`}</dd></div>
              </dl>
              {r.forecast.monthlyBudgetLimit > 0 && (
                <p className={`mt-4 text-xs font-semibold ${r.forecast.projectedOverLimit > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {money(Math.abs(r.forecast.projectedOverLimit))} — {r.forecast.projectedOverLimit > 0 ? t.over : t.under}
                </p>
              )}
              <div className="mt-3 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full bg-indigo-500" style={{ width: `${(r.forecast.daysElapsed / r.forecast.daysInMonth) * 100}%` }} />
              </div>
              <div className="mt-1 text-[10px] text-slate-400">{r.forecast.daysElapsed} / {r.forecast.daysInMonth} {t.days}</div>
            </div>

            <div className={card}>
              <h3 className={h3}>{t.budgets}</h3>
              {r.budgets.length === 0 ? <p className="text-xs text-slate-500">{t.noData}</p> : (
                <div className="space-y-3">
                  {r.budgets.map(b => {
                    const color = b.status === 'over' ? '#e11d48' : b.status === 'warning' ? '#f59e0b' : '#10b981';
                    return (
                      <div key={b.categoryId} className="text-xs">
                        <div className="flex justify-between mb-1">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">{name(b)}</span>
                          <span className="font-mono tabular-nums" style={{ color }}>{money(b.spent)} / {money(b.limit)} · {b.percent}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div className="h-full" style={{ width: `${Math.min(100, b.percent)}%`, backgroundColor: color }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Daily */}
          {r.daily.length > 0 && (
            <div className={card}>
              <h3 className={h3}>{t.dailyChart}</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={r.daily}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="date" tickFormatter={d => d.slice(5)} tick={{ fontSize: 10 }} minTickGap={24} />
                    <YAxis tickFormatter={v => compact(v)} tick={{ fontSize: 11 }} width={64} />
                    <Tooltip formatter={(v: number) => money(v)} />
                    <Area dataKey="expense" name={t.expense} stroke="#f43f5e" fill="#f43f5e22" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              {r.anomalies.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-600"><Flame className="w-3.5 h-3.5" />{t.anomalies}:</span>
                  {r.anomalies.map(a => (
                    <span key={a.date} className="rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 px-2 py-0.5 font-mono">
                      {a.date} · {money(a.amount)} (z={a.zScore})
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Categories */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className={card}>
              <h3 className={h3}>{t.cats}</h3>
              {(() => {
                const exp = r.categories.filter(c => c.type === 'expense');
                return (
                  <>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={exp} dataKey="amount" nameKey="nameLatn" innerRadius={50} outerRadius={80} paddingAngle={2}>
                            {exp.map(c => <Cell key={c.id} fill={c.color} />)}
                          </Pie>
                          <Tooltip formatter={(v: number) => money(v)} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <Slices rows={exp} withDelta />
                  </>
                );
              })()}
            </div>
            <div className="space-y-6">
              <div className={card}>
                <h3 className={h3}>{t.incomeCats}</h3>
                <Slices rows={r.categories.filter(c => c.type === 'income')} withDelta />
              </div>
              <div className={card}>
                <h3 className={h3}>{t.members}</h3>
                <Slices rows={[...r.members].sort((a, b) => b.expense - a.expense)} expenseOnly />
              </div>
              <div className={card}>
                <h3 className={h3}>{t.wallets}</h3>
                <Slices rows={[...r.wallets].sort((a, b) => b.expense - a.expense)} expenseOnly />
              </div>
            </div>
          </div>

          {/* Weekday */}
          <div className={card}>
            <h3 className={h3}>{t.weekdays}</h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={r.weekdays.map(w => ({ ...w, label: WEEKDAYS[language][w.dayOfWeek - 1] }))}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={v => compact(v)} tick={{ fontSize: 11 }} width={64} />
                  <Tooltip formatter={(v: number) => money(v)} />
                  <Bar dataKey="expense" name={t.expense} fill="#6366f1" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Top expenses */}
          <div className={card}>
            <h3 className={`${h3} flex items-center gap-2`}><AlertTriangle className="w-4 h-4 text-rose-500" />{t.top}</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2 pr-3">{t.date}</th><th className="pr-3">{t.cats}</th>
                    <th className="pr-3">{t.members}</th><th className="pr-3">{t.note}</th><th className="text-right">{t.amount}</th>
                  </tr>
                </thead>
                <tbody>
                  {r.topExpenses.map(x => (
                    <tr key={x.id} className="border-b border-slate-100 dark:border-slate-800/60">
                      <td className="py-2 pr-3 font-mono">{x.date}</td>
                      <td className="pr-3">{catMap.get(x.categoryId) ? name(catMap.get(x.categoryId)!) : x.categoryId}</td>
                      <td className="pr-3">{memberMap.get(x.memberId) ? name(memberMap.get(x.memberId)!) : ''}</td>
                      <td className="pr-3 max-w-[16rem] truncate">{x.note}{walletMap.get(x.walletId) ? ` · ${name(walletMap.get(x.walletId)!)}` : ''}</td>
                      <td className="text-right font-mono font-semibold tabular-nums">{money(x.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
};
