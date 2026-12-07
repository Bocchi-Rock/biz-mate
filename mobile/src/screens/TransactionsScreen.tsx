import * as React from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  EXPENSE_CATEGORIES,
  SALE_CATEGORIES,
  type AppLanguage,
  type Transaction,
  type TransactionType,
} from "@bizmate/shared";
import { api, formatMoney } from "../lib/api";
import { translateMobileText } from "../lib/i18n";
import type { MobilePalette } from "../lib/theme";

interface FormState {
  transaction_type: TransactionType;
  amount: string;
  category: string;
  transaction_date: string;
  description: string;
}

export function TransactionsScreen({
  palette,
  language,
  businessId,
  currency,
  token,
  onGoCapture,
}: {
  palette: MobilePalette;
  language: AppLanguage;
  businessId: string;
  currency: string;
  token: string;
  onGoCapture: () => void;
}) {
  const t = (source: string, values?: Readonly<Record<string, string | number>>) =>
    translateMobileText(language, source, values);
  const [today] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [rows, setRows] = React.useState<Transaction[]>([]);
  const [docMap, setDocMap] = React.useState<Record<string, string>>({});
  const [filter, setFilter] = React.useState<TransactionType | "">("");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);
  const [showForm, setShowForm] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<FormState>({
    transaction_type: "sale",
    amount: "",
    category: SALE_CATEGORIES[0],
    transaction_date: today,
    description: "",
  });

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [transactions, docs] = await Promise.all([
        api.listTransactions(businessId, token, {
          transaction_type: filter,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
        }),
        api.listDocuments(businessId, token).catch(() => []),
      ]);
      const map: Record<string, string> = {};
      for (const doc of docs) {
        if (doc.transaction_id) map[doc.transaction_id] = doc.id;
      }
      setRows(transactions);
      setDocMap(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to load transactions."));
    } finally {
      setLoading(false);
    }
  }, [businessId, endDate, filter, startDate, token]);

  React.useEffect(() => {
    void load();
  }, [load]);

  function openNewForm(type: TransactionType) {
    setEditingId(null);
    setForm({
      transaction_type: type,
      amount: "",
      category: type === "sale" ? SALE_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
      transaction_date: today,
      description: "",
    });
    setShowForm(true);
    setError(null);
    setSuccess(null);
  }

  function openEditForm(transaction: Transaction) {
    setEditingId(transaction.id);
    setForm({
      transaction_type: transaction.transaction_type,
      amount: transaction.amount,
      category: transaction.category,
      transaction_date: transaction.transaction_date,
      description: transaction.description,
    });
    setShowForm(true);
    setError(null);
    setSuccess(null);
  }

  async function handleSubmit() {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const payload = {
        transaction_type: form.transaction_type,
        amount: form.amount.trim(),
        category: form.category,
        transaction_date: form.transaction_date,
        description: form.description.trim(),
      };
      if (editingId) {
        await api.updateTransaction(editingId, token, payload);
        setSuccess(t("Transaction updated."));
      } else {
        await api.createTransaction(businessId, token, payload);
        setSuccess(t("Transaction saved."));
      }
      setShowForm(false);
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to save transaction."));
    } finally {
      setSaving(false);
    }
  }

  async function deleteTransaction(id: string) {
    setDeletingId(id);
    setError(null);
    setSuccess(null);
    try {
      await api.deleteTransaction(id, token);
      setSuccess(t("Transaction deleted."));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to delete transaction."));
    } finally {
      setDeletingId(null);
    }
  }

  function confirmDelete(transaction: Transaction) {
    Alert.alert(
      t("Delete transaction?"),
      t('Delete "{description}" from your ledger?', { description: transaction.description }),
      [
        { text: t("Cancel"), style: "cancel" },
        { text: t("Delete"), style: "destructive", onPress: () => void deleteTransaction(transaction.id) },
      ]
    );
  }

  async function openReceipt(docId: string) {
    try {
      const result = await api.getDocumentSignedUrl(businessId, token, docId);
      await Linking.openURL(result.signed_url);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to open linked receipt."));
    }
  }

  async function exportCsv() {
    const escapeCsv = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const header = ["Date", "Type", "Category", "Description", "Amount", "Currency"]
      .map((label) => t(label))
      .join(",");
    const body = rows.map((row) =>
      [row.transaction_date, row.transaction_type, row.category, row.description, row.amount, currency]
        .map(escapeCsv)
        .join(",")
    );
    try {
      await Share.share({
        title: `bizmate-transactions-${today}.csv`,
        message: [header, ...body].join("\r\n"),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to share the CSV export."));
    }
  }

  const categories =
    form.transaction_type === "sale" ? SALE_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} />}
    >
      <View style={styles.toolbar}>
        <View style={styles.buttonRow}>
          <Pressable onPress={() => openNewForm("sale")} style={[styles.primaryBtn, { backgroundColor: palette.primary }]}>
            <Text style={{ color: palette.primaryText, fontSize: 11, fontWeight: "700" }}>+ {t("Add Sale")}</Text>
          </Pressable>
          <Pressable onPress={() => openNewForm("expense")} style={[styles.outlineBtn, { borderColor: palette.border }]}>
            <Text style={{ color: palette.text, fontSize: 11, fontWeight: "700" }}>+ {t("Add Expense")}</Text>
          </Pressable>
          <Pressable disabled={rows.length === 0} onPress={() => void exportCsv()} style={[styles.outlineBtn, { borderColor: palette.border, opacity: rows.length ? 1 : 0.5 }]}>
            <Text style={{ color: palette.text, fontSize: 11, fontWeight: "700" }}>{t("Export CSV")}</Text>
          </Pressable>
        </View>
        <View style={styles.filterRow}>
          {(["", "sale", "expense"] as const).map((value) => (
            <Pressable
              key={value || "all"}
              onPress={() => setFilter(value)}
              style={[
                styles.chip,
                {
                  backgroundColor: filter === value ? palette.primary : palette.card,
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={{ color: filter === value ? palette.primaryText : palette.text, fontSize: 11, fontWeight: "600" }}>
                {value === "" ? t("All types") : value === "sale" ? t("Sales") : t("Expenses")}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.dateRow}>
          <TextInput
            accessibilityLabel={t("Start date")}
            placeholder={t("Start YYYY-MM-DD")}
            placeholderTextColor={palette.muted}
            value={startDate}
            onChangeText={setStartDate}
            style={[styles.dateInput, { borderColor: palette.border, color: palette.text }]}
          />
          <TextInput
            accessibilityLabel={t("End date")}
            placeholder={t("End YYYY-MM-DD")}
            placeholderTextColor={palette.muted}
            value={endDate}
            onChangeText={setEndDate}
            style={[styles.dateInput, { borderColor: palette.border, color: palette.text }]}
          />
          {startDate || endDate ? (
            <Pressable onPress={() => { setStartDate(""); setEndDate(""); }}>
              <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "700" }}>{t("Clear")}</Text>
            </Pressable>
          ) : null}
        </View>
        <Pressable onPress={onGoCapture} style={{ alignSelf: "flex-start", paddingVertical: 3 }}>
          <Text style={{ color: palette.primary, fontSize: 12, fontWeight: "700" }}>{t("Open AI Capture →")}</Text>
        </Pressable>
      </View>

      {success ? (
        <View style={[styles.notice, { backgroundColor: palette.accent, borderColor: palette.primary }]}>
          <Text style={{ color: palette.accentText, fontSize: 12 }}>{success}</Text>
        </View>
      ) : null}
      {error ? (
        <View style={[styles.notice, { borderColor: palette.danger }]}>
          <Text style={{ color: palette.danger, fontSize: 12 }}>{error}</Text>
        </View>
      ) : null}

      {showForm ? (
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            {editingId ? t("Edit Transaction") : t("New Transaction")}
          </Text>
          <Text style={[styles.description, { color: palette.muted }]}>{t("All amounts are recorded in {currency}.", { currency })}</Text>
          <Text style={[styles.label, { color: palette.text }]}>{t("Type")}</Text>
          <View style={styles.buttonRow}>
            {(["sale", "expense"] as const).map((type) => (
              <Pressable
                key={type}
                onPress={() => setForm({
                  ...form,
                  transaction_type: type,
                  category: type === "sale" ? SALE_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
                })}
                style={[styles.chip, { flex: 1, backgroundColor: form.transaction_type === type ? palette.accent : palette.secondary, borderColor: form.transaction_type === type ? palette.primary : palette.border }]}
              >
                <Text style={{ color: palette.text, textAlign: "center", fontSize: 12, fontWeight: "700" }}>
                  {type === "sale" ? t("Sale") : t("Expense")}
                </Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            accessibilityLabel={t("Amount ({currency})", { currency })}
            placeholder={t("Amount ({currency})", { currency })}
            placeholderTextColor={palette.muted}
            keyboardType="decimal-pad"
            value={form.amount}
            onChangeText={(value) => setForm({ ...form, amount: value })}
            style={[styles.input, { borderColor: palette.border, color: palette.text }]}
          />
          <Text style={[styles.label, { color: palette.text }]}>{t("Category")}</Text>
          <View style={styles.filterRow}>
            {categories.map((category) => (
              <Pressable
                key={category}
                onPress={() => setForm({ ...form, category })}
                style={[styles.chip, { backgroundColor: form.category === category ? palette.accent : palette.secondary, borderColor: form.category === category ? palette.primary : palette.border }]}
              >
                <Text style={{ color: palette.text, fontSize: 11 }}>{t(category)}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            accessibilityLabel={t("Transaction date")}
            placeholder={t("Date (YYYY-MM-DD)")}
            placeholderTextColor={palette.muted}
            value={form.transaction_date}
            onChangeText={(value) => setForm({ ...form, transaction_date: value })}
            style={[styles.input, { borderColor: palette.border, color: palette.text }]}
          />
          <TextInput
            accessibilityLabel={t("Description")}
            placeholder={t("Description")}
            placeholderTextColor={palette.muted}
            value={form.description}
            onChangeText={(value) => setForm({ ...form, description: value })}
            style={[styles.input, { borderColor: palette.border, color: palette.text }]}
          />
          <View style={styles.buttonRow}>
            <Pressable
              disabled={saving || !form.amount.trim() || !form.description.trim() || !form.transaction_date}
              onPress={() => void handleSubmit()}
              style={[styles.primaryBtn, { flex: 1, backgroundColor: palette.primary, opacity: saving ? 0.5 : 1 }]}
            >
              {saving ? <ActivityIndicator color={palette.primaryText} /> : (
                <Text style={{ color: palette.primaryText, textAlign: "center", fontSize: 12, fontWeight: "700" }}>
                  {editingId ? t("Update transaction") : t("Save transaction")}
                </Text>
              )}
            </Pressable>
            <Pressable onPress={() => { setShowForm(false); setEditingId(null); }} style={[styles.outlineBtn, { borderColor: palette.border }]}>
              <Text style={{ color: palette.text, fontSize: 12, fontWeight: "600" }}>{t("Cancel")}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>{t("Ledger Records")}</Text>
        <Text style={[styles.description, { color: palette.muted }]}>
          {t("{count} confirmed record{plural}", {
            count: rows.length,
            plural: rows.length === 1 ? "" : "s",
          })}
        </Text>
        {loading && rows.length === 0 ? (
          <ActivityIndicator color={palette.primary} style={{ marginTop: 24 }} />
        ) : rows.length === 0 ? (
          <Text style={[styles.empty, { color: palette.muted }]}>
            {t("No matching transactions found. Add a sale or expense above, or clear active filters.")}
          </Text>
        ) : rows.map((transaction) => (
          <View key={transaction.id} style={[styles.txRow, { borderTopColor: palette.border }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: palette.text, fontWeight: "700", fontSize: 13 }}>{transaction.description}</Text>
              <Text style={{ color: palette.muted, fontSize: 11, marginTop: 3 }}>
                {transaction.transaction_date} · {t(transaction.category)} · {t(transaction.transaction_type === "sale" ? "Sale" : "Expense")}
              </Text>
              <View style={styles.actions}>
                {docMap[transaction.id] ? (
                  <Pressable onPress={() => void openReceipt(docMap[transaction.id])} style={styles.actionButton}>
                    <Ionicons name="document-text-outline" size={15} color={palette.primary} />
                    <Text style={{ color: palette.primary, fontSize: 10, fontWeight: "600" }}>{t("Receipt")}</Text>
                  </Pressable>
                ) : null}
                <Pressable onPress={() => openEditForm(transaction)} style={styles.actionButton}>
                  <Ionicons name="create-outline" size={15} color={palette.muted} />
                  <Text style={{ color: palette.muted, fontSize: 10 }}>{t("Edit")}</Text>
                </Pressable>
                <Pressable disabled={deletingId === transaction.id} onPress={() => confirmDelete(transaction)} style={styles.actionButton}>
                  {deletingId === transaction.id ? (
                    <ActivityIndicator size="small" color={palette.danger} />
                  ) : <Ionicons name="trash-outline" size={15} color={palette.danger} />}
                  <Text style={{ color: palette.danger, fontSize: 10 }}>{t("Delete")}</Text>
                </Pressable>
              </View>
            </View>
            <Text style={{ color: transaction.transaction_type === "sale" ? palette.primary : palette.text, fontWeight: "700", fontSize: 12 }}>
              {transaction.transaction_type === "sale" ? "+" : "-"}{formatMoney(transaction.amount, currency)}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 12 },
  toolbar: { gap: 9 },
  buttonRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 7 },
  primaryBtn: { minHeight: 36, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 9, alignItems: "center", justifyContent: "center" },
  outlineBtn: { minHeight: 36, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, justifyContent: "center" },
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  dateInput: { flex: 1, height: 36, borderWidth: 1, borderRadius: 9, paddingHorizontal: 8, fontSize: 10 },
  notice: { borderWidth: 1, borderRadius: 12, padding: 11 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14 },
  sectionTitle: { fontSize: 15, fontWeight: "700" },
  description: { fontSize: 11, marginTop: 3, marginBottom: 8 },
  label: { fontSize: 11, fontWeight: "700", marginBottom: 6 },
  input: { height: 43, borderWidth: 1, borderRadius: 11, paddingHorizontal: 12, marginBottom: 10, fontSize: 13 },
  empty: { textAlign: "center", paddingVertical: 20, fontSize: 12 },
  txRow: { flexDirection: "row", alignItems: "center", borderTopWidth: 1, paddingVertical: 10, gap: 8 },
  actions: { flexDirection: "row", gap: 12, marginTop: 5 },
  actionButton: { flexDirection: "row", alignItems: "center", gap: 3 },
});
