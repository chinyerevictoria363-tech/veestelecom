import mongoose from "mongoose";
import paginator from "mongoose-paginate-v2";

mongoose.plugin(paginator);
const { ObjectId } = mongoose.Schema;

const TransactionSchema = new mongoose.Schema(
	{
		user: { type: ObjectId, ref: "User", index: true },
		item_id: { type: String, default: "", index: true },
		provider: { type: String, default: "", index: true },
		description: { type: String, default: "", index: true },
		apiRefId: { type: String, index: true },
		callbackUrl: { type: String, index: true },
		type: { type: String, default: "transaction", index: true },
		reference: { type: String, required: true, index: true },
		statusText: { type: String, default: "pending", trim: true, index: true },
		status: { type: Boolean, default: true, index: true },
		properties: { type: Object, default: null },
		deviceProperties: { type: Object, default: null },
		amount: { type: Number, default: 0 },
		actualAmount: { type: Number, default: 0 },
		domain: { type: String, default: "live", index: true },
		channel: { type: String, default: "auth", index: true },
		profit: { type: Number, default: 0 },
		prevBalance: { type: Number, default: 0 },
		balance: { type: Number, default: 0 },
		case: { type: String, default: "auto", index: true },
		transactionType: { type: String, default: "", index: true },
		walletType: { type: String, default: "MAIN_WALLET", index: true },
		volume: { type: Number, default: 0, index: true },
		code: { type: Number, default: 200, index: true },
		commission: { type: ObjectId, ref: "History" },
		authorizer: { type: ObjectId, ref: "User" },
	},
	{ timestamps: true }
);

export default mongoose.model("Transaction", TransactionSchema);
