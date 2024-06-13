import mongoose from "mongoose";
import paginator from "mongoose-paginate-v2";

mongoose.plugin(paginator);
const { ObjectId } = mongoose.Schema;

const HistorySchema = new mongoose.Schema(
	{
		type: { type: String, default: "debit", index: true },
		prevBalance: { type: Number, default: 0 },
		balance: { type: Number, default: 0 },
		amount: { type: Number, default: 0, index: true },
		data: { type: Object, default: null },
		item_id: { type: String, default: "", index: true },
		transaction: { type: ObjectId, refPath: "transPath", index: true },
		transPath: { type: String, default: "Transaction" },
		user: { type: ObjectId, ref: "User", index: true },
		usage: { type: String, default: "wallet", index: true },
		description: { type: String, default: "fund", index: true },
		title: { type: String, default: "wallet", index: true },
		case: { type: String, default: "auto", index: true },
		domain: { type: String, default: "live", index: true },
		channel: { type: String, default: "auth", index: true },
		status: { type: Boolean, default: true },
		deviceProperties: { type: Object, default: null },
		statusText: { type: String, default: "successful" },
		upgradeRefund: { type: String, default: "", index: true },
		authorizer: { type: ObjectId, ref: "User" },
	},
	{ timestamps: true }
);

export default mongoose.model("History", HistorySchema);
