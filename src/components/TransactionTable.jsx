import React from "react";

export default function TransactionTable({ transactions }) {
  const safeTransactions = Array.isArray(transactions)
    ? transactions.filter((transaction) => transaction && typeof transaction === "object")
    : [];

  if (!safeTransactions.length) {
    return <p>No transactions yet.</p>;
  }

  return (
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
          {safeTransactions.map((transaction, index) => (
            <tr key={transaction.id || `${transaction.senderName || "unknown"}-${transaction.date || "no-date"}-${index}`}>
              <td>{transaction.senderName || "-"}</td>
              <td>{transaction.receiverName || "-"}</td>
              <td>{Number(transaction.amount || 0).toFixed(2)}</td>
              <td className={transaction.transactionType === "credit" ? "type-credit" : "type-debit"}>
                {transaction.transactionType || "-"}
              </td>
              <td>{transaction.category || "-"}</td>
              <td>{transaction.date || "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
