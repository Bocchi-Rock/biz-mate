import * as React from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { DashboardSummary } from "@bizmate/shared";
import { api, formatMoney } from "../lib/api";
import { translateMobileText } from "../lib/i18n";
import type { MobilePalette, ThemeMode } from "../lib/theme";

export function DashboardScreen({
  palette,
  theme,
  language,
  businessId,
  currency,
  token,
  onGoCapture,
  onGoTransactions,
}: {
  palette: MobilePalette;
  theme: ThemeMode;
  language: import("@bizmate/shared").AppLanguage;
  businessId: string;
  currency: string;
  token: string;
  onGoCapture: () => void;
  onGoTransactions: () => void;
}) {
  const t = (source: string, values?: Readonly<Record<string, string | number>>) =>
    translateMobileText(language, source, values);
  const [summary, setSummary] = React.useState<DashboardSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [todayIso] = React.useState(() =>
    new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10)
  );

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSummary(await api.getDashboardSummary(businessId, token));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to load dashboard."));
    } finally {
      setLoading(false);
    }
  }, [businessId, token]);

  React.useEffect(() => {
    void load();
  }, [load]);

  if (loading && !summary) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={palette.primary} size="large" />
      </View>
    );
  }

  const monthIso = todayIso.slice(0, 7);
  const todayPoint = summary?.daily_series.find((point) => point.date === todayIso);
  const monthPoint = summary?.monthly_series.find((point) => point.month === monthIso);
  const series = summary?.daily_series.slice(-10) ?? [];
  const maxSeriesValue = series.reduce(
    (max, point) => Math.max(max, Number(point.sales), Number(point.expenses)),
    0
  );
  const isNegative = summary?.operating_result.startsWith("-") ?? false;

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} />}
    >
      {error ? (
        <View style={[styles.alert, { backgroundColor: "#fff1f2", borderColor: palette.danger }]}>
          <Text style={{ color: palette.danger, fontSize: 13 }}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.buttonRow}>
        <Pressable onPress={onGoCapture} style={[styles.button, { backgroundColor: palette.primary }]}>
          <Text style={{ color: palette.primaryText, fontWeight: "700", fontSize: 11 }}>{t("AI Capture")}</Text>
        </Pressable>
        <Pressable onPress={onGoTransactions} style={[styles.headerOutlineButton, { borderColor: palette.border }]}>
          <Text style={{ color: palette.text, fontWeight: "700", fontSize: 11 }}>{t("Manage transactions")}</Text>
        </Pressable>
      </View>

      <View style={styles.pulseGrid}>
        {[
          {
            title: t("Today ({date})", { date: todayIso }),
            point: todayPoint,
            accent: palette.accent,
          },
          {
            title: t("This Month ({month})", { month: monthIso }),
            point: monthPoint,
            accent: palette.secondary,
          },
        ].map((item) => (
          <View
            key={item.title}
            style={[styles.pulseCard, { backgroundColor: palette.card, borderColor: palette.border }]}
          >
            <Text style={[styles.pulseLabel, { color: palette.muted }]}>{item.title}</Text>
            <View style={styles.pulseValues}>
              <Text style={{ color: palette.text, fontSize: 12, fontWeight: "600", flexShrink: 1 }}>
                +{formatMoney(item.point?.sales ?? "0.00", currency)} / -
                {formatMoney(item.point?.expenses ?? "0.00", currency)}
              </Text>
              <Text style={[styles.pulseResult, { backgroundColor: item.accent, color: palette.text }]}>
                {formatMoney(item.point?.operating_result ?? "0.00", currency)}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.kpiGrid}>
        {[
          { label: "Recorded Sales", value: formatMoney(summary?.total_sales ?? "0.00", currency), color: palette.primary, detail: "Confirmed sales revenue" },
          { label: "Recorded Expenses", value: formatMoney(summary?.total_expenses ?? "0.00", currency), color: palette.danger, detail: "Confirmed operating expenses" },
          { label: "Operating Result", value: formatMoney(summary?.operating_result ?? "0.00", currency), color: isNegative ? palette.danger : palette.primary, detail: summary?.operating_result_note ?? "" },
          { label: "Transactions", value: String(summary?.transaction_count ?? 0), color: palette.text, detail: "Confirmed business records" },
        ].map((item) => (
          <View
            key={item.label}
            style={[styles.kpiCard, { backgroundColor: palette.card, borderColor: palette.border }]}
          >
            <Text style={[styles.kpiLabel, { color: palette.muted }]}>{t(item.label)}</Text>
            <Text style={[styles.kpiValue, { color: item.color }]}>{item.value}</Text>
            <Text style={[styles.kpiDetail, { color: palette.muted }]}>
              {item.label === "Operating Result" ? item.detail : t(item.detail)}
            </Text>
          </View>
        ))}
      </View>

      <View style={[styles.section, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>{t("Daily Sales vs. Expenses")}</Text>
        <Text style={[styles.sectionDescription, { color: palette.muted }]}>
          {t("Based on confirmed records (latest {count} active days).", { count: series.length })}
        </Text>
        {series.length === 0 ? (
          <Text style={[styles.empty, { color: palette.muted }]}>
            {t("Record a sale or expense in Transactions to visualize daily activity.")}
          </Text>
        ) : (
          <>
            <View style={styles.legend}>
              <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "600" }}>■ {t("Sales")}</Text>
              <Text style={{ color: palette.danger, fontSize: 11, fontWeight: "600" }}>■ {t("Expenses")}</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator
              persistentScrollbar
              indicatorStyle={theme === "dark" ? "white" : "black"}
              nestedScrollEnabled
            >
              <View style={[styles.chart, { width: 520, borderBottomColor: palette.border }]}>
                {series.map((point) => {
                  const salesHeight = maxSeriesValue > 0
                    ? Math.max((Number(point.sales) / maxSeriesValue) * 100, Number(point.sales) > 0 ? 6 : 0)
                    : 0;
                  const expenseHeight = maxSeriesValue > 0
                    ? Math.max((Number(point.expenses) / maxSeriesValue) * 100, Number(point.expenses) > 0 ? 6 : 0)
                    : 0;
                  return (
                    <View key={point.date} style={styles.chartColumn}>
                      <View style={styles.barGroup}>
                        <View style={[styles.bar, { height: `${salesHeight}%`, backgroundColor: palette.primary }]} />
                        <View style={[styles.bar, { height: `${expenseHeight}%`, backgroundColor: palette.danger }]} />
                      </View>
                      <Text style={[styles.chartDate, { color: palette.muted }]}>{point.date.slice(5)}</Text>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </>
        )}
      </View>

      <View style={[styles.section, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <View style={styles.sectionHeader}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>{t("Recent Transactions")}</Text>
            <Text style={[styles.sectionDescription, { color: palette.muted }]}>
              {t("Latest confirmed sales and expenses.")}
            </Text>
          </View>
          <Pressable onPress={onGoTransactions} style={[styles.outlineButton, { borderColor: palette.border }]}>
            <Text style={{ color: palette.text, fontWeight: "600", fontSize: 11 }}>{t("View all")}</Text>
          </Pressable>
        </View>
        {(summary?.recent_transactions ?? []).length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={[styles.empty, { color: palette.muted }]}>
              {t("No transactions recorded yet. Add one manually or use AI Capture.")}
            </Text>
            <Pressable onPress={onGoCapture} style={[styles.button, { backgroundColor: palette.primary }]}>
              <Text style={{ color: palette.primaryText, fontWeight: "700", fontSize: 12 }}>{t("Open AI Capture")}</Text>
            </Pressable>
          </View>
        ) : (
          (summary?.recent_transactions ?? []).map((transaction) => (
            <View key={transaction.id} style={[styles.txRow, { borderTopColor: palette.border }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={2} style={{ color: palette.text, fontWeight: "600", fontSize: 13 }}>{transaction.description}</Text>
                <Text style={{ color: palette.muted, fontSize: 11, marginTop: 2 }}>
                  {transaction.transaction_date} · {t(transaction.category)}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end", flexShrink: 0 }}>
                <Text numberOfLines={1} style={{ color: transaction.transaction_type === "sale" ? palette.primary : palette.text, fontWeight: "700", fontSize: 12 }}>
                  {transaction.transaction_type === "sale" ? "+" : "-"}{formatMoney(transaction.amount, currency)}
                </Text>
                <Text style={{ color: palette.muted, fontSize: 10, marginTop: 2 }}>{t(transaction.transaction_type === "sale" ? "Sale" : "Expense")}</Text>
              </View>
            </View>
          ))
        )}
      </View>

      <View style={[styles.section, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>{t("Expense Breakdown")}</Text>
        <Text style={[styles.sectionDescription, { color: palette.muted }]}>
          {t("Category share based on confirmed expense records.")}
        </Text>
        {(summary?.expense_breakdown ?? []).length === 0 ? (
          <Text style={[styles.empty, { color: palette.muted }]}>
            {t("Confirmed expenses will be grouped here by category.")}
          </Text>
        ) : (
          (summary?.expense_breakdown ?? []).map((item) => (
            <View key={item.category} style={styles.breakdownItem}>
              <View style={styles.breakdownLabelRow}>
                <Text style={{ flex: 1, minWidth: 100, color: palette.text, fontWeight: "600", fontSize: 12 }}>
                  {t(item.category)} ({item.count})
                </Text>
                <Text style={{ flexShrink: 1, color: palette.muted, fontSize: 11, textAlign: "right" }}>
                  {formatMoney(item.total, currency)} ({item.percentage}%)
                </Text>
              </View>
              <View style={[styles.track, { backgroundColor: palette.secondary }]}>
                <View style={[styles.progress, { width: `${Math.min(Number(item.percentage), 100)}%`, backgroundColor: palette.primary }]} />
              </View>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20 },
  scroll: { padding: 16, gap: 14 },
  alert: { borderWidth: 1, borderRadius: 12, padding: 12 },
  pulseGrid: { gap: 10 },
  pulseCard: { borderWidth: 1, borderRadius: 15, padding: 14, gap: 8 },
  pulseLabel: { fontSize: 10, fontWeight: "700", textTransform: "uppercase" },
  pulseValues: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  pulseResult: { borderRadius: 999, overflow: "hidden", paddingHorizontal: 9, paddingVertical: 5, fontSize: 11, fontWeight: "700" },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 10 },
  kpiCard: { width: "100%", borderWidth: 1, borderRadius: 16, padding: 13 },
  kpiLabel: { fontSize: 11, fontWeight: "600" },
  kpiValue: { fontSize: 17, fontWeight: "700", marginTop: 7 },
  kpiDetail: { fontSize: 10, marginTop: 4 },
  section: { borderWidth: 1, borderRadius: 16, padding: 15 },
  sectionTitle: { fontSize: 15, fontWeight: "700" },
  sectionDescription: { fontSize: 11, marginTop: 3, marginBottom: 8 },
  empty: { fontSize: 12, textAlign: "center", paddingVertical: 16 },
  legend: { flexDirection: "row", gap: 12, marginTop: 10 },
  chart: { flexDirection: "row", height: 160, alignItems: "flex-end", justifyContent: "space-between", gap: 3, borderBottomWidth: 1, paddingTop: 12, paddingBottom: 5 },
  chartColumn: { flex: 1, alignItems: "center", height: "100%", justifyContent: "flex-end" },
  barGroup: { flex: 1, width: "100%", flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 2 },
  bar: { width: 7, minHeight: 0, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  chartDate: { fontSize: 8, marginTop: 5 },
  sectionHeader: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 },
  buttonRow: { flexDirection: "row", gap: 8 },
  headerOutlineButton: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 },
  outlineButton: { borderWidth: 1, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 7 },
  emptyState: { alignItems: "center" },
  button: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 },
  txRow: { flexDirection: "row", alignItems: "center", borderTopWidth: 1, paddingVertical: 10, gap: 8 },
  breakdownItem: { gap: 5, marginTop: 10 },
  breakdownLabelRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", gap: 6 },
  track: { height: 7, borderRadius: 5, overflow: "hidden" },
  progress: { height: "100%", borderRadius: 5 },
});
