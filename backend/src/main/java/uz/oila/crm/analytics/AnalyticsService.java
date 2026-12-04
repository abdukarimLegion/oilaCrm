package uz.oila.crm.analytics;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import uz.oila.crm.analytics.AnalyticsCalculator.Meta;
import uz.oila.crm.analytics.AnalyticsCalculator.Tx;
import uz.oila.crm.domain.Category;
import uz.oila.crm.domain.FamilyMember;
import uz.oila.crm.domain.Wallet;
import uz.oila.crm.repo.CategoryRepository;
import uz.oila.crm.repo.FamilyMemberRepository;
import uz.oila.crm.repo.TransactionRepository;
import uz.oila.crm.repo.WalletRepository;
import uz.oila.crm.service.SettingService;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AnalyticsService {

    /** So'rov oralig'i chegarasi (kun). */
    static final long MAX_RANGE_DAYS = 366L * 5;

    private final TransactionRepository transactions;
    private final CategoryRepository categories;
    private final FamilyMemberRepository members;
    private final WalletRepository wallets;
    private final SettingService settings;

    @Transactional(readOnly = true)
    public AnalyticsReport report(LocalDate from, LocalDate to) {
        LocalDate today = LocalDate.now();
        if (to == null) to = today;
        if (from == null) from = to.minusMonths(5).withDayOfMonth(1);
        if (from.isAfter(to)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "'from' sanasi 'to' dan keyin bo'lmasligi kerak");
        }
        long len = ChronoUnit.DAYS.between(from, to) + 1;
        if (len > MAX_RANGE_DAYS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Oraliq 5 yildan oshmasligi kerak");
        }

        // Joriy davr + xuddi shunday uzunlikdagi oldingi davr (+ budjet/prognoz uchun joriy oy)
        LocalDate prevFrom = from.minusDays(len);
        LocalDate loadFrom = prevFrom.isBefore(today.withDayOfMonth(1)) ? prevFrom : today.withDayOfMonth(1);
        LocalDate loadTo = to.isAfter(today) ? to : today;

        List<Tx> txs = transactions.findByDateBetween(loadFrom, loadTo).stream()
                .map(t -> new Tx(t.getId(), t.getDate(), t.getAmount(), t.getType(),
                        t.getCategoryId(), t.getWalletId(), t.getMemberId(), t.getNote()))
                .toList();

        Map<String, Meta> cats = new LinkedHashMap<>();
        Map<String, String> types = new LinkedHashMap<>();
        for (Category c : categories.findAll()) {
            cats.put(c.getId(), new Meta(c.getId(), c.getNameCyrl(), c.getNameLatn(), c.getColor(), c.getMonthlyBudget()));
            types.put(c.getId(), c.getType());
        }
        Map<String, Meta> mem = new LinkedHashMap<>();
        for (FamilyMember m : members.findAll()) {
            mem.put(m.getId(), new Meta(m.getId(), m.getNameCyrl(), m.getNameLatn(), m.getAvatarColor(), null));
        }
        Map<String, Meta> wal = new LinkedHashMap<>();
        long totalBalance = 0;
        for (Wallet w : wallets.findAll()) {
            wal.put(w.getId(), new Meta(w.getId(), w.getNameCyrl(), w.getNameLatn(), w.getColor(), null));
            totalBalance += w.getBalance();
        }

        return AnalyticsCalculator.calculate(from, to, today, txs, cats, types, mem, wal,
                totalBalance, settings.getLong("monthly_budget_limit", 6_500_000));
    }
}
