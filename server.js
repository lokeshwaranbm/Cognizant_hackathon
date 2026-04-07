import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import Transaction from "./models/Transaction.js";
import plaidRoutes from "./routes/plaidRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";

dotenv.config({ override: true });

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/banking_db";

app.use(cors());
app.use(express.json());

app.use("/", plaidRoutes);
app.use("/", aiRoutes);
app.use("/api", plaidRoutes);
app.use("/api", aiRoutes);

const validateTransactionPayload = (payload) => {
  const { sender, receiver, amount, type, category, date } = payload;

  if (!sender || !receiver || !type || !category || !date) {
    return "All fields are required: sender, receiver, amount, type, category, date.";
  }

  const parsedAmount = Number(amount);
  if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
    return "Amount must be a positive number.";
  }

  if (!["credit", "debit"].includes(type)) {
    return "Type must be either credit or debit.";
  }

  if (!["Food", "Travel", "Bills", "Shopping", "Others"].includes(category)) {
    return "Category must be Food, Travel, Bills, Shopping, or Others.";
  }

  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) {
    return "Date must be a valid date.";
  }

  return null;
};

app.get("/", (_req, res) => {
  res.json({
    message: "Banking transaction backend is running.",
    modules: ["manual-transactions", "plaid", "ai-agent"]
  });
});

app.post(["/transactions", "/api/transactions"], async (req, res) => {
  try {
    const validationError = validateTransactionPayload(req.body);
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    const transaction = await Transaction.create({
      sender: req.body.sender,
      receiver: req.body.receiver,
      amount: Number(req.body.amount),
      type: req.body.type,
      category: req.body.category,
      date: req.body.date
    });

    return res.status(201).json({ success: true, data: transaction });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to create transaction.",
      error: error.message
    });
  }
});

app.get(["/transactions", "/api/transactions"], async (_req, res) => {
  try {
    const transactions = await Transaction.find().sort({ date: -1, createdAt: -1 });
    return res.status(200).json(transactions);
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch transactions.",
      error: error.message
    });
  }
});

app.get(["/summary", "/api/summary"], async (_req, res) => {
  try {
    const transactions = await Transaction.find();

    const totals = transactions.reduce(
      (acc, item) => {
        if (item.type === "credit") {
          acc.totalIncome += item.amount;
        } else if (item.type === "debit") {
          acc.totalExpenses += item.amount;
        }

        return acc;
      },
      { totalIncome: 0, totalExpenses: 0 }
    );

    const savings = totals.totalIncome - totals.totalExpenses;

    return res.status(200).json({
      totalIncome: totals.totalIncome,
      totalExpenses: totals.totalExpenses,
      savings
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to calculate summary.",
      error: error.message
    });
  }
});

app.use((err, _req, res, _next) => {
  return res.status(500).json({
    success: false,
    message: "Internal server error.",
    error: err.message
  });
});

const startServer = async () => {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log("Connected to MongoDB");

    app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
};

startServer();
