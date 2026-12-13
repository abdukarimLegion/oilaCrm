package uz.oila.crm;

import java.net.URI;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class OilaCrmApplication {

    public static void main(String[] args) {
        applyDatabaseUrl();
        SpringApplication.run(OilaCrmApplication.class, args);
    }

    /**
     * PaaS platformalar (deployly.app, Railway, Render, Heroku) Postgres ulanishini
     * DATABASE_URL=postgres://user:pass@host:port/db ko'rinishida beradi.
     * Spring JDBC URL kutadi — shu yerda o'giramiz. SPRING_DATASOURCE_URL berilgan bo'lsa, u ustun.
     */
    static void applyDatabaseUrl() {
        String raw = System.getenv("DATABASE_URL");
        if (raw == null || raw.isBlank() || System.getenv("SPRING_DATASOURCE_URL") != null) {
            return;
        }
        if (raw.startsWith("jdbc:")) {
            System.setProperty("spring.datasource.url", raw);
            return;
        }
        URI uri = URI.create(raw.replaceFirst("^postgres(ql)?://", "http://"));
        int port = uri.getPort() > 0 ? uri.getPort() : 5432;
        String jdbc = "jdbc:postgresql://" + uri.getHost() + ":" + port + uri.getPath()
                + (uri.getRawQuery() != null ? "?" + uri.getRawQuery() : "");
        System.setProperty("spring.datasource.url", jdbc);
        String userInfo = uri.getRawUserInfo();
        if (userInfo != null) {
            String[] parts = userInfo.split(":", 2);
            System.setProperty("spring.datasource.username", decode(parts[0]));
            if (parts.length > 1) {
                System.setProperty("spring.datasource.password", decode(parts[1]));
            }
        }
    }

    private static String decode(String s) {
        return java.net.URLDecoder.decode(s, java.nio.charset.StandardCharsets.UTF_8);
    }
}
