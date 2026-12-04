package uz.oila.crm.analytics;

import uz.oila.crm.analytics.AnalyticsReport.*;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Sof hisoblash mantig'i (Spring/JPA'siz) — oson test qilinadi.
 */
public final class AnalyticsCalculator {

    /** Anomaliya: kunlik xarajat o'rtacha + Z * sigma dan katta. */
    static final double ANOMALY_Z = 2.0;
    static final int TOP_N = 10;
    static final int MAX_DAILY_RANGE_DAYS = 366;

    public record Tx(String id, LocalDate date, long amount, String type,
                     String categoryId, String walletId, String memberId, String note) {
    }

    public record Meta(String id, String nameCyrl, String nameLatn, String color, Long monthlyBudget) {
    }

    private AnalyticsCalculator() {
    }

    public static AnalyticsReport calculate(
            LocalDate from, LocalDate to, LocalDate asOf,
            List<Tx> txs,
            Map<String, Meta> categories, Map<String, String> categoryTypes,
            Map<String, Meta> members, Map<String, Meta> wallets,
            long totalBalance, long monthlyBudgetLimit) {

        if (from.isAfter(to)) throw new IllegalArgumentException("from > to");

        long len = ChronoUnit.DAYS.between(from, to) + 1;
        LocalDate prevTo = from.minusDays(1);
        LocalDate prevFrom = prevTo.minusDays(len - 1);

        List<Tx> cur = txs.stream().filter(t -> in(t.date(), from, to)).toList();
        List<Tx> prev = txs.stream().filter(t -> in(t.date(), prevFrom, prevTo)).toList();

        Summary summary = summarize(cur, len);
        Summary previous = summarize(prev, len);

        return new AnalyticsReport(
                from, to, prevFrom, prevTo, summary, previous,
                monthly(cur, from, to),
                len <= MAX_DAILY_RANGE_DAYS ? daily(cur, from, to) : List.of(),
                slices(cur, prev, Tx::categoryId, categories, categoryTypes, true),
                slices(cur, prev, Tx::memberId, members, Map.of(), false),
                slices(cur, prev, Tx::walletId, wallets, Map.of(), false),
                weekdays(cur),
                top(cur),
                budgets(txs, categories, asOf),
                anomalies(cur),
                forecast(txs, asOf, totalBalance, monthlyBudgetLimit, summary.avgDailyExpense())
        );
    }

    // ---------- summary ----------

    static Summary summarize(List<Tx> txs, long days) {
        long income = 0, expense = 0, max = 0;
        int expenseCount = 0;
        for (Tx t : txs) {
            if (isIncome(t)) {
                income += t.amount();
            } else {
                expense += t.amount();
                expenseCount++;
                max = Math.max(max, t.amount());
            }
        }
        return new Summary(income, expense, income - expense, rate(income, expense), txs.size(),
                days > 0 ? Math.round((double) expense / days) : 0,
                expenseCount > 0 ? Math.round((double) expense / expenseCount) : 0,
                max);
    }

    static Double rate(long income, long expense) {
        return income > 0 ? round1((income - expense) * 100.0 / income) : null;
    }

    // ---------- time series ----------

    static List<MonthPoint> monthly(List<Tx> txs, LocalDate from, LocalDate to) {
        Map<YearMonth, long[]> sums = new TreeMap<>();
        for (YearMonth m = YearMonth.from(from); !m.isAfter(YearMonth.from(to)); m = m.plusMonths(1)) {
            sums.put(m, new long[2]);
        }
        for (Tx t : txs) {
            sums.get(YearMonth.from(t.date()))[isIncome(t) ? 0 : 1] += t.amount();
        }
        List<MonthPoint> out = new ArrayList<>();
        sums.forEach((m, v) -> out.add(new MonthPoint(m.toString(), v[0], v[1], v[0] - v[1], rate(v[0], v[1]))));
        return out;
    }

    static List<DayPoint> daily(List<Tx> txs, LocalDate from, LocalDate to) {
        Map<LocalDate, long[]> sums = new TreeMap<>();
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) sums.put(d, new long[2]);
        for (Tx t : txs) sums.get(t.date())[isIncome(t) ? 0 : 1] += t.amount();
        List<DayPoint> out = new ArrayList<>();
        sums.forEach((d, v) -> out.add(new DayPoint(d, v[0], v[1])));
        return out;
    }

    static List<WeekdayPoint> weekdays(List<Tx> txs) {
        long[] sum = new long[8];
        int[] cnt = new int[8];
        for (Tx t : txs) {
            if (isIncome(t)) continue;
            int d = t.date().getDayOfWeek().getValue();
            sum[d] += t.amount();
            cnt[d]++;
        }
        List<WeekdayPoint> out = new ArrayList<>();
        for (DayOfWeek dow : DayOfWeek.values()) {
            int d = dow.getValue();
            out.add(new WeekdayPoint(d, sum[d], cnt[d], cnt[d] > 0 ? Math.round((double) sum[d] / cnt[d]) : 0));
        }
        return out;
    }

    // ---------- breakdowns ----------

    static List<Slice> slices(List<Tx> cur, List<Tx> prev, Function<Tx, String> key,
                              Map<String, Meta> meta, Map<String, String> types, boolean byType) {
        Map<String, long[]> c = new HashMap<>(); // [income, expense, count]
        for (Tx t : cur) {
            long[] a = c.computeIfAbsent(key.apply(t), k -> new long[3]);
            a[isIncome(t) ? 0 : 1] += t.amount();
            a[2]++;
        }
        Map<String, long[]> p = new HashMap<>();
        for (Tx t : prev) {
            long[] a = p.computeIfAbsent(key.apply(t), k -> new long[2]);
            a[isIncome(t) ? 0 : 1] += t.amount();
        }

        // Ulush hisobi uchun jami: kategoriyada tur bo'yicha, boshqalarda xarajat
        Map<String, Long> totals = new HashMap<>();
        c.forEach((id, a) -> {
            String ty = byType ? types.getOrDefault(id, "expense") : null;
            totals.merge(String.valueOf(ty), amountOf(a, ty), Long::sum);
        });

        List<Slice> out = new ArrayList<>();
        c.forEach((id, a) -> {
            String ty = byType ? types.getOrDefault(id, "expense") : null;
            long amount = amountOf(a, ty);
            long[] pa = p.get(id);
            long prevAmount = pa == null ? 0 : amountOf(new long[]{pa[0], pa[1]}, ty);
            long total = totals.getOrDefault(String.valueOf(ty), 0L);
            Meta m = meta.get(id);
            out.add(new Slice(id,
                    m != null ? m.nameCyrl() : id, m != null ? m.nameLatn() : id,
                    m != null && m.color() != null ? m.color() : "#64748B",
                    ty, a[0], a[1], amount, (int) a[2],
                    total > 0 ? round1(amount * 100.0 / total) : 0,
                    prevAmount,
                    prevAmount > 0 ? round1((amount - prevAmount) * 100.0 / prevAmount) : null));
        });
        out.sort(Comparator.comparingLong(Slice::amount).reversed());
        return out;
    }

    private static long amountOf(long[] a, String type) {
        return "income".equals(type) ? a[0] : a[1];
    }

    static List<TopTx> top(List<Tx> txs) {
        return txs.stream()
                .filter(t -> !isIncome(t))
                .sorted(Comparator.comparingLong(Tx::amount).reversed())
                .limit(TOP_N)
                .map(t -> new TopTx(t.id(), t.date(), t.amount(), t.categoryId(), t.walletId(), t.memberId(), t.note()))
                .toList();
    }

    // ---------- budgets / anomalies / forecast ----------

    /** Joriy (asOf) oy bo'yicha toifa limitlaridan foydalanish. */
    static List<BudgetUsage> budgets(List<Tx> all, Map<String, Meta> categories, LocalDate asOf) {
        YearMonth ym = YearMonth.from(asOf);
        Map<String, Long> spent = all.stream()
                .filter(t -> !isIncome(t) && YearMonth.from(t.date()).equals(ym))
                .collect(Collectors.groupingBy(Tx::categoryId, Collectors.summingLong(Tx::amount)));

        List<BudgetUsage> out = new ArrayList<>();
        for (Meta c : categories.values()) {
            if (c.monthlyBudget() == null || c.monthlyBudget() <= 0) continue;
            long s = spent.getOrDefault(c.id(), 0L);
            double pct = round1(s * 100.0 / c.monthlyBudget());
            out.add(new BudgetUsage(c.id(), c.nameCyrl(), c.nameLatn(), c.color(), c.monthlyBudget(), s, pct,
                    pct > 100 ? "over" : pct >= 80 ? "warning" : "ok"));
        }
        out.sort(Comparator.comparingDouble(BudgetUsage::percent).reversed());
        return out;
    }

    /** Kunlik xarajati o'rtacha + 2σ dan katta bo'lgan kunlar (xarajat bo'lgan kunlar bo'yicha). */
    static List<Anomaly> anomalies(List<Tx> txs) {
        Map<LocalDate, Long> perDay = txs.stream().filter(t -> !isIncome(t))
                .collect(Collectors.groupingBy(Tx::date, Collectors.summingLong(Tx::amount)));
        if (perDay.size() < 5) return List.of();
        double mean = perDay.values().stream().mapToLong(Long::longValue).average().orElse(0);
        double var = perDay.values().stream().mapToDouble(v -> (v - mean) * (v - mean)).sum() / perDay.size();
        double sd = Math.sqrt(var);
        if (sd == 0) return List.of();
        List<Anomaly> out = new ArrayList<>();
        perDay.forEach((d, v) -> {
            double z = (v - mean) / sd;
            if (z >= ANOMALY_Z) out.add(new Anomaly(d, v, round1(z)));
        });
        out.sort(Comparator.comparingDouble(Anomaly::zScore).reversed());
        return out;
    }

    static Forecast forecast(List<Tx> all, LocalDate asOf, long totalBalance, long limit, long avgDailyExpense) {
        YearMonth ym = YearMonth.from(asOf);
        long mtd = all.stream()
                .filter(t -> !isIncome(t) && YearMonth.from(t.date()).equals(ym) && !t.date().isAfter(asOf))
                .mapToLong(Tx::amount).sum();
        int elapsed = asOf.getDayOfMonth();
        int dim = ym.lengthOfMonth();
        long projected = Math.round((double) mtd / elapsed * dim);
        return new Forecast(ym.toString(), elapsed, dim, mtd, projected, limit,
                limit > 0 ? projected - limit : 0,
                totalBalance,
                avgDailyExpense > 0 ? totalBalance / avgDailyExpense : null);
    }

    // ---------- helpers ----------

    private static boolean isIncome(Tx t) {
        return "income".equals(t.type());
    }

    private static boolean in(LocalDate d, LocalDate from, LocalDate to) {
        return !d.isBefore(from) && !d.isAfter(to);
    }

    static double round1(double v) {
        return Math.round(v * 10.0) / 10.0;
    }
}
