import * as React from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { Transaction, TransactionType } from "@bizmate/shared";
import { api, formatMoney } from "../lib/api";
import type { MobilePalette } from "../lib/theme";

export function TransactionsScreen({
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
  const [rows, setRows] = React.useState<Transaction[]>([]);
  const [docMap, setDocMap] = React.useState<Record<string, string>>({});
  const [filter, setFilter] = React.useState<TransactionType | "">("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [txs, docs] = await Promise.all([
        api.listTransactions(businessId, token, { transaction_type: filter }),
        api.listDocuments(businessId, token).catch(() => []),
      ]);
      const map: Record<string, string> = {};
      for (const d of docs) {
        if (d.transaction_id) map[d.transaction_id] = d.id;
      }
      setRows(txs);
      setDocMap(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load transactions.");
    } finally {
      setLoading(false);
    }
  }, [businessId, token, filter]);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function openReceipt(docId: string) {
    try {
      const res = await api.getDocumentSignedUrl(businessId, token, docId);
      await Linking.openURL(res.signed_url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to open receipt.");
    }
  }

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} />}
    >
      <View style={styles.filterRow}>
        {(
          [
            { label: "All", value: "" },
            { label: "Sales", value: "sale" },
            { label: "Expenses", value: "expense" },
          ] as const
        ).map((item) => (
          <Pressable
            key={item.label}
            onPress={() => setFilter(item.value)}
            style={[
              styles.chip,
              {
                backgroundColor: filter === item.value ? palette.primary : palette.card,
                borderColor: palette.border,
              },
            ]}
          >
            <Text
              style={{
                color: filter === item.value ? palette.primaryText : palette.text,
                fontWeight: "600",
                fontSize: 12,
              }}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {error ? <Text style={{ color: palette.danger }}>{error}</Text> : null}

      {loading && rows.length === 0 ? (
        <ActivityIndicator color={palette.primary} style={{ marginTop: 24 }} />
      ) : rows.length === 0 ? (
        <Text style={{ color: palette.muted, textAlign: "center", marginTop: 24 }}>
          No transactions recorded.
        </Text>
      ) : (
        rows.map((tx) => (
          <View
            key={tx.id}
            style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: palette.text, fontWeight: "700", fontSize: 14 }}>
                {tx.description}
              </Text>
              <Text style={{ color: palette.muted, fontSize: 12, marginTop: 2 }}>
                {tx.transaction_date} · {tx.category}
              </Text>
              {docMap[tx.id] ? (
                <Pressable onPress={() => void openReceipt(docMap[tx.id])} style={{ marginTop: 6 }}>
                  <Text style={{ color: palette.primary, fontSize: 12, fontWeight: "600" }}>
                    View receipt →
                  </Text>
                </Pressable>
              ) : null}
            </View>
            <Text
              style={{
                color: tx.transaction_type === "sale" ? palette.primary : palette.text,
                fontWeight: "700",
                fontSize: 14,
              }}
            >
              {tx.transaction_type === "sale" ? "+" : "-"}
              {formatMoney(tx.amount, currency)}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 10 },
  filterRow: { flexDirection: "row", gap: 8, marginBottom: 4 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
});
