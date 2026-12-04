package uz.oila.crm.analytics;

import org.junit.jupiter.api.Test;
import uz.oila.crm.analytics.AnalyticsCalculator.Meta;
import uz.oila.crm.analytics.AnalyticsCalculator.Tx;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class AnalyticsCalculatorTest {

    private static final Map<String, Meta> CATS = Map.of(
            "food", new Meta("food", "Овқат", "Ovqat", "#f00", 1_000L),
            "salary", new Meta("salary", "Маош", "Maosh", "#0f0", null));
    private static final Map<String, String> TYPES = Map.of("food", "expense", "salary", "income");
    private static final Map<String, Meta> MEM = Map.of("m1", new Meta("m1", "Ота", "Ota", "#00f", null));
    private static final Map<String, Meta> WAL = Map.of("w1", new Meta("w1", "Нақд", "Naqd", "#999", null));

    private static Tx tx(String date, long amount, String type, String cat) {
        return new Tx("t" + date + amount, LocalDate.parse(date), amount, type, cat, "w1", "m1", null);
    }

    private static AnalyticsReport run(LocalDate from, LocalDate to, LocalDate asOf, List<Tx> txs) {
        return AnalyticsCalculator.calculate(from, to, asOf, txs, CATS, TYPES, MEM, WAL, 10_000, 5_000);
    }

    @Test
    void summaryAndPreviousPeriodComparison() {
        List<Tx> txs = List.of(
                tx("2026-02-05", 1000, "income", "salary"),
                tx("2026-02-10", 400, "expense", "food"),
                tx("2026-01-05", 500, "expense", "food"));
        var r = run(LocalDate.parse("2026-02-01"), LocalDate.parse("2026-02-28"), LocalDate.parse("2026-02-28"), txs);

        assertEquals(1000, r.summary().income());
        assertEquals(400, r.summary().expense());
        assertEquals(600, r.summary().net());
        assertEquals(60.0, r.summary().savingsRate());
        assertEquals(LocalDate.parse("2026-01-04"), r.previousFrom());
        assertEquals(500, r.previous().expense());
        var food = r.categories().stream().filter(s -> s.id().equals("food")).findFirst().orElseThrow();
        assertEquals(-20.0, food.changePct());
        assertEquals(100.0, food.share());
    }

    @Test
    void noIncomeGivesNullSavingsRateAndMonthsAreZeroFilled() {
        var r = run(LocalDate.parse("2026-01-15"), LocalDate.parse("2026-03-10"), LocalDate.parse("2026-03-10"),
                List.of(tx("2026-01-20", 10, "expense", "food")));
        assertNull(r.summary().savingsRate());
        assertEquals(List.of("2026-01", "2026-02", "2026-03"), r.monthly().stream().map(m -> m.month()).toList());
        assertEquals(0, r.monthly().get(1).expense());
    }

    @Test
    void budgetStatusThresholds() {
        var r = run(LocalDate.parse("2026-03-01"), LocalDate.parse("2026-03-31"), LocalDate.parse("2026-03-20"),
                List.of(tx("2026-03-02", 900, "expense", "food")));
        var b = r.budgets().get(0);
        assertEquals(90.0, b.percent());
        assertEquals("warning", b.status());
    }

    @Test
    void forecastProjectsMonthEnd() {
        var r = run(LocalDate.parse("2026-03-01"), LocalDate.parse("2026-03-31"), LocalDate.parse("2026-03-10"),
                List.of(tx("2026-03-02", 1000, "expense", "food")));
        assertEquals(3100, r.forecast().projectedExpense());
        assertEquals(-1900, r.forecast().projectedOverLimit());
    }

    @Test
    void detectsSpendingSpike() {
        List<Tx> txs = new ArrayList<>();
        for (int d = 1; d <= 20; d++) txs.add(tx("2026-03-" + String.format("%02d", d), 100, "expense", "food"));
        txs.add(tx("2026-03-21", 5000, "expense", "food"));
        var r = run(LocalDate.parse("2026-03-01"), LocalDate.parse("2026-03-31"), LocalDate.parse("2026-03-31"), txs);
        assertEquals(1, r.anomalies().size());
        assertEquals(LocalDate.parse("2026-03-21"), r.anomalies().get(0).date());
    }

    @Test
    void rejectsInvertedRange() {
        assertThrows(IllegalArgumentException.class,
                () -> run(LocalDate.parse("2026-03-02"), LocalDate.parse("2026-03-01"), LocalDate.now(), List.of()));
    }
}
