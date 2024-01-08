import mongoose from "mongoose";
import paginator from "mongoose-paginate-v2";

mongoose.plugin(paginator);
const { ObjectId } = mongoose.Schema;

const TransactionSchema = new mongoose.Schema(
	{
		user: { type: ObjectId, ref: "User" },
		item_id: { type: String, default: "" },
		provider: { type: String, default: "" },
		description: { type: String, default: "" },
		type: { type: String, default: "transaction" },
		reference: { type: String, required: true },
		statusText: { type: String, default: "pending", trim: true },
		status: { type: Boolean, default: true },
		properties: { type: Object, default: null },
		deviceProperties: { type: Object, default: null },
		amount: { type: Number, default: 0 },
		actualAmount: { type: Number, default: 0 },
		domain: { type: String, default: "live" },
		channel: { type: String, default: "auth" },
		profit: { type: Number, default: 0 },
		prevBalance: { type: Number, default: 0 },
		balance: { type: Number, default: 0 },
		case: { type: String, default: "auto" },
		transactionType: { type: String, default: "" },
		walletType: { type: String, default: "MAIN_WALLET" },
		volume: { type: Number, default: 0 },
		code: { type: Number, default: 200 },
		commission: { type: ObjectId, ref: "History" },
		authorizer: { type: ObjectId, ref: "User" },
	},
	{ timestamps: true }
);

export default mongoose.model("Transaction", TransactionSchema);
