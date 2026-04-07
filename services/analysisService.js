const toNumber = (value) => Number(value) || 0;

export const calculateFinancialSummary = (transactions) => {
  const summary = transactions.reduce(
    (acc, transaction) => {
      const amount = toNumber(transaction.amount);

      if (transaction.type === "credit") {
        acc.totalIncome += amount;
      }

      if (transaction.type === "debit") {
        acc.totalExpenses += amount;
      }

      return acc;
    },
    {
      totalIncome: 0,
      totalExpenses: 0
    }
  );

  const savings = summary.totalIncome - summary.totalExpenses;

  return {
    ...summary,
    savings
  };
};

export const calculateCategoryAnalysis = (transactions) => {
  const totals = {
    foodSpending: 0,
    travelSpending: 0,
    billsSpending: 0
  };

  transactions.forEach((transaction) => {
    if (transaction.type !== "debit") {
      return;
    }

    const amount = toNumber(transaction.amount);
    const category = String(transaction.category || "").toLowerCase();

    if (category.includes("food")) {
      totals.foodSpending += amount;
    }

    if (category.includes("travel") || category.includes("transport")) {
      totals.travelSpending += amount;
    }

    if (category.includes("bill") || category.includes("utilities")) {
      totals.billsSpending += amount;
    }
  });

  return totals;
};

export const generateInsights = (summary, categoryAnalysis) => {
  const insights = [];

  if (summary.totalIncome > 0) {
    const expenseRatio = summary.totalExpenses / summary.totalIncome;
    const savingsRatio = summary.savings / summary.totalIncome;

    if (expenseRatio > 0.7) {
      insights.push("Overspending alert: expenses are above 70% of income.");
    }

    if (savingsRatio < 0.2) {
      insights.push("Low savings alert: savings are below 20% of income.");
    }
  }

  if (categoryAnalysis.foodSpending > 10000) {
    insights.push("High food spending detected.");
  }

  if (categoryAnalysis.travelSpending > 8000) {
    insights.push("High travel spending detected.");
  }

  if (categoryAnalysis.billsSpending > 10000) {
    insights.push("High bills spending detected.");
  }

  if (!insights.length) {
    insights.push("Spending patterns look balanced this period.");
  }

  return insights;
};
