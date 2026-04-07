import React, { useState } from "react";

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
      `API returned non-JSON response. Received: ${bodyText.slice(0, 80)}`
    );
  }

  return response.json();
};

export default function AIAssistantPanel() {
  const [question, setQuestion] = useState("How can I save money?");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const handleAskAi = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_BASE_URL}/ask-ai`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ question, userId: "demo-user" })
      });

      const data = await parseApiResponse(response, "Failed to fetch AI response");
      setResult(data);
    } catch (err) {
      setError(err.message || "Unable to fetch AI response.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="card ai-card">
      <div className="ai-header">
        <div>
          <h2>AI Financial Assistant</h2>
          <p>Ask for spending advice based on the live transaction records stored in the app.</p>
        </div>
      </div>

      <form className="ai-form" onSubmit={handleAskAi}>
        <label>
          Your Question
          <textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            rows="3"
            placeholder="Ask something like: How can I reduce my monthly expenses?"
          />
        </label>

        <button type="submit" disabled={loading}>
          {loading ? "Analyzing..." : "Ask AI"}
        </button>
      </form>

      {error && <p className="error-banner">{error}</p>}

      {result && (
        <div className="ai-result">
          <div className="ai-result-summary">
            <h3>Summary</h3>
            <p>Income: ₹{Number(result.summary?.income || 0).toFixed(2)}</p>
            <p>Expenses: ₹{Number(result.summary?.expenses || 0).toFixed(2)}</p>
            <p>Savings: ₹{Number(result.summary?.savings || 0).toFixed(2)}</p>
          </div>

          <div className="ai-result-answer">
            <h3>Explanation</h3>
            <p>{result.explanation || result.rawAnswer || "No explanation available."}</p>
          </div>

          <div className="ai-result-answer">
            <h3>Insight</h3>
            <p>{result.insight || "No insight available."}</p>
          </div>

          {Array.isArray(result.breakdown) && result.breakdown.length > 0 && (
            <div className="ai-result-insights">
              <h3>Breakdown</h3>
              <ul>
                {result.breakdown.map((item, index) => (
                  <li key={`${item.category}-${index}`}>
                    {item.category}: ₹{Number(item.amount || 0).toFixed(2)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {Array.isArray(result.tips) && result.tips.length > 0 && (
            <div className="ai-result-insights">
              <h3>Tips</h3>
              <ul>
                {result.tips.map((tip, index) => (
                  <li key={`${tip}-${index}`}>{tip}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
