import mongoose from "mongoose";
import paginator from "mongoose-paginate-v2";

mongoose.plugin(paginator);
const { ObjectId } = mongoose.Schema;

const PendingHistorySchema = new mongoose.Schema(
	{
		amount: { type: Number, default: 0 },
		gain: { type: Number, default: 0 },
		data: { type: Object, required: true },
		user: { type: ObjectId, ref: "User" },
		status: { type: Boolean, default: false },
		statusText: { type: String, default: "pending" },
		domain: { type: String, default: "live" },
		reference: { type: String, default: "nil" },
		type: { type: String, default: "virtual" },
		provider: { type: String, default: "paystack" },
		action: { type: String, default: "approved" },
		wallet: { type: ObjectId, refPath: "walletPath" },
		walletPath: { type: String, default: "History" },
		wallet2: { type: ObjectId, refPath: "wallet2Path" },
		wallet2Path: { type: String, default: "History" },
		authorizer: { type: ObjectId, ref: "User" },
		channel: { type: String, default: "auth" },
	},
	{ timestamps: true }
);

export default mongoose.model("PendingHistory", PendingHistorySchema);
