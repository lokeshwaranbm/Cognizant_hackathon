import mongoose from "mongoose";

const bankTransactionSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    plaidTransactionId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    amount: {
      type: Number,
      required: true,
      min: 0
    },
    category: {
      type: String,
      default: "Others"
    },
    type: {
      type: String,
      enum: ["credit", "debit"],
      required: true
    },
    date: {
      type: Date,
      required: true
    },
    merchantName: {
      type: String,
      default: ""
    },
    raw: {
      type: Object,
      default: {}
    }
  },
  {
    timestamps: true
  }
);

const BankTransaction = mongoose.model("BankTransaction", bankTransactionSchema);

export default BankTransaction;
