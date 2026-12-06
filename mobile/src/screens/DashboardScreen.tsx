import * as React from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { DashboardSummary } from "@bizmate/shared";
import { api, formatMoney } from "../lib/api";
import type { MobilePalette } from "../lib/theme";

export function DashboardScreen({
  palette,
  businessId,
  currency,
  token,
}: {
  palette: MobilePalette;
  businessId: string;
  currency: string;
  token: string;
}) {
  const [summary, setSummary] = React.useState<DashboardSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getDashboardSummary(businessId, token);
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load dashboard.");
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

  if (error && !summary) {
    return (
      <View style={styles.center}>
        <Text style={{ color: palette.danger }}>{error}</Text>
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} />}
    >
      <View style={styles.kpiGrid}>
        <View style={[styles.kpiCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.kpiLabel, { color: palette.muted }]}>Sales</Text>
          <Text style={[styles.kpiVal, { color: palette.primary }]}>
            {formatMoney(summary?.total_sales ?? "0.00", currency)}
          </Text>
        </View>
        <View style={[styles.kpiCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.kpiLabel, { color: palette.muted }]}>Expenses</Text>
          <Text style={[styles.kpiVal, { color: palette.danger }]}>
            {formatMoney(summary?.total_expenses ?? "0.00", currency)}
          </Text>
        </View>
        <View style={[styles.kpiCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.kpiLabel, { color: palette.muted }]}>Operating Result</Text>
          <Text style={[styles.kpiVal, { color: palette.text }]}>
            {formatMoney(summary?.operating_result ?? "0.00", currency)}
          </Text>
        </View>
        <View style={[styles.kpiCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.kpiLabel, { color: palette.muted }]}>Transactions</Text>
          <Text style={[styles.kpiVal, { color: palette.text }]}>
            {summary?.transaction_count ?? 0}
          </Text>
        </View>
      </View>

      <View style={[styles.section, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Recent Transactions</Text>
        {(summary?.recent_transactions ?? []).length === 0 ? (
          <Text style={{ color: palette.muted, fontSize: 13 }}>
            No confirmed transactions yet. Tap Capture to add your first one.
          </Text>
        ) : (
          summary!.recent_transactions.map((tx) => (
            <View key={tx.id} style={[styles.txRow, { borderTopColor: palette.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.text, fontWeight: "600", fontSize: 14 }}>
                  {tx.description}
                </Text>
                <Text style={{ color: palette.muted, fontSize: 12 }}>
                  {tx.transaction_date} · {tx.category}
                </Text>
              </View>
              <Text
                style={{
                  color: tx.transaction_type === "sale" ? palette.primary : palette.text,
                  fontWeight: "700",
                  fontSize: 13,
                }}
              >
                {tx.transaction_type === "sale" ? "+" : "-"}
                {formatMoney(tx.amount, currency)}
              </Text>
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
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  kpiCard: { width: "48%", borderWidth: 1, borderRadius: 16, padding: 14 },
  kpiLabel: { fontSize: 12, fontWeight: "600" },
  kpiVal: { fontSize: 17, fontWeight: "700", marginTop: 6 },
  section: { borderWidth: 1, borderRadius: 16, padding: 16 },
  sectionTitle: { fontSize: 16, fontWeight: "700", marginBottom: 10 },
  txRow: { flexDirection: "row", alignItems: "center", borderTopWidth: 1, paddingVertical: 10, gap: 10 },
});
