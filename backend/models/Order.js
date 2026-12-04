const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true },
  },
  { _id: false }
);

// Lifecycle: new -> packed -> delivered, or cancelled from new/packed.
// Stock is taken when the order is placed and returned on cancel.
// A sale is recorded once, when the order is delivered.
const orderSchema = new mongoose.Schema(
  {
    business: { type: mongoose.Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    orderNumber: { type: String, required: true, unique: true },
    customerName: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true },
    fulfillment: { type: String, enum: ["pickup", "delivery"], default: "pickup" },
    address: { type: String, default: "", maxlength: 300 },
    items: { type: [orderItemSchema], default: [] },
    total: { type: Number, required: true },
    paymentMethod: { type: String, default: "cod" },
    status: { type: String, enum: ["new", "packed", "delivered", "cancelled"], default: "new", index: true },
    stockReserved: { type: Boolean, default: false },
    saleRecorded: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
