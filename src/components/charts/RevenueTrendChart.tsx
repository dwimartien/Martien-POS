import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { TrendingUp, Calendar, ArrowUpRight, BarChart3 } from 'lucide-react';
import { Invoice } from '../../types';
import { fmtDateShort, rupiah } from '../../utils/helpers';

interface RevenueTrendChartProps {
  invoices: Invoice[];
}

interface DayData {
  dateStr: string;
  displayDate: string;
  dayName: string;
  total: number;
  count: number;
}

export const RevenueTrendChart: React.FC<RevenueTrendChartProps> = ({ invoices }) => {
  const [timeframe, setTimeframe] = useState<'7' | '30'>('7');
  const [hoveredDay, setHoveredDay] = useState<DayData | null>(null);

  const numDays = timeframe === '7' ? 7 : 30;

  // Aggregate past N days of invoice totals
  const chartData = useMemo<DayData[]>(() => {
    const days: DayData[] = [];
    const now = new Date();

    for (let i = numDays - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const startOfDay = d.getTime();
      const endOfDay = startOfDay + 24 * 60 * 60 * 1000;

      const dateStr = d.toISOString().split('T')[0];
      const displayDate = fmtDateShort(d.toISOString());
      const dayName = d.toLocaleDateString('id-ID', { weekday: 'short' });

      // Sum matching invoices
      let dayTotal = 0;
      let dayCount = 0;

      invoices.forEach((inv) => {
        const t = new Date(inv.tanggal).getTime();
        if (t >= startOfDay && t < endOfDay) {
          dayTotal += inv.total || 0;
          dayCount += 1;
        }
      });

      days.push({
        dateStr,
        displayDate,
        dayName,
        total: dayTotal,
        count: dayCount,
      });
    }

    return days;
  }, [invoices, numDays]);

  const maxTotal = useMemo(() => {
    const max = Math.max(...chartData.map((d) => d.total), 0);
    return max > 0 ? max : 500000; // default baseline if 0
  }, [chartData]);

  const totalPeriodRevenue = useMemo(() => {
    return chartData.reduce((s, d) => s + d.total, 0);
  }, [chartData]);

  const avgDailyRevenue = useMemo(() => {
    return totalPeriodRevenue / numDays;
  }, [totalPeriodRevenue, numDays]);

  const peakDay = useMemo(() => {
    return chartData.reduce((prev, curr) => (curr.total > prev.total ? curr : prev), chartData[0]);
  }, [chartData]);

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
      {/* Header with Title and Timeframe Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Grafik Tren Omzet Harian
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Visualisasi dinamika transaksi kasir & pendapatan berjalan
              </p>
            </div>
          </div>
        </div>

        {/* Timeframe Pill Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-full self-start sm:self-auto">
          <button
            onClick={() => setTimeframe('7')}
            className={`px-3.5 py-1 text-xs font-semibold rounded-full transition-all cursor-pointer ${
              timeframe === '7'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            7 Hari Terakhir
          </button>
          <button
            onClick={() => setTimeframe('30')}
            className={`px-3.5 py-1 text-xs font-semibold rounded-full transition-all cursor-pointer ${
              timeframe === '30'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            30 Hari Terakhir
          </button>
        </div>
      </div>

      {/* Period Summary Metric Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 text-xs">
        <div>
          <span className="text-slate-400 text-[10px] block font-semibold uppercase">Total Periode Ini</span>
          <span className="text-sm font-extrabold text-blue-600 dark:text-blue-400 tabular-nums">
            {rupiah(totalPeriodRevenue)}
          </span>
        </div>
        <div>
          <span className="text-slate-400 text-[10px] block font-semibold uppercase">Rata-rata / Hari</span>
          <span className="text-sm font-extrabold text-slate-800 dark:text-slate-200 tabular-nums">
            {rupiah(avgDailyRevenue)}
          </span>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <span className="text-slate-400 text-[10px] block font-semibold uppercase">Omzet Tertinggi</span>
          <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {rupiah(peakDay?.total || 0)} <span className="text-[10px] font-normal text-slate-400">({peakDay?.displayDate})</span>
          </span>
        </div>
      </div>

      {/* Interactive Chart Canvas */}
      <div className="relative pt-6 pb-2 select-none">
        {/* Floating Tooltip */}
        <AnimatePresence>
          {hoveredDay && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.15 }}
              className="absolute top-0 right-4 z-20 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-[11px] font-semibold shadow-xl border border-slate-700 pointer-events-none flex items-center gap-3"
            >
              <div>
                <span className="text-slate-400 block text-[9px] uppercase font-mono">
                  {hoveredDay.dayName}, {hoveredDay.displayDate}
                </span>
                <span className="text-emerald-400 font-bold tabular-nums text-xs">
                  {rupiah(hoveredDay.total)}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-mono border border-slate-700">
                {hoveredDay.count} transaksi
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bar & Trend Visualizer */}
        <div className="h-44 flex items-end gap-1.5 sm:gap-2 px-1 relative">
          {/* Average Revenue Dashed Line */}
          {avgDailyRevenue > 0 && maxTotal > 0 && (
            <div
              className="absolute left-0 right-0 border-b border-dashed border-blue-400/40 pointer-events-none z-10 flex items-center justify-end pr-2"
              style={{ bottom: `${(avgDailyRevenue / maxTotal) * 100}%` }}
            >
              <span className="text-[9px] font-mono font-bold text-blue-500/80 bg-white/80 dark:bg-slate-900/80 px-1 rounded">
                Rata-rata {rupiah(avgDailyRevenue)}
              </span>
            </div>
          )}

          {chartData.map((d) => {
            const heightPercent = maxTotal > 0 ? (d.total / maxTotal) * 100 : 0;
            const isHovered = hoveredDay?.dateStr === d.dateStr;
            const isPeak = peakDay?.dateStr === d.dateStr && peakDay.total > 0;

            return (
              <div
                key={d.dateStr}
                onMouseEnter={() => setHoveredDay(d)}
                onMouseLeave={() => setHoveredDay(null)}
                className="flex-1 flex flex-col items-center h-full justify-end cursor-pointer group relative py-1"
              >
                {/* Bar Element */}
                <div className="w-full flex items-end justify-center h-full">
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max(4, heightPercent)}%` }}
                    transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                    className={`w-full max-w-[28px] rounded-t-lg transition-colors ${
                      isHovered
                        ? 'bg-blue-500 shadow-md shadow-blue-500/40 ring-2 ring-blue-400/50'
                        : isPeak
                        ? 'bg-gradient-to-t from-emerald-600 to-emerald-400 shadow-xs'
                        : d.total > 0
                        ? 'bg-gradient-to-t from-blue-700 to-blue-500 hover:from-blue-600 hover:to-blue-400'
                        : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200'
                    }`}
                  />
                </div>

                {/* Day Label */}
                <span
                  className={`text-[9px] sm:text-[10px] font-mono mt-2 truncate w-full text-center transition-colors ${
                    isHovered
                      ? 'text-blue-600 dark:text-blue-400 font-bold'
                      : 'text-slate-400'
                  }`}
                >
                  {timeframe === '7' ? d.dayName : d.displayDate.split(' ')[0]}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
