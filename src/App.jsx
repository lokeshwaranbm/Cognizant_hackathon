import React, { useEffect, useMemo, useState } from "react";
import TransactionForm from "./components/TransactionForm";
import TransactionTable from "./components/TransactionTable";
import SummaryCards from "./components/SummaryCards";
import AIAssistantPanel from "./components/AIAssistantPanel";
import PlaidConnectPanel from "./components/PlaidConnectPanel";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

const parseApiResponse = async (response, fallbackErrorMessage) => {
  const contentType = response.headers.get("content-type") || "";

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `${fallbackErrorMessage} (HTTP ${response.status})${errorText ? `: ${errorText.slice(0, 120)}` : ""}`
    );
  }

  if (!contentType.includes("application/json")) {
    const bodyText = await response.text();
    throw new Error(
      `API returned non-JSON response. Check backend/proxy. Received: ${bodyText.slice(0, 80)}`
    );
  }

  return response.json();
};

const normalizeTransaction = (transaction) => {
  if (!transaction || typeof transaction !== "object") {
    return null;
  }

  return {
    id: transaction.id || transaction._id || "",
    senderName: transaction.senderName || transaction.sender || "",
    receiverName: transaction.receiverName || transaction.receiver || "",
    amount: Number(transaction.amount) || 0,
    transactionType: (transaction.transactionType || transaction.type || "").toLowerCase(),
    category: transaction.category || "Others",
    date: transaction.date || ""
  };
};

const toBackendTransactionPayload = (payload) => ({
  sender: payload.senderName,
  receiver: payload.receiverName,
  amount: Number(payload.amount),
  type: payload.transactionType,
  category: payload.category,
  date: payload.date
});

const mergeTransactions = (existingTransactions, incomingTransactions) => {
  const combined = [...(incomingTransactions || []), ...(existingTransactions || [])].filter(Boolean);

  return Array.from(
    new Map(
      combined.map((transaction, index) => [
        transaction.id || `${transaction.senderName || "-"}-${transaction.date || "-"}-${transaction.amount || 0}-${index}`,
        transaction
      ])
    ).values()
  );
};

export default function App() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchTransactions = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(`${API_BASE_URL}/transactions`);
        const data = await parseApiResponse(response, "Failed to load transaction history");
        const normalized = Array.isArray(data)
          ? data.map(normalizeTransaction).filter(Boolean)
          : [];
        setTransactions(normalized);
      } catch (err) {
        setError(err.message || "Something went wrong while fetching transactions.");
      } finally {
        setLoading(false);
      }
    };

    fetchTransactions();
  }, []);

  const handleAddTransaction = async (transactionPayload) => {
    setError("");

    try {
      const response = await fetch(`${API_BASE_URL}/transactions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(toBackendTransactionPayload(transactionPayload))
      });

      const savedTransaction = await parseApiResponse(response, "Failed to save transaction");
      const transactionFromApi = savedTransaction?.data || savedTransaction;
      const normalized = normalizeTransaction(transactionFromApi);

      if (normalized) {
        setTransactions((prev) => mergeTransactions(prev, [normalized]));
      }

      return { success: true };
    } catch (err) {
      const message = err.message || "Unable to save transaction.";
      setError(message);
      return { success: false, message };
    }
  };

  const summary = useMemo(() => {
    return transactions.reduce(
      (acc, transaction) => {
        const amount = Number(transaction.amount) || 0;

        if (transaction.transactionType === "credit") {
          acc.totalIncome += amount;
        }

        if (transaction.transactionType === "debit") {
          acc.totalExpenses += amount;
        }

        return acc;
      },
      { totalIncome: 0, totalExpenses: 0 }
    );
  }, [transactions]);

  const handlePlaidTransactionsLoaded = (plaidTransactions) => {
    const normalized = Array.isArray(plaidTransactions)
      ? plaidTransactions.map(normalizeTransaction).filter(Boolean)
      : [];

    setTransactions((prev) => mergeTransactions(prev, normalized));
  };

  return (
    <div className="container">
      <header className="header">
        <h1>Dummy Banking Dashboard</h1>
        <p>Track and manage your transactions.</p>
      </header>

      {error && <p className="error-banner">{error}</p>}

      <SummaryCards
        totalIncome={summary.totalIncome}
        totalExpenses={summary.totalExpenses}
      />

      <TransactionForm onSubmitTransaction={handleAddTransaction} />

      <PlaidConnectPanel onTransactionsLoaded={handlePlaidTransactionsLoaded} />

      <AIAssistantPanel />

      <section className="card">
        <h2>Transaction History</h2>
        {loading ? (
          <p>Loading transactions...</p>
        ) : (
          <TransactionTable transactions={transactions} />
        )}
      </section>
    </div>
  );
}
