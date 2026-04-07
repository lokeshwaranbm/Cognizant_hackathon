import BankTransaction from "../models/BankTransaction.js";
import {
  createLinkToken,
  exchangePublicToken,
  getTransactions
} from "../services/plaidService.js";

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

export const createLinkTokenHandler = async (req, res) => {
  try {
    const userId = req.body.userId || "demo-user";
    const tokenData = await createLinkToken(userId);

    return res.status(200).json({
      success: true,
      link_token: tokenData.link_token,
      expiration: tokenData.expiration
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const exchangePublicTokenHandler = async (req, res) => {
  try {
    const { public_token: publicToken } = req.body;

    if (!publicToken) {
      return res.status(400).json({
        success: false,
        message: "public_token is required."
      });
    }

    const tokenData = await exchangePublicToken(publicToken);

    return res.status(200).json({
      success: true,
      access_token: tokenData.access_token,
      item_id: tokenData.item_id
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const syncTransactionsHandler = async (req, res) => {
  try {
    const { access_token: accessToken, userId = "demo-user", startDate, endDate } = req.body;

    if (!accessToken) {
      return res.status(400).json({
        success: false,
        message: "access_token is required."
      });
    }

    const plaidTransactions = await getTransactions(accessToken, startDate, endDate);

    const mappedTransactions = plaidTransactions.map((transaction) => ({
      userId,
      plaidTransactionId: transaction.transaction_id,
      amount: Math.abs(Number(transaction.amount) || 0),
      category: mapPlaidCategory(transaction),
      type: mapPlaidType(transaction),
      date: transaction.date,
      merchantName: transaction.merchant_name || transaction.name || "",
      raw: transaction
    }));

    const operations = mappedTransactions.map((transaction) => ({
      updateOne: {
        filter: { plaidTransactionId: transaction.plaidTransactionId },
        update: { $set: transaction },
        upsert: true
      }
    }));

    if (operations.length) {
      await BankTransaction.bulkWrite(operations);
    }

    return res.status(200).json({
      success: true,
      count: mappedTransactions.length,
      transactions: mappedTransactions
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
