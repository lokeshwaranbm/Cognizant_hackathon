import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { usePlaidLink } from "react-plaid-link";

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"
});

const ACCESS_TOKEN_STORAGE_KEY = "plaid_access_token";
const USER_ID_STORAGE_KEY = "plaid_user_id";

const normalizeTransaction = (transaction) => {
  if (!transaction || typeof transaction !== "object") {
    return null;
  }

  return {
    id: transaction.id || transaction._id || transaction.plaidTransactionId || "",
    senderName: transaction.senderName || transaction.sender || transaction.merchantName || "-",
    receiverName: transaction.receiverName || transaction.receiver || "-",
    amount: Number(transaction.amount) || 0,
    transactionType: (transaction.type || transaction.transactionType || "").toLowerCase(),
    category: transaction.category || "Others",
    date: transaction.date ? String(transaction.date).slice(0, 10) : "-"
  };
};

export default function PlaidConnectPanel({ userId: providedUserId, onTransactionsLoaded }) {
  const [linkToken, setLinkToken] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [loadingTransactions, setLoadingTransactions] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [transactions, setTransactions] = useState([]);
  const [shouldOpenLink, setShouldOpenLink] = useState(false);

  const userId = useMemo(() => {
    return providedUserId || localStorage.getItem(USER_ID_STORAGE_KEY) || "demo-user";
  }, [providedUserId]);

  useEffect(() => {
    localStorage.setItem(USER_ID_STORAGE_KEY, userId);
  }, [userId]);

  const fetchTransactions = async () => {
    setLoadingTransactions(true);
    setError("");

    try {
      const [manualTransactionsResponse, plaidSyncResponse] = await Promise.allSettled([
        apiClient.get("/transactions"),
        apiClient.post("/sync-transactions", {
          access_token: localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY),
          userId
        })
      ]);

      const manualTransactions =
        manualTransactionsResponse.status === "fulfilled"
          ? Array.isArray(manualTransactionsResponse.value.data)
            ? manualTransactionsResponse.value.data
            : []
          : [];

      const syncedTransactions =
        plaidSyncResponse.status === "fulfilled"
          ? Array.isArray(plaidSyncResponse.value.data.transactions)
            ? plaidSyncResponse.value.data.transactions
            : []
          : [];

      const combined = [...syncedTransactions, ...manualTransactions]
        .map(normalizeTransaction)
        .filter(Boolean);

      const deduped = Array.from(
        new Map(combined.map((transaction) => [transaction.id || `${transaction.date}-${transaction.amount}-${transaction.category}`, transaction])).values()
      );

      setTransactions(deduped);
      if (typeof onTransactionsLoaded === "function") {
        onTransactionsLoaded(deduped);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Unable to load transactions.");
    } finally {
      setLoadingTransactions(false);
    }
  };

  const handleConnectBank = async () => {
    setConnecting(true);
    setError("");
    setSuccessMessage("");

    try {
      const response = await apiClient.post("/create-link-token", { userId });
      const token = response.data.link_token;

      if (!token) {
        throw new Error("Link token was not returned by the backend.");
      }

      setLinkToken(token);
      setShouldOpenLink(true);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Unable to create link token.");
    } finally {
      setConnecting(false);
    }
  };

  const handlePlaidSuccess = async (publicToken, metadata) => {
    try {
      setError("");
      setSuccessMessage("Bank connected successfully. Exchanging token...");

      const exchangeResponse = await apiClient.post("/exchange-public-token", {
        public_token: publicToken
      });

      const accessToken = exchangeResponse.data.access_token;
      if (!accessToken) {
        throw new Error("Access token was not returned by the backend.");
      }

      localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, accessToken);

      setSuccessMessage(
        `Connected to ${metadata?.institution?.name || "your bank"}. Loading transactions...`
      );

      await fetchTransactions();
      setSuccessMessage("Bank connected and transactions loaded.");
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Unable to exchange Plaid token.");
      setSuccessMessage("");
    }
  };

  const plaidConfig = useMemo(
    () => ({
      token: linkToken,
      onSuccess: handlePlaidSuccess,
      onExit: (errorInfo) => {
        if (errorInfo) {
          setError(errorInfo.error_message || "Plaid Link exited with an error.");
        }
      }
    }),
    [linkToken]
  );

  const { open, ready } = usePlaidLink(plaidConfig);

  useEffect(() => {
    if (shouldOpenLink && ready && linkToken) {
      open();
      setShouldOpenLink(false);
    }
  }, [shouldOpenLink, ready, linkToken, open]);

  useEffect(() => {
    const savedAccessToken = localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
    if (savedAccessToken) {
      fetchTransactions();
    }
  }, []);

  return (
    <section className="card plaid-card">
      <div className="plaid-header">
        <div>
          <h2>Connect Bank</h2>
          <p>Link your bank account, exchange the public token, and load transaction history.</p>
        </div>

        <button type="button" onClick={handleConnectBank} disabled={connecting || loadingTransactions}>
          {connecting ? "Preparing Link..." : "Connect Bank"}
        </button>
      </div>

      {error && <p className="error-banner">{error}</p>}
      {successMessage && <p className="success-banner">{successMessage}</p>}

      <div className="plaid-meta">
        <p><strong>User:</strong> {userId}</p>
        <p><strong>Link Ready:</strong> {ready ? "Yes" : "Loading..."}</p>
        <p><strong>Access Token Stored:</strong> {Boolean(localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY)) ? "Yes" : "No"}</p>
      </div>

      <div className="plaid-transactions">
        <div className="plaid-transactions-header">
          <h3>Transaction List</h3>
          <button type="button" onClick={fetchTransactions} disabled={loadingTransactions}>
            {loadingTransactions ? "Refreshing..." : "Refresh Transactions"}
          </button>
        </div>

        {loadingTransactions ? (
          <p>Loading transactions...</p>
        ) : transactions.length ? (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Sender</th>
                  <th>Receiver</th>
                  <th>Amount</th>
                  <th>Type</th>
                  <th>Category</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((transaction) => (
                  <tr key={transaction.id}>
                    <td>{transaction.senderName}</td>
                    <td>{transaction.receiverName}</td>
                    <td>{transaction.amount.toFixed(2)}</td>
                    <td className={transaction.transactionType === "credit" ? "type-credit" : "type-debit"}>
                      {transaction.transactionType || "-"}
                    </td>
                    <td>{transaction.category}</td>
                    <td>{transaction.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No transactions loaded yet. Connect your bank to fetch them.</p>
        )}
      </div>
    </section>
  );
}
