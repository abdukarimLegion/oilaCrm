package uz.oila.crm.analytics;

import java.time.LocalDate;
import java.util.List;

/**
 * To'liq moliyaviy tahlil natijasi (GET /api/analytics).
 * Barcha summalar asosiy valyutada (UZS), butun sonlarda.
 */
public record AnalyticsReport(
        LocalDate from,
        LocalDate to,
        LocalDate previousFrom,
        LocalDate previousTo,
        Summary summary,
        Summary previous,
        List<MonthPoint> monthly,
        List<DayPoint> daily,
        List<Slice> categories,
        List<Slice> members,
        List<Slice> wallets,
        List<WeekdayPoint> weekdays,
        List<TopTx> topExpenses,
        List<BudgetUsage> budgets,
        List<Anomaly> anomalies,
        Forecast forecast
) {

    public record Summary(
            long income,
            long expense,
            long net,
            /** (income - expense) / income * 100; income = 0 bo'lsa null. */
            Double savingsRate,
            int txCount,
            long avgDailyExpense,
            long avgExpense,
            long maxExpense
    ) {
    }

    public record MonthPoint(String month, long income, long expense, long net, Double savingsRate) {
    }

    public record DayPoint(LocalDate date, long income, long expense) {
    }

    /**
     * Toifa / a'zo / hamyon kesimidagi ulush.
     * Toifada: type = toifa turi, amount = shu tur bo'yicha summa.
     * A'zo/hamyonda: type = null, amount = xarajat summasi.
     */
    public record Slice(
            String id,
            String nameCyrl,
            String nameLatn,
            String color,
            String type,
            long income,
            long expense,
            long amount,
            int count,
            /** Shu turdagi jami summaga nisbatan, foizda. */
            double share,
            long previousAmount,
            /** O'tgan davrga nisbatan o'zgarish %; o'tgan davr 0 bo'lsa null. */
            Double changePct
    ) {
    }

    /** dayOfWeek: 1 = dushanba ... 7 = yakshanba. */
    public record WeekdayPoint(int dayOfWeek, long expense, int count, long average) {
    }

    public record TopTx(
            String id,
            LocalDate date,
            long amount,
            String categoryId,
            String walletId,
            String memberId,
            String note
    ) {
    }

    /** status: ok | warning (>=80%) | over (>100%). */
    public record BudgetUsage(
            String categoryId,
            String nameCyrl,
            String nameLatn,
            String color,
            long limit,
            long spent,
            double percent,
            String status
    ) {
    }

    public record Anomaly(LocalDate date, long amount, double zScore) {
    }

    /**
     * Joriy oy prognozi (asOf sanasi bo'yicha) va "qancha vaqtga yetadi" ko'rsatkichi.
     */
    public record Forecast(
            String month,
            int daysElapsed,
            int daysInMonth,
            long monthToDateExpense,
            long projectedExpense,
            long monthlyBudgetLimit,
            /** projected - limit; musbat bo'lsa limitdan oshadi. */
            long projectedOverLimit,
            long totalBalance,
            /** Hamyon qoldig'i / o'rtacha kunlik xarajat; xarajat 0 bo'lsa null. */
            Long runwayDays
    ) {
    }
}
