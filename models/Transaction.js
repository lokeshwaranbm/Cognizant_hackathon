import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
  {
    sender: {
      type: String,
      required: [true, "Sender is required"],
      trim: true
    },
    receiver: {
      type: String,
      required: [true, "Receiver is required"],
      trim: true
    },
    amount: {
      type: Number,
      required: [true, "Amount is required"],
      min: [0.01, "Amount must be greater than 0"]
    },
    type: {
      type: String,
      required: [true, "Transaction type is required"],
      enum: {
        values: ["credit", "debit"],
        message: "Type must be either credit or debit"
      }
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      enum: {
        values: ["Food", "Travel", "Bills", "Shopping", "Others"],
        message: "Category must be Food, Travel, Bills, Shopping, or Others"
      }
    },
    date: {
      type: Date,
      required: [true, "Date is required"]
    }
  },
  {
    timestamps: { createdAt: true, updatedAt: false }
  }
);

const Transaction = mongoose.model("Transaction", transactionSchema);

export default Transaction;
