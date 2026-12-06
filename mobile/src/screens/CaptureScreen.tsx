import * as React from "react";
import * as ImagePicker from "expo-image-picker";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  EXPENSE_CATEGORIES,
  SALE_CATEGORIES,
  type AiTransactionProposal,
  type AppLanguage,
  type TransactionType,
} from "@bizmate/shared";
import { api, formatMoney } from "../lib/api";
import type { MobilePalette } from "../lib/theme";

interface EditableProposal {
  document_id: string | null;
  transaction_type: TransactionType | "";
  amount: string;
  description: string;
  category: string;
  transaction_date: string;
  clarification_question: string | null;
}

function toEditable(raw: AiTransactionProposal): EditableProposal {
  return {
    document_id: raw.document_id,
    transaction_type: raw.transaction_type ?? "",
    amount: raw.amount ?? "",
    description: raw.description ?? "",
    category: raw.category ?? "",
    transaction_date: raw.transaction_date ?? "",
    clarification_question: raw.clarification_question,
  };
}

export function CaptureScreen({
  palette,
  businessId,
  currency,
  token,
  language,
}: {
  palette: MobilePalette;
  businessId: string;
  currency: string;
  token: string;
  language: AppLanguage;
}) {
  const [textInput, setTextInput] = React.useState("");
  const [processing, setProcessing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [queue, setQueue] = React.useState<EditableProposal[]>([]);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const proposal = queue[0] ?? null;

  function updateCurrent(next: EditableProposal) {
    setQueue((prev) => [next, ...prev.slice(1)]);
  }

  async function pickReceipt(useCamera: boolean) {
    setError(null);
    setNotice(null);
    const permission = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      setError("Camera or photo library permission is required to scan receipts.");
      return;
    }

    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.75 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.75 });

    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    setProcessing(true);
    try {
      const rnFile = {
        uri: asset.uri,
        name: asset.fileName || "receipt.jpg",
        type: asset.mimeType || "image/jpeg",
      } as unknown as Blob;
      const extracted = await api.captureReceiptWithAi(businessId, token, rnFile);
      setQueue([extracted, ...(extracted.additional_proposals ?? [])].map(toEditable));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to extract receipt.");
    } finally {
      setProcessing(false);
    }
  }

  async function handleTextExtract() {
    if (textInput.trim().length < 2) {
      setError("Please enter a transaction description.");
      return;
    }
    setError(null);
    setNotice(null);
    setProcessing(true);
    try {
      const extracted = await api.captureTextWithAi(
        businessId,
        token,
        textInput.trim(),
        language
      );
      setQueue([extracted, ...(extracted.additional_proposals ?? [])].map(toEditable));
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI extraction failed.");
    } finally {
      setProcessing(false);
    }
  }

  async function handleConfirm() {
    if (!proposal || !proposal.transaction_type) {
      setError("Please choose sale or expense.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await api.confirmAiProposal(businessId, token, {
        transaction_type: proposal.transaction_type,
        amount: proposal.amount.trim(),
        description: proposal.description.trim(),
        category: proposal.category,
        transaction_date: proposal.transaction_date,
        document_id: proposal.document_id,
      });
      const remaining = queue.slice(1);
      setQueue(remaining);
      setNotice(
        `Saved ${res.transaction.transaction_type} of ${formatMoney(
          res.transaction.amount,
          currency
        )}.`
      );
      if (remaining.length === 0) setTextInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save transaction.");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmAll() {
    if (queue.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      let count = 0;
      for (const item of queue) {
        if (!item.transaction_type) {
          throw new Error("Select sale or expense on every proposal first.");
        }
        await api.confirmAiProposal(businessId, token, {
          transaction_type: item.transaction_type,
          amount: item.amount.trim(),
          description: item.description.trim(),
          category: item.category,
          transaction_date: item.transaction_date,
          document_id: item.document_id,
        });
        count += 1;
      }
      setQueue([]);
      setTextInput("");
      setNotice(`Saved ${count} confirmed transactions.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save all proposals.");
    } finally {
      setSaving(false);
    }
  }

  const categories =
    proposal?.transaction_type === "sale"
      ? SALE_CATEGORIES
      : proposal?.transaction_type === "expense"
        ? EXPENSE_CATEGORIES
        : [];

  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      {notice ? (
        <View style={[styles.alert, { borderColor: palette.primary, backgroundColor: palette.accent }]}>
          <Text style={{ color: palette.accentText, fontSize: 13 }}>{notice}</Text>
        </View>
      ) : null}
      {error ? (
        <View style={[styles.alert, { borderColor: palette.danger }]}>
          <Text style={{ color: palette.danger, fontSize: 13 }}>{error}</Text>
        </View>
      ) : null}

      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <Text style={[styles.heading, { color: palette.text }]}>Scan Receipt</Text>
        <View style={styles.row}>
          <Pressable
            disabled={processing}
            onPress={() => void pickReceipt(true)}
            style={[styles.btn, { flex: 1, backgroundColor: palette.primary }]}
          >
            <Text style={{ color: palette.primaryText, fontWeight: "700", fontSize: 13 }}>
              Take Photo
            </Text>
          </Pressable>
          <Pressable
            disabled={processing}
            onPress={() => void pickReceipt(false)}
            style={[
              styles.btn,
              { flex: 1, backgroundColor: palette.secondary, borderWidth: 1, borderColor: palette.border },
            ]}
          >
            <Text style={{ color: palette.text, fontWeight: "600", fontSize: 13 }}>
              Choose Image
            </Text>
          </Pressable>
        </View>

        <Text style={[styles.heading, { color: palette.text, marginTop: 16 }]}>
          Or Describe in Text (EN / සිං / தமி)
        </Text>
        <TextInput
          multiline
          numberOfLines={3}
          placeholder="e.g., Sold groceries worth 12,500 rupees today and paid 2,000 for electricity"
          placeholderTextColor={palette.muted}
          value={textInput}
          onChangeText={setTextInput}
          style={[styles.textarea, { borderColor: palette.border, color: palette.text }]}
        />
        <Pressable
          disabled={processing}
          onPress={() => void handleTextExtract()}
          style={[styles.btn, { backgroundColor: palette.primary }]}
        >
          {processing ? (
            <ActivityIndicator color={palette.primaryText} />
          ) : (
            <Text style={{ color: palette.primaryText, fontWeight: "700", fontSize: 14 }}>
              Extract Proposal
            </Text>
          )}
        </Pressable>
      </View>

      {proposal ? (
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.heading, { color: palette.text }]}>
            Review &amp; Confirm {queue.length > 1 ? `(1 of ${queue.length})` : ""}
          </Text>
          {proposal.clarification_question ? (
            <Text style={{ color: palette.danger, fontSize: 12, marginBottom: 8 }}>
              {proposal.clarification_question}
            </Text>
          ) : null}

          <View style={[styles.row, { marginBottom: 10 }]}>
            {(["sale", "expense"] as const).map((t) => (
              <Pressable
                key={t}
                onPress={() =>
                  updateCurrent({
                    ...proposal,
                    transaction_type: t,
                    category: t === "sale" ? SALE_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
                  })
                }
                style={[
                  styles.chip,
                  {
                    flex: 1,
                    borderColor: proposal.transaction_type === t ? palette.primary : palette.border,
                    backgroundColor:
                      proposal.transaction_type === t ? palette.accent : palette.secondary,
                  },
                ]}
              >
                <Text style={{ color: palette.text, fontWeight: "700", textAlign: "center" }}>
                  {t === "sale" ? "Sale" : "Expense"}
                </Text>
              </Pressable>
            ))}
          </View>

          <TextInput
            placeholder={`Amount (${currency})`}
            placeholderTextColor={palette.muted}
            keyboardType="decimal-pad"
            value={proposal.amount}
            onChangeText={(v) => updateCurrent({ ...proposal, amount: v })}
            style={[styles.input, { borderColor: palette.border, color: palette.text }]}
          />

          <View style={[styles.row, { flexWrap: "wrap", marginBottom: 10 }]}>
            {categories.map((cat) => (
              <Pressable
                key={cat}
                onPress={() => updateCurrent({ ...proposal, category: cat })}
                style={[
                  styles.chip,
                  {
                    borderColor: proposal.category === cat ? palette.primary : palette.border,
                    backgroundColor: proposal.category === cat ? palette.accent : palette.secondary,
                  },
                ]}
              >
                <Text style={{ color: palette.text, fontSize: 12 }}>{cat}</Text>
              </Pressable>
            ))}
          </View>

          <TextInput
            placeholder="YYYY-MM-DD"
            placeholderTextColor={palette.muted}
            value={proposal.transaction_date}
            onChangeText={(v) => updateCurrent({ ...proposal, transaction_date: v })}
            style={[styles.input, { borderColor: palette.border, color: palette.text }]}
          />

          <TextInput
            placeholder="Description"
            placeholderTextColor={palette.muted}
            value={proposal.description}
            onChangeText={(v) => updateCurrent({ ...proposal, description: v })}
            style={[styles.input, { borderColor: palette.border, color: palette.text }]}
          />

          <View style={styles.row}>
            <Pressable
              disabled={saving}
              onPress={() => void handleConfirm()}
              style={[styles.btn, { flex: 1, backgroundColor: palette.primary }]}
            >
              <Text style={{ color: palette.primaryText, fontWeight: "700", fontSize: 13 }}>
                Confirm &amp; Save
              </Text>
            </Pressable>
            {queue.length > 1 ? (
              <Pressable
                disabled={saving}
                onPress={() => void handleConfirmAll()}
                style={[styles.btn, { backgroundColor: palette.secondary, paddingHorizontal: 14 }]}
              >
                <Text style={{ color: palette.text, fontWeight: "700", fontSize: 13 }}>
                  Save All ({queue.length})
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 14 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16 },
  heading: { fontSize: 15, fontWeight: "700", marginBottom: 10 },
  row: { flexDirection: "row", gap: 8 },
  btn: { height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  textarea: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 80,
    textAlignVertical: "top",
    marginBottom: 10,
    fontSize: 14,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 10,
    fontSize: 14,
  },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  alert: { borderWidth: 1, borderRadius: 12, padding: 12 },
});
