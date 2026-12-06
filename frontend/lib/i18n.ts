"use client";

import * as React from "react";
import type { AppLanguage } from "@bizmate/shared";

export type { AppLanguage };

const LANG_STORAGE_KEY = "bizmate_lang";
const LANG_EVENT = "bizmate-lang-change";

export const LANGUAGE_OPTIONS: ReadonlyArray<{
  code: AppLanguage;
  shortLabel: string;
  label: string;
}> = [
  { code: "en", shortLabel: "EN", label: "English" },
  { code: "si", shortLabel: "සිං", label: "සිංහල" },
  { code: "ta", shortLabel: "தமி", label: "தமிழ்" },
];

function subscribeLang(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }
  window.addEventListener(LANG_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(LANG_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getClientLang(): AppLanguage {
  if (typeof window === "undefined") {
    return "en";
  }
  try {
    const raw = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (raw === "si" || raw === "ta" || raw === "en") {
      return raw;
    }
  } catch {
    // Ignore storage access errors.
  }
  return "en";
}

function getServerLang(): AppLanguage {
  return "en";
}

export function setAppLanguage(lang: AppLanguage): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota errors.
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = lang;
  }
  window.dispatchEvent(new Event(LANG_EVENT));
}

export function useLanguage(): {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
} {
  const language = React.useSyncExternalStore(
    subscribeLang,
    getClientLang,
    getServerLang
  );
  return { language, setLanguage: setAppLanguage };
}

export interface UiCopy {
  nav: {
    dashboard: string;
    transactions: string;
    capture: string;
    assistant: string;
    settings: string;
    addBusiness: string;
    signOut: string;
    signingOut: string;
  };
  landing: {
    badge: string;
    heroStart: string;
    heroHighlight: string;
    heroDesc: string;
    ctaPrimary: string;
    ctaSecondary: string;
    signIn: string;
    getStarted: string;
    howItWorks: string;
    howItWorksSub: string;
    bottomTitle: string;
    bottomSub: string;
  };
  dashboard: {
    todayPulse: string;
    monthPulse: string;
    recordedSales: string;
    recordedExpenses: string;
    operatingResult: string;
    transactions: string;
    dailyChartTitle: string;
    recentTransactions: string;
    expenseBreakdown: string;
    viewAll: string;
  };
  transactions: {
    exportCsv: string;
    addTransaction: string;
    filters: string;
    allTypes: string;
    salesOnly: string;
    expensesOnly: string;
    clearFilters: string;
  };
  capture: {
    receiptTab: string;
    textTab: string;
    extractBtn: string;
    extracting: string;
    confirmSave: string;
    confirmAll: string;
    discard: string;
    samplePrompts: readonly string[];
  };
  assistant: {
    placeholder: string;
    send: string;
    verifiedInsights: string;
    suggestedQuestions: readonly string[];
    welcome: (businessName: string, currency: string) => string;
  };
}

const COPY: Record<AppLanguage, UiCopy> = {
  en: {
    nav: {
      dashboard: "Dashboard",
      transactions: "Transactions",
      capture: "AI Capture",
      assistant: "AI Assistant",
      settings: "Settings",
      addBusiness: "Add another business",
      signOut: "Sign out",
      signingOut: "Signing out...",
    },
    landing: {
      badge: "AI Bookkeeping for Sri Lankan SMEs",
      heroStart: "Turn receipts & daily notes into",
      heroHighlight: "verified business books.",
      heroDesc:
        "Snap a supplier bill or type a quick note in English, Sinhala, or Tamil. BizMate AI turns it into an editable proposal—so nothing hits your ledger until you confirm.",
      ctaPrimary: "Start free for your business",
      ctaSecondary: "Sign in to dashboard",
      signIn: "Sign in",
      getStarted: "Get started",
      howItWorks: "How BizMate AI works",
      howItWorksSub: "From daily receipts to verified financial clarity in three steps.",
      bottomTitle: "Ready to organize your business finances?",
      bottomSub:
        "Set up your shop in under a minute, switch between multiple businesses anytime, and let AI handle the data entry.",
    },
    dashboard: {
      todayPulse: "Today",
      monthPulse: "This Month",
      recordedSales: "Recorded Sales",
      recordedExpenses: "Recorded Expenses",
      operatingResult: "Operating Result",
      transactions: "Transactions",
      dailyChartTitle: "Daily Sales vs. Expenses",
      recentTransactions: "Recent Transactions",
      expenseBreakdown: "Expense Breakdown",
      viewAll: "View all",
    },
    transactions: {
      exportCsv: "Export CSV",
      addTransaction: "Add transaction",
      filters: "Filters",
      allTypes: "All types",
      salesOnly: "Sales only",
      expensesOnly: "Expenses only",
      clearFilters: "Clear",
    },
    capture: {
      receiptTab: "Receipt Photo / PDF",
      textTab: "Plain Text",
      extractBtn: "Extract transaction proposal",
      extracting: "Analyzing with AI...",
      confirmSave: "Confirm & Save Transaction",
      confirmAll: "Confirm & Save All",
      discard: "Discard",
      samplePrompts: [
        "I sold groceries worth 12,500 rupees today.",
        "I sold groceries worth 12,500 rupees today and paid 2,000 rupees for electricity.",
        "Paid 3,000 rupees to supplier for stock purchase.",
      ],
    },
    assistant: {
      placeholder: "Ask about your sales, expenses, or categories...",
      send: "Send",
      verifiedInsights: "Verified Insights",
      suggestedQuestions: [
        "How much did I sell today?",
        "What are my total expenses this month?",
        "What is my operating result?",
        "What is my biggest expense category?",
        "Show my recent transactions.",
      ],
      welcome: (businessName, currency) =>
        `Hello! Ask me anything about ${businessName}'s confirmed ${currency} sales, expenses, categories, or operating result. All figures come strictly from your verified database calculations.`,
    },
  },
  si: {
    nav: {
      dashboard: "උපකරණ පුවරුව",
      transactions: "ගනුදෙනු",
      capture: "AI සටහන්",
      assistant: "AI සහායක",
      settings: "සැකසුම්",
      addBusiness: "තවත් ව්‍යාපාරයක් එක් කරන්න",
      signOut: "පිටවන්න",
      signingOut: "පිටවෙමින්...",
    },
    landing: {
      badge: "ශ්‍රී ලාංකික කුඩා ව්‍යාපාර සඳහා AI ගිණුම්කරණය",
      heroStart: "රිසිට්පත් සහ දෛනික සටහන්",
      heroHighlight: "නිවැරදි ව්‍යාපාර ගිණුම් බවට පත් කරන්න.",
      heroDesc:
        "සැපයුම් බිල්පතක් ඡායාරූප ගත කරන්න හෝ සිංහල, දෙමළ, ඉංග්‍රීසි භාෂාවෙන් සටහනක් යොදන්න. ඔබ තහවුරු කරන තෙක් කිසිවක් ගිණුමට සුරැකෙන්නේ නැත.",
      ctaPrimary: "නොමිලේ ආරම්භ කරන්න",
      ctaSecondary: "ගිණුමට පිවිසෙන්න",
      signIn: "පිවිසෙන්න",
      getStarted: "ආරම්භ කරන්න",
      howItWorks: "BizMate AI ක්‍රියා කරන ආකාරය",
      howItWorksSub: "පියවර තුනකින් ඔබේ දෛනික ව්‍යාපාර ගිණුම් පැහැදිලිව තබාගන්න.",
      bottomTitle: "ඔබේ ව්‍යාපාර මූල්‍ය කටයුතු පහසු කර ගැනීමට සූදානම්ද?",
      bottomSub:
        "මිනිත්තුවකට අඩු කාලයකින් ඔබේ ව්‍යාපාරය සකසා, AI සහායෙන් කාලය ඉතිරි කරගන්න.",
    },
    dashboard: {
      todayPulse: "අද දිනය",
      monthPulse: "මෙම මාසය",
      recordedSales: "මුළු විකුණුම්",
      recordedExpenses: "මුළු වියදම්",
      operatingResult: "මෙහෙයුම් ප්‍රතිඵලය",
      transactions: "ගනුදෙනු ගණන",
      dailyChartTitle: "දෛනික විකුණුම් සහ වියදම්",
      recentTransactions: "මෑත ගනුදෙනු",
      expenseBreakdown: "වියදම් බෙදී යාම",
      viewAll: "සියල්ල බලන්න",
    },
    transactions: {
      exportCsv: "CSV බාගත කරන්න",
      addTransaction: "නව ගනුදෙනුවක්",
      filters: "පෙරහන්",
      allTypes: "සියලු වර්ග",
      salesOnly: "විකුණුම් පමණි",
      expensesOnly: "වියදම් පමණි",
      clearFilters: "මකන්න",
    },
    capture: {
      receiptTab: "රිසිට්පත් ඡායාරූප / PDF",
      textTab: "සාමාන්‍ය සටහන්",
      extractBtn: "AI යෝජනාව සකසන්න",
      extracting: "AI මගින් විශ්ලේෂණය කරමින්...",
      confirmSave: "තහවුරු කර සුරකින්න",
      confirmAll: "සියල්ල තහවුරු කර සුරකින්න",
      discard: "ඉවත් කරන්න",
      samplePrompts: [
        "අද රු. 12,500 ක බඩු විකුණුවා.",
        "අද රු. 12,500 ක බඩු විකුණුවා සහ විදුලි බිලට රු. 2,000 ක් ගෙව්වා.",
        "තොග මිලදී ගැනීම සඳහා රු. 3,000 ක් ගෙව්වා.",
      ],
    },
    assistant: {
      placeholder: "විකුණුම්, වියදම් හෝ ප්‍රතිඵල ගැන අසන්න...",
      send: "යවන්න",
      verifiedInsights: "තහවුරු කළ තොරතුරු",
      suggestedQuestions: [
        "අද මගේ විකුණුම් කොපමණද?",
        "මෙම මාසයේ මුළු වියදම් කොපමණද?",
        "මගේ මෙහෙයුම් ප්‍රතිඵලය කුමක්ද?",
        "වැඩිම වියදම් කාණ්ඩය කුමක්ද?",
        "මෑත ගනුදෙනු පෙන්වන්න.",
      ],
      welcome: (businessName, currency) =>
        `ආයුබෝවන්! ${businessName} හි තහවුරු කළ ${currency} විකුණුම්, වියදම් හෝ මෙහෙයුම් ප්‍රතිඵල ගැන ඕනෑම ප්‍රශ්නයක් අසන්න.`,
    },
  },
  ta: {
    nav: {
      dashboard: "முகப்பு",
      transactions: "பரிவர்த்தனைகள்",
      capture: "AI பதிவு",
      assistant: "AI உதவியாளர்",
      settings: "அமைப்புகள்",
      addBusiness: "புதிய வணிகம் சேர்க்க",
      signOut: "வெளியேறு",
      signingOut: "வெளியேறுகிறது...",
    },
    landing: {
      badge: "இலங்கை சிறு வணிகங்களுக்கான AI கணக்கியல்",
      heroStart: "ரசீதுகள் மற்றும் தினசரி குறிப்புகளை",
      heroHighlight: "சரிபார்க்கப்பட்ட கணக்குகளாக மாற்றுங்கள்.",
      heroDesc:
        "ரசீதைப் புகைப்படம் எடுக்கவும் அல்லது தமிழ், சிங்களம், ஆங்கிலத்தில் தட்டச்சு செய்யவும். நீங்கள் உறுதிப்படுத்தும் வரை எதுவும் கணக்கில் சேமிக்கப்படாது.",
      ctaPrimary: "இலவசமாகத் தொடங்குங்கள்",
      ctaSecondary: "உள்நுழையவும்",
      signIn: "உள்நுழைக",
      getStarted: "தொடங்குக",
      howItWorks: "BizMate AI எவ்வாறு செயல்படுகிறது",
      howItWorksSub: "மூன்று எளிய படிகளில் உங்கள் வணிகக் கணக்குகளை நிர்வகிக்கவும்.",
      bottomTitle: "உங்கள் வணிக நிதியை எளிதாக்கத் தயாரா?",
      bottomSub:
        "ஒரு நிமிடத்தில் உங்கள் கடையை அமைத்து, AI உதவியுடன் நேரத்தை மிச்சப்படுத்துங்கள்.",
    },
    dashboard: {
      todayPulse: "இன்று",
      monthPulse: "இந்த மாதம்",
      recordedSales: "மொத்த விற்பனை",
      recordedExpenses: "மொத்த செலவுகள்",
      operatingResult: "செயல்பாட்டு முடிவு",
      transactions: "பரிவர்த்தனைகள்",
      dailyChartTitle: "தினசரி விற்பனை vs செலவுகள்",
      recentTransactions: "சமீபத்திய பரிவர்த்தனைகள்",
      expenseBreakdown: "செலவு விவரம்",
      viewAll: "அனைத்தையும் பார்",
    },
    transactions: {
      exportCsv: "CSV பதிவிறக்கு",
      addTransaction: "புதிய பரிவர்த்தனை",
      filters: "வடிகட்டிகள்",
      allTypes: "அனைத்தும்",
      salesOnly: "விற்பனை மட்டும்",
      expensesOnly: "செலவுகள் மட்டும்",
      clearFilters: "அழி",
    },
    capture: {
      receiptTab: "ரசீது புகைப்படம் / PDF",
      textTab: "உரை குறிப்பு",
      extractBtn: "AI பரிந்துரையைப் பெறுக",
      extracting: "AI பகுப்பாய்வு செய்கிறது...",
      confirmSave: "உறுதிப்படுத்தி சேமி",
      confirmAll: "அனைத்தையும் சேமி",
      discard: "நீக்கு",
      samplePrompts: [
        "இன்று 12,500 ரூபாய் மளிகைப் பொருட்கள் விற்றேன்.",
        "இன்று 12,500 ரூபாய் விற்பனை செய்தேன், மின்சாரக் கட்டணம் 2,000 ரூபாய் செலுத்தினேன்.",
        "சரக்கு கொள்முதலுக்கு 3,000 ரூபாய் செலுத்தினேன்.",
      ],
    },
    assistant: {
      placeholder: "விற்பனை, செலவுகள் அல்லது வகைகள் பற்றி கேளுங்கள்...",
      send: "அனுப்பு",
      verifiedInsights: "சரிபார்க்கப்பட்ட தகவல்கள்",
      suggestedQuestions: [
        "இன்று எனது விற்பனை எவ்வளவு?",
        "இந்த மாத மொத்த செலவுகள் எவ்வளவு?",
        "எனது செயல்பாட்டு முடிவு என்ன?",
        "அதிக செலவு எதில் ஏற்பட்டுள்ளது?",
        "சமீபத்திய பரிவர்த்தனைகளைக் காட்டு.",
      ],
      welcome: (businessName, currency) =>
        `வணக்கம்! ${businessName} நிறுவனத்தின் உறுதிப்படுத்தப்பட்ட ${currency} விற்பனை, செலவுகள் மற்றும் செயல்பாட்டு முடிவு குறித்து எதையும் கேளுங்கள்.`,
    },
  },
};

export function useT(): { language: AppLanguage; copy: UiCopy } {
  const { language } = useLanguage();
  return { language, copy: COPY[language] };
}
