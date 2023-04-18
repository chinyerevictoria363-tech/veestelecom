import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema;

const AutoBuySchema = new mongoose.Schema(
	{
		user: {
			type: ObjectId,
			required: true,
			ref: "User",
		},
		type: { type: String, default: "transaction" },
		item_id: { type: String, required: true },
		frequency: { type: String, required: true },
		rate: { type: Array },
		properties: { type: Object, default: null },
		nextInvocation: { type: Date, default: null },
		prevInvocation: { type: Date, default: null },
		numberOfInvocation: { type: Number, default: 0 },
		deviceProperties: { type: Object, default: null },
		channel: { type: String, default: "auth" },
	},
	{ timestamps: true }
);

export default mongoose.model("AutoBuy", AutoBuySchema);
