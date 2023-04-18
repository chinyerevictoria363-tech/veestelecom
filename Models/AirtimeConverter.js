import mongoose from "mongoose";
const { ObjectId } = mongoose.Schema;

const AirtimeConverterSchema = new mongoose.Schema(
	{
		reference: { type: String, required: true },
		item_id: { type: String, unique: true, required: true },
		network: { type: String, required: true },
		bank_name: { type: String, required: true },
		account_number: { type: String, required: true },
		amount: { type: Number, required: true },
		account_name: { type: String, required: true },
		statusText: { type: String, default: "pending" },
		status: { type: Boolean, default: false },
		reason: { type: String, default: "" },
		number_sent_to: { type: String, default: "" },
		credit_mode: { type: String, default: "bank" },
		user: {
			type: ObjectId,
			ref: "User",
		},
		domain: { type: String, default: "live" },
		channel: { type: String, default: "auth" },
	},
	{ timestamps: true }
);

export default mongoose.model("AirtimeConverter", AirtimeConverterSchema);
