import React from "react";

export default function SummaryCards({ totalIncome, totalExpenses }) {
  const safeIncome = Number(totalIncome) || 0;
  const safeExpenses = Number(totalExpenses) || 0;

  return (
    <section className="summary-grid">
      <article className="summary-card income">
        <h3>Total Income</h3>
        <p>{safeIncome.toFixed(2)}</p>
      </article>

      <article className="summary-card expense">
        <h3>Total Expenses</h3>
        <p>{safeExpenses.toFixed(2)}</p>
      </article>
    </section>
  );
}
