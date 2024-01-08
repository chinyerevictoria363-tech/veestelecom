import mongoose from "mongoose";
import autopopulate from "mongoose-autopopulate";
import paginator from "mongoose-paginate-v2";

mongoose.plugin(paginator);
mongoose.plugin(autopopulate);
const { ObjectId } = mongoose.Schema;

const WebhookSchema = new mongoose.Schema(
	{
		user: { type: ObjectId, ref: "User" },
		transaction: { type: ObjectId, ref: "Transaction", autopopulate: true },
		attempt: { type: Number, default: 0 },
		response: { type: Object },
		code: { type: Number, default: null },
	},
	{ timestamps: true }
);

export default mongoose.model("Webhook", WebhookSchema);
