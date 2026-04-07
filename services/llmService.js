import Groq from "groq-sdk";

const hasGroqConfig = () => Boolean(process.env.GROQ_API_KEY);

const buildFallbackAdvice = (summary, insights, question) => {
  return [
    `Question: ${question}`,
    "Personalized guidance:",
    `- Current savings: Rs ${summary.savings.toFixed(2)}`,
    "- Try a weekly spending cap for non-essential categories.",
    "- Automate a monthly savings transfer right after salary credit.",
    "- Review top 3 expense categories and reduce one by 10-15%.",
    `- Alerts: ${insights.join(" ")}`
  ].join("\n");
};

const buildFallbackJson = (summary, categoryAnalysis, insights) => ({
  summary: {
    income: summary.totalIncome,
    expenses: summary.totalExpenses,
    savings: summary.savings
  },
  breakdown: [
    { category: "Food", amount: categoryAnalysis.foodSpending },
    { category: "Travel", amount: categoryAnalysis.travelSpending },
    { category: "Bills", amount: categoryAnalysis.billsSpending },
    { category: "Other", amount: 0 }
  ],
  explanation: [
    `Your income is Rs ${summary.totalIncome.toFixed(2)} and your savings are Rs ${summary.savings.toFixed(2)}.`,
    `Your expenses are Rs ${summary.totalExpenses.toFixed(2)}, which shows your spending is currently under control.`,
    `Bills spending is the main area to watch, since it makes up a noticeable part of your outflow.`,
    "You are saving well overall, and keeping non-essential costs steady will help you improve further."
  ].join(" "),
  insight: insights[0] || "Spending patterns look balanced this period.",
  tips: [
    "Review your top spending category monthly.",
    "Set a fixed savings transfer after income arrives.",
    "Reduce one non-essential expense by 10% this month."
  ]
});

const extractJsonFromText = (text) => {
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    const fencedMatch = text.match(/```json\s*([\s\S]*?)\s*```/i) || text.match(/```\s*([\s\S]*?)\s*```/i);

    if (fencedMatch?.[1]) {
      try {
        return JSON.parse(fencedMatch[1]);
      } catch {
        return null;
      }
    }

    const objectMatch = text.match(/\{[\s\S]*\}/);
    if (objectMatch?.[0]) {
      try {
        return JSON.parse(objectMatch[0]);
      } catch {
        return null;
      }
    }

    return null;
  }
};

export const askLlm = async ({ prompt, summary, categoryAnalysis, insights, question }) => {
  if (!hasGroqConfig()) {
    return {
      json: buildFallbackJson(summary, categoryAnalysis, insights),
      provider: "fallback"
    };
  }

  const client = new Groq({
    apiKey: process.env.GROQ_API_KEY
  });

  const completion = await client.chat.completions.create({
    model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
    messages: [
      {
        role: "system",
        content: "You are a helpful personal finance expert. Return only valid JSON and no markdown."
      },
      {
        role: "user",
        content: prompt
      }
    ],
    temperature: 0
  });

  const rawContent = completion.choices?.[0]?.message?.content || "";
  const parsedJson = extractJsonFromText(rawContent);
  const fallbackJson = buildFallbackJson(summary, categoryAnalysis, insights);
  const normalizedJson =
    parsedJson && typeof parsedJson === "object"
      ? {
          summary: parsedJson.summary || fallbackJson.summary,
          breakdown: Array.isArray(parsedJson.breakdown) ? parsedJson.breakdown : fallbackJson.breakdown,
          explanation: parsedJson.explanation || fallbackJson.explanation,
          insight: parsedJson.insight || fallbackJson.insight,
          tips: Array.isArray(parsedJson.tips) ? parsedJson.tips : fallbackJson.tips
        }
      : fallbackJson;

  return {
    answer: rawContent,
    json: normalizedJson,
    provider: "groq"
  };
};
