import Transaction from "../models/Transaction.js";
import BankTransaction from "../models/BankTransaction.js";
import {
  calculateFinancialSummary,
  calculateCategoryAnalysis,
  generateInsights
} from "../services/analysisService.js";
import { buildFinancialPrompt } from "../services/promptService.js";
import { askLlm } from "../services/llmService.js";
import { getTransactions } from "../services/plaidService.js";

const mapPlaidCategory = (transaction) => {
  const primaryCategory =
    transaction.personal_finance_category?.primary ||
    transaction.personal_finance_category?.detailed ||
    transaction.category?.[0] ||
    "Others";

  const normalized = String(primaryCategory).toLowerCase();

  if (normalized.includes("food")) {
    return "Food";
  }

  if (normalized.includes("travel") || normalized.includes("transport")) {
    return "Travel";
  }

  if (normalized.includes("bill") || normalized.includes("utilities")) {
    return "Bills";
  }

  if (normalized.includes("shop") || normalized.includes("retail")) {
    return "Shopping";
  }

  return "Others";
};

const mapPlaidType = (transaction) => {
  const primaryCategory =
    transaction.personal_finance_category?.primary ||
    transaction.personal_finance_category?.detailed ||
    "";

  if (String(primaryCategory).toUpperCase().includes("INCOME")) {
    return "credit";
  }

  if (Number(transaction.amount) < 0) {
    return "credit";
  }

  return "debit";
};

const toBankTransaction = (transaction, userId) => ({
  userId,
  plaidTransactionId: transaction.transaction_id,
  amount: Math.abs(Number(transaction.amount) || 0),
  category: mapPlaidCategory(transaction),
  type: mapPlaidType(transaction),
  date: transaction.date,
  merchantName: transaction.merchant_name || transaction.name || "",
  raw: transaction
});

const pullAndStoreIfNeeded = async (userId, accessToken) => {
  if (!accessToken) {
    return;
  }

  const latest = await getTransactions(accessToken);

  const operations = latest.map((transaction) => ({
    updateOne: {
      filter: { plaidTransactionId: transaction.transaction_id },
      update: { $set: toBankTransaction(transaction, userId) },
      upsert: true
    }
  }));

  if (operations.length) {
    await BankTransaction.bulkWrite(operations);
  }
};

const getLiveFinancialTransactions = async ({ userId, accessToken }) => {
  await pullAndStoreIfNeeded(userId, accessToken);

  const plaidTransactions = await BankTransaction.find().sort({ date: -1 });

  const normalizedPlaidTransactions = plaidTransactions.map((transaction) => ({
    amount: Number(transaction.amount) || 0,
    type: transaction.type,
    category: transaction.category || "Others",
    date: transaction.date
  }));

  const manualTransactions = await Transaction.find().sort({ date: -1 });

  const normalizedManualTransactions = manualTransactions.map((transaction) => ({
    amount: Number(transaction.amount) || 0,
    type: transaction.transactionType || transaction.type,
    category: transaction.category || "Others",
    date: transaction.date
  }));

  const combinedTransactions = [...normalizedPlaidTransactions, ...normalizedManualTransactions];

  return combinedTransactions.filter(
    (transaction) => transaction.amount > 0 && Boolean(transaction.type)
  );
};

const buildStructuredAiResponse = ({ llmResponse, summary, categoryAnalysis, insights }) => {
  const structured = llmResponse.json || {};

  return {
    summary: structured.summary || {
      income: summary.totalIncome,
      expenses: summary.totalExpenses,
      savings: summary.savings
    },
    breakdown:
      structured.breakdown || [
        { category: "Food", amount: categoryAnalysis.foodSpending },
        { category: "Travel", amount: categoryAnalysis.travelSpending },
        { category: "Bills", amount: categoryAnalysis.billsSpending },
        { category: "Other", amount: 0 }
      ],
    explanation:
      structured.explanation ||
      `Your income is Rs ${summary.totalIncome.toFixed(2)}, your expenses are Rs ${summary.totalExpenses.toFixed(2)}, and your savings are Rs ${summary.savings.toFixed(2)}. Bills remain the main category to monitor. You are saving well overall, so keeping discretionary spending stable will help you improve further.`,
    insight: structured.insight || insights[0] || "Spending patterns look balanced this period.",
    tips:
      structured.tips || [
        "Review your top spending category monthly.",
        "Set a fixed savings transfer after income arrives.",
        "Reduce one non-essential expense by 10% this month."
      ]
  };
};

export const askAiHandler = async (req, res) => {
  try {
    const { question, userId = "demo-user", access_token: accessToken } = req.body;

    if (!question || !String(question).trim()) {
      return res.status(400).json({
        success: false,
        message: "question is required."
      });
    }

    const transactions = await getLiveFinancialTransactions({ userId, accessToken });

    if (!transactions.length) {
      return res.status(400).json({
        success: false,
        message:
          "No transaction data found. Add transactions in the app or sync Plaid data first."
      });
    }

    const summary = calculateFinancialSummary(transactions);
    const categoryAnalysis = calculateCategoryAnalysis(transactions);
    const insights = generateInsights(summary, categoryAnalysis);

    const prompt = buildFinancialPrompt({
      question,
      summary,
      categoryAnalysis,
      insights
    });

    const llmResponse = await askLlm({
      prompt,
      summary,
      categoryAnalysis,
      insights,
      question
    });

    const structuredResponse = buildStructuredAiResponse({
      llmResponse,
      summary,
      categoryAnalysis,
      insights
    });

    return res.status(200).json({
      ...structuredResponse,
      provider: llmResponse.provider,
      rawAnswer: llmResponse.answer,
      categoryAnalysis,
      insights
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const demoAiRunHandler = async (req, res) => {
  try {
    const { question, userId = "demo-user", access_token: accessToken } = req.body;

    if (!question || !String(question).trim()) {
      return res.status(400).json({
        success: false,
        message: "question is required."
      });
    }

    const transactions = await getLiveFinancialTransactions({ userId, accessToken });

    if (!transactions.length) {
      return res.status(400).json({
        success: false,
        message: "No transaction data found. Add transactions in the app or sync Plaid data first."
      });
    }

    const summary = calculateFinancialSummary(transactions);
    const categoryAnalysis = calculateCategoryAnalysis(transactions);
    const insights = generateInsights(summary, categoryAnalysis);

    const prompt = buildFinancialPrompt({
      question,
      summary,
      categoryAnalysis,
      insights
    });

    const llmResponse = await askLlm({
      prompt,
      summary,
      categoryAnalysis,
      insights,
      question
    });

    const structuredResponse = buildStructuredAiResponse({
      llmResponse,
      summary,
      categoryAnalysis,
      insights
    });

    return res.status(200).json({
      success: true,
      mode: "live",
      ...structuredResponse,
      provider: llmResponse.provider,
      rawAnswer: llmResponse.answer,
      categoryAnalysis,
      insights,
      transactionCount: transactions.length
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
