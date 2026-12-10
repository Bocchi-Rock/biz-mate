import * as React from "react";
import * as ImagePicker from "expo-image-picker";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  EXPENSE_CATEGORIES,
  SALE_CATEGORIES,
  type AiTransactionProposal,
  type AppLanguage,
  type TransactionType,
} from "@bizmate/shared";
import { api, formatMoney } from "../lib/api";
import { translateMobileText } from "../lib/i18n";
import type { MobilePalette } from "../lib/theme";

interface ReceiptAsset {
  uri: string;
  name: string;
  type: string;
  size?: number;
}

interface EditableProposal {
  document_id: string | null;
  transaction_type: TransactionType | "";
  amount: string;
  description: string;
  category: string;
  transaction_date: string;
  merchant_name: string | null;
  items: AiTransactionProposal["items"];
  missing_fields: string[];
  clarification_question: string | null;
  duplicate_warning: string | null;
}

function toEditable(raw: AiTransactionProposal): EditableProposal {
  return {
    document_id: raw.document_id,
    transaction_type: raw.transaction_type ?? "",
    amount: raw.amount ?? "",
    description: raw.description ?? "",
    category: raw.category ?? "",
    transaction_date: raw.transaction_date ?? "",
    merchant_name: raw.merchant_name,
    items: raw.items ?? [],
    missing_fields: raw.missing_fields ?? [],
    clarification_question: raw.clarification_question,
    duplicate_warning: raw.duplicate_warning,
  };
}

export function CaptureScreen({
  palette,
  businessId,
  currency,
  token,
  language,
  onGoDashboard,
  onGoTransactions,
}: {
  palette: MobilePalette;
  businessId: string;
  currency: string;
  token: string;
  language: AppLanguage;
  onGoDashboard: () => void;
  onGoTransactions: () => void;
}) {
  const t = (source: string, values?: Readonly<Record<string, string | number>>) =>
    translateMobileText(language, source, values);
  const [mode, setMode] = React.useState<"receipt" | "text">("receipt");
  const [receipt, setReceipt] = React.useState<ReceiptAsset | null>(null);
  const [textInput, setTextInput] = React.useState("");
  const [processing, setProcessing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [queue, setQueue] = React.useState<EditableProposal[]>([]);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const proposal = queue[0] ?? null;

  function updateCurrent(next: EditableProposal) {
    setQueue((previous) => [next, ...previous.slice(1)]);
  }

  async function pickReceipt(useCamera: boolean) {
    setError(null);
    setNotice(null);
    const permission = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(t("Camera or photo library permission is required to scan receipts."));
      return;
    }

    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.75 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.75 });
    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    if (asset.fileSize === 0 || (asset.fileSize && asset.fileSize > 5 * 1024 * 1024)) {
      setError(t("Receipt file must be smaller than 5 MB."));
      return;
    }
    setReceipt({
      uri: asset.uri,
      name: asset.fileName || "receipt.jpg",
      type: asset.mimeType || "image/jpeg",
      size: asset.fileSize,
    });
  }

  async function handleExtract() {
    setError(null);
    setNotice(null);
    if (mode === "receipt" && !receipt) {
      setError(t("Please select a receipt image first."));
      return;
    }
    if (mode === "text" && textInput.trim().length < 2) {
      setError(t("Please enter a transaction description first."));
      return;
    }

    setProcessing(true);
    try {
      const extracted = mode === "receipt"
        ? await api.captureReceiptWithAi(
            businessId,
            token,
            { uri: receipt!.uri, name: receipt!.name, type: receipt!.type } as unknown as Blob,
            receipt!.name
          )
        : await api.captureTextWithAi(businessId, token, textInput.trim(), language);
      setQueue([extracted, ...(extracted.additional_proposals ?? [])].map(toEditable));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("AI extraction failed."));
    } finally {
      setProcessing(false);
    }
  }

  function handleManualFallback() {
    setQueue([{
      document_id: null,
      transaction_type: "expense",
      amount: "",
      description: mode === "text" ? textInput.trim() : "",
      category: EXPENSE_CATEGORIES[0],
      transaction_date: new Date().toISOString().slice(0, 10),
      merchant_name: null,
      items: [],
      missing_fields: [],
      clarification_question: null,
      duplicate_warning: null,
    }]);
    setError(null);
    setNotice(null);
  }

  function validateProposal(item: EditableProposal) {
    const amount = Number(item.amount);
    if (!item.transaction_type) return "Please choose whether this transaction is a Sale or an Expense.";
    if (!item.amount.trim() || !Number.isFinite(amount) || amount <= 0) return "Please enter a valid positive amount.";
    if (!item.category) return "Please select a transaction category.";
    if (!item.transaction_date) return "Please enter the transaction date.";
    if (!item.description.trim()) return "Please enter a short description.";
    return null;
  }

  async function handleConfirm() {
    if (!proposal) return;
    const validationError = validateProposal(proposal);
    if (validationError) {
      setError(t(validationError));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await api.confirmAiProposal(businessId, token, {
        transaction_type: proposal.transaction_type as TransactionType,
        amount: proposal.amount.trim(),
        description: proposal.description.trim(),
        category: proposal.category,
        transaction_date: proposal.transaction_date,
        document_id: proposal.document_id,
      });
      const remaining = queue.slice(1);
      setQueue(remaining);
      const savedNotice = t("Saved {type} of {amount} ({category})", {
        type: t(result.transaction.transaction_type === "sale" ? "Sale" : "Expense"),
        amount: formatMoney(result.transaction.amount, currency),
        category: t(result.transaction.category),
      });
      const receiptNotice = result.linked_document_id ? ` ${t("with linked receipt")}` : "";
      const remainingNotice = remaining.length
        ? ` ${t("{count} more proposals ready to review.", { count: remaining.length })}`
        : "";
      setNotice(`${savedNotice}${receiptNotice}${remainingNotice}`);
      if (remaining.length === 0) {
        setTextInput("");
        setReceipt(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to save confirmed transaction."));
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmAll() {
    if (queue.length === 0) return;
    const invalid = queue.find(validateProposal);
    if (invalid) {
      setError(t(validateProposal(invalid) ?? ""));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      for (const item of queue) {
        await api.confirmAiProposal(businessId, token, {
          transaction_type: item.transaction_type as TransactionType,
          amount: item.amount.trim(),
          description: item.description.trim(),
          category: item.category,
          transaction_date: item.transaction_date,
          document_id: item.document_id,
        });
      }
      setNotice(t("Saved {count} confirmed transactions to your ledger.", { count: queue.length }));
      setQueue([]);
      setTextInput("");
      setReceipt(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to save all transactions."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDiscard() {
    if (!proposal) return;
    setError(null);
    if (proposal.document_id) {
      try {
        await api.discardUnconfirmedDocument(businessId, token, proposal.document_id);
      } catch (err) {
        setError(err instanceof Error ? err.message : t("Unable to discard the pending receipt."));
        return;
      }
    }
    setQueue((previous) => previous.slice(1));
    setNotice(t("Proposal discarded. No transaction was saved."));
  }

  const categories =
    proposal?.transaction_type === "sale"
      ? SALE_CATEGORIES
      : proposal?.transaction_type === "expense"
        ? EXPENSE_CATEGORIES
        : [];
  const inputStyle = { borderColor: palette.border, color: palette.text };

  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={[styles.alert, { backgroundColor: palette.accent, borderColor: palette.primary }]}>
        <Text style={{ color: palette.accentText, fontSize: 12 }}>
          {t("Review before saving: AI only proposes transactions. Nothing is saved until you review and confirm.")}
        </Text>
      </View>

      {notice ? (
        <View style={{ gap: 8 }}>
          <View style={[styles.alert, { backgroundColor: palette.accent, borderColor: palette.primary }]}>
            <Text style={{ color: palette.accentText, fontSize: 12 }}>{notice}</Text>
          </View>
          <View style={styles.buttonRow}>
            <Pressable onPress={onGoDashboard} style={[styles.outlineButton, { borderColor: palette.border }]}>
              <Text style={{ color: palette.text, fontSize: 11, fontWeight: "600" }}>{t("View updated dashboard")}</Text>
            </Pressable>
            <Pressable onPress={onGoTransactions} style={[styles.outlineButton, { borderColor: palette.border }]}>
              <Text style={{ color: palette.text, fontSize: 11, fontWeight: "600" }}>{t("View in transactions")}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
      {error ? (
        <View style={[styles.alert, { borderColor: palette.danger }]}>
          <Text style={{ color: palette.danger, fontSize: 12 }}>{error}</Text>
          {!proposal ? (
            <Pressable onPress={handleManualFallback} style={{ marginTop: 8 }}>
              <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "700" }}>{t("Enter manually instead")}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <View style={styles.segmented}>
          {(["receipt", "text"] as const).map((value) => (
            <Pressable
              key={value}
              onPress={() => setMode(value)}
              style={[
                styles.segment,
                {
                  backgroundColor: mode === value ? palette.card : palette.secondary,
                  borderColor: mode === value ? palette.primary : "transparent",
                },
              ]}
            >
              <Ionicons name={value === "receipt" ? "camera-outline" : "document-text-outline"} size={15} color={palette.primary} />
              <Text style={{ color: mode === value ? palette.primary : palette.muted, fontSize: 11, fontWeight: "700" }}>
                {value === "receipt" ? t("Receipt Photo") : t("Plain Text")}
              </Text>
            </Pressable>
          ))}
        </View>

        {mode === "receipt" ? (
          receipt ? (
            <View style={[styles.receiptCard, { borderColor: palette.border, backgroundColor: palette.card }]}>
              <View style={[styles.receiptPreview, { backgroundColor: palette.secondary }]}>
                <Image source={{ uri: receipt.uri }} resizeMode="contain" style={styles.receiptImage} />
              </View>
              <View style={styles.receiptFooter}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>{receipt.name}</Text>
                  <Text style={{ color: palette.muted, fontSize: 10, marginTop: 2 }}>
                    {receipt.size ? `${(receipt.size / 1024 / 1024).toFixed(2)} MB · ` : ""}{t("Ready to analyze")}
                  </Text>
                </View>
                <Pressable
                  disabled={processing}
                  onPress={() => void pickReceipt(false)}
                  style={[styles.outlineButton, { borderColor: palette.border }]}
                >
                  <Text style={{ color: palette.text, fontSize: 10, fontWeight: "700" }}>{t("Replace")}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("Remove receipt")}
                  disabled={processing}
                  onPress={() => setReceipt(null)}
                  style={[styles.removeButton, { borderColor: palette.border }]}
                >
                  <Ionicons name="close" size={16} color={palette.muted} />
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={[styles.dropArea, { borderColor: palette.border, backgroundColor: palette.secondary }]}>
              <Ionicons name="cloud-upload-outline" size={24} color={palette.primary} />
              <Text style={{ color: palette.text, fontSize: 12, fontWeight: "600", textAlign: "center" }}>
                {t("Take a receipt photo or choose an image")}
              </Text>
              <Text style={{ color: palette.muted, fontSize: 10, textAlign: "center" }}>
                {t("PNG, JPG, WebP, or PDF up to 5 MB")}
              </Text>
              <View style={styles.buttonRow}>
                <Pressable disabled={processing} onPress={() => void pickReceipt(true)} style={[styles.outlineButton, { borderColor: palette.border }]}
                >
                  <Text style={{ color: palette.text, fontSize: 11, fontWeight: "600" }}>{t("Take Photo")}</Text>
                </Pressable>
                <Pressable disabled={processing} onPress={() => void pickReceipt(false)} style={[styles.outlineButton, { borderColor: palette.border }]}>
                  <Text style={{ color: palette.text, fontSize: 11, fontWeight: "600" }}>{t("Choose Image")}</Text>
                </Pressable>
              </View>
            </View>
          )
        ) : (
          <TextInput
            multiline
            numberOfLines={5}
            placeholder={t("e.g., Sold groceries worth 12,500 rupees today and paid 2,000 for electricity")}
            placeholderTextColor={palette.muted}
            value={textInput}
            onChangeText={setTextInput}
            style={[styles.textarea, inputStyle]}
          />
        )}
        <Pressable
          disabled={processing || saving}
          onPress={() => void handleExtract()}
          style={[styles.primaryButton, { backgroundColor: palette.primary }]}
        >
          {processing ? <ActivityIndicator color={palette.primaryText} /> : (
            <>
              <Ionicons name="sparkles-outline" size={16} color={palette.primaryText} />
              <Text style={{ color: palette.primaryText, fontSize: 12, fontWeight: "700" }}>{t("Extract transaction proposal")}</Text>
            </>
          )}
        </Pressable>
      </View>

      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <Text style={[styles.heading, { color: palette.text }]}>{t("Review & Confirm")}</Text>
        {!proposal ? (
          <Text style={[styles.empty, { color: palette.muted }]}>
            {t("No active proposal. Upload a receipt or enter text above.")}
          </Text>
        ) : (
          <>
            {queue.length > 1 ? (
              <Text style={[styles.alert, { color: palette.accentText, backgroundColor: palette.accent, borderColor: palette.primary }]}>
                {t("{count} transactions detected — review and confirm each proposal.", { count: queue.length })}
              </Text>
            ) : null}
            {proposal.merchant_name ? (
              <Text style={[styles.description, { color: palette.muted }]}>{t("Merchant: {merchant}", { merchant: proposal.merchant_name ?? "" })}</Text>
            ) : null}
            {proposal.clarification_question ? (
              <Text style={[styles.alert, { color: palette.text, backgroundColor: palette.secondary, borderColor: palette.border }]}>
                {proposal.clarification_question}
              </Text>
            ) : null}
            {proposal.duplicate_warning ? (
              <Text style={[styles.alert, { color: palette.text, backgroundColor: palette.secondary, borderColor: palette.border }]}>
                {proposal.duplicate_warning}
              </Text>
            ) : null}
            {proposal.missing_fields.length ? (
              <Text style={{ color: palette.danger, fontSize: 11 }}>
                {t("Please review missing or uncertain fields: {fields}.", { fields: proposal.missing_fields.join(", ") })}
              </Text>
            ) : null}

            <View style={styles.buttonRow}>
              {(["sale", "expense"] as const).map((type) => (
                <Pressable
                  key={type}
                  onPress={() => updateCurrent({
                    ...proposal,
                    transaction_type: type,
                    category: type === "sale" ? SALE_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
                  })}
                  style={[styles.chip, { flex: 1, backgroundColor: proposal.transaction_type === type ? palette.accent : palette.secondary, borderColor: proposal.transaction_type === type ? palette.primary : palette.border }]}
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
              value={proposal.amount}
              onChangeText={(value) => updateCurrent({ ...proposal, amount: value })}
              style={[styles.input, inputStyle]}
            />
            <View style={styles.chipWrap}>
              {categories.map((category) => (
                <Pressable
                  key={category}
                  onPress={() => updateCurrent({ ...proposal, category })}
                  style={[styles.chip, { backgroundColor: proposal.category === category ? palette.accent : palette.secondary, borderColor: proposal.category === category ? palette.primary : palette.border }]}
                >
                  <Text style={{ color: palette.text, fontSize: 10 }}>{t(category)}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              accessibilityLabel={t("Transaction date")}
              placeholder={t("Date (YYYY-MM-DD)")}
              placeholderTextColor={palette.muted}
              value={proposal.transaction_date}
              onChangeText={(value) => updateCurrent({ ...proposal, transaction_date: value })}
              style={[styles.input, inputStyle]}
            />
            <TextInput
              accessibilityLabel={t("Description")}
              placeholder={t("Description")}
              placeholderTextColor={palette.muted}
              value={proposal.description}
              onChangeText={(value) => updateCurrent({ ...proposal, description: value })}
              style={[styles.input, inputStyle]}
            />
            {proposal.items.length ? (
              <View style={[styles.itemsBox, { borderColor: palette.border }]}>
                <Text style={{ color: palette.text, fontSize: 11, fontWeight: "700", marginBottom: 5 }}>{t("Extracted items")}</Text>
                {proposal.items.map((item, index) => (
                  <Text key={`${item.name}-${index}`} style={{ color: palette.muted, fontSize: 10, paddingVertical: 2 }}>
                    {item.name}{item.quantity ? ` · ${item.quantity}` : ""}{item.amount ? ` · ${formatMoney(item.amount, currency)}` : ""}
                  </Text>
                ))}
              </View>
            ) : null}

            <View style={styles.buttonRow}>
              <Pressable disabled={saving} onPress={() => void handleConfirm()} style={[styles.primaryButton, { flex: 1, backgroundColor: palette.primary }]}>
                {saving ? <ActivityIndicator color={palette.primaryText} /> : (
                  <Text style={{ color: palette.primaryText, textAlign: "center", fontSize: 11, fontWeight: "700" }}>{t("Confirm & Save")}</Text>
                )}
              </Pressable>
              {queue.length > 1 ? (
                <Pressable disabled={saving} onPress={() => void handleConfirmAll()} style={[styles.outlineButton, { borderColor: palette.border }]}>
                  <Text style={{ color: palette.text, fontSize: 10, fontWeight: "700" }}>{t("Confirm All ({count})", { count: queue.length })}</Text>
                </Pressable>
              ) : null}
              <Pressable disabled={saving} onPress={() => void handleDiscard()} style={[styles.outlineButton, { borderColor: palette.border }]}>
                <Text style={{ color: palette.text, fontSize: 10, fontWeight: "700" }}>{t("Discard")}</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 14, gap: 12 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  alert: { borderWidth: 1, borderRadius: 11, padding: 10 },
  segmented: { flexDirection: "row", backgroundColor: "transparent", gap: 5, padding: 4 },
  segment: { flex: 1, minHeight: 38, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, borderWidth: 1, borderRadius: 9, paddingHorizontal: 5 },
  dropArea: { minHeight: 160, borderWidth: 1, borderStyle: "dashed", borderRadius: 12, alignItems: "center", justifyContent: "center", gap: 10, padding: 16 },
  buttonRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 7 },
  outlineButton: { minHeight: 36, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, justifyContent: "center" },
  primaryButton: { minHeight: 42, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 10, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6 },
  textarea: { minHeight: 110, borderWidth: 1, borderRadius: 12, padding: 12, textAlignVertical: "top", fontSize: 13 },
  heading: { fontSize: 15, fontWeight: "700" },
  empty: { textAlign: "center", paddingVertical: 22, fontSize: 12 },
  description: { fontSize: 11 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  input: { height: 43, borderWidth: 1, borderRadius: 11, paddingHorizontal: 12, fontSize: 13 },
  itemsBox: { borderWidth: 1, borderRadius: 10, padding: 9 },
  receiptCard: { borderWidth: 1, borderRadius: 12, overflow: "hidden" },
  receiptPreview: { height: 190, alignItems: "center", justifyContent: "center", borderBottomWidth: 1, borderBottomColor: "transparent" },
  receiptImage: { width: "100%", height: "100%" },
  receiptFooter: { minHeight: 58, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 10, paddingVertical: 8 },
  removeButton: { width: 36, height: 36, borderWidth: 1, borderRadius: 10, alignItems: "center", justifyContent: "center" },
});
