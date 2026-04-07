import React, { useState } from "react";

const initialFormState = {
  senderName: "",
  receiverName: "",
  amount: "",
  transactionType: "",
  category: "",
  date: ""
};

export default function TransactionForm({ onSubmitTransaction }) {
  const [formData, setFormData] = useState(initialFormState);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const nextErrors = {};

    if (!formData.senderName.trim()) {
      nextErrors.senderName = "Sender name is required.";
    }

    if (!formData.receiverName.trim()) {
      nextErrors.receiverName = "Receiver name is required.";
    }

    const numericAmount = Number(formData.amount);
    if (!formData.amount || Number.isNaN(numericAmount) || numericAmount <= 0) {
      nextErrors.amount = "Amount must be greater than 0.";
    }

    if (!formData.transactionType) {
      nextErrors.transactionType = "Transaction type is required.";
    }

    if (!formData.category) {
      nextErrors.category = "Category is required.";
    }

    if (!formData.date) {
      nextErrors.date = "Date is required.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!validate()) {
      return;
    }

    setSubmitting(true);

    const payload = {
      ...formData,
      amount: Number(formData.amount)
    };

    const result = await onSubmitTransaction(payload);

    if (result.success) {
      setFormData(initialFormState);
      setErrors({});
    } else if (result.message) {
      setErrors((prev) => ({ ...prev, submit: result.message }));
    }

    setSubmitting(false);
  };

  return (
    <section className="card">
      <h2>Add Transaction</h2>

      <form className="form-grid" onSubmit={handleSubmit} noValidate>
        <label>
          Sender Name
          <input
            type="text"
            name="senderName"
            value={formData.senderName}
            onChange={handleChange}
          />
          {errors.senderName && <span className="field-error">{errors.senderName}</span>}
        </label>

        <label>
          Receiver Name
          <input
            type="text"
            name="receiverName"
            value={formData.receiverName}
            onChange={handleChange}
          />
          {errors.receiverName && <span className="field-error">{errors.receiverName}</span>}
        </label>

        <label>
          Amount
          <input
            type="number"
            name="amount"
            value={formData.amount}
            onChange={handleChange}
            min="0.01"
            step="0.01"
          />
          {errors.amount && <span className="field-error">{errors.amount}</span>}
        </label>

        <label>
          Transaction Type
          <select
            name="transactionType"
            value={formData.transactionType}
            onChange={handleChange}
          >
            <option value="">Select type</option>
            <option value="credit">Credit</option>
            <option value="debit">Debit</option>
          </select>
          {errors.transactionType && <span className="field-error">{errors.transactionType}</span>}
        </label>

        <label>
          Category
          <select name="category" value={formData.category} onChange={handleChange}>
            <option value="">Select category</option>
            <option value="Food">Food</option>
            <option value="Travel">Travel</option>
            <option value="Bills">Bills</option>
            <option value="Shopping">Shopping</option>
            <option value="Others">Others</option>
          </select>
          {errors.category && <span className="field-error">{errors.category}</span>}
        </label>

        <label>
          Date
          <input type="date" name="date" value={formData.date} onChange={handleChange} />
          {errors.date && <span className="field-error">{errors.date}</span>}
        </label>

        {errors.submit && <p className="field-error submit-error">{errors.submit}</p>}

        <button type="submit" disabled={submitting}>
          {submitting ? "Saving..." : "Add Transaction"}
        </button>
      </form>
    </section>
  );
}
