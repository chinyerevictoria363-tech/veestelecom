import mongoose from "mongoose";
import paginator from "mongoose-paginate-v2";

mongoose.plugin(paginator);
const { ObjectId } = mongoose.Schema;

const CgHistorySchema = new mongoose.Schema(
	{
		type: { type: String, default: "debit", index: true },
		prevBalance: { type: Number, default: 0 },
		balance: { type: Number, default: 0 },
		amount: { type: Number, default: 0 },
		price: { type: Number, default: 0 },
		data: { type: Object, default: null },
		item_id: { type: String, default: "" },
		transaction: { type: ObjectId, refPath: "transPath" },
		transPath: { type: String, default: "Transaction" },
		user: { type: ObjectId, ref: "User", index: true },
		usage: { type: String, default: "wallet", index: true },
		description: { type: String, default: "fund" },
		title: { type: String, default: "cgwallet" },
		case: { type: String, default: "auto" },
		domain: { type: String, default: "live" },
		channel: { type: String, default: "auth" },
		status: { type: Boolean, default: true },
		deviceProperties: { type: Object, default: null },
		statusText: { type: String, default: "successful" },
		authorizer: { type: ObjectId, ref: "User" },
	},
	{ timestamps: true }
);

export default mongoose.model("CgHistory", CgHistorySchema);
