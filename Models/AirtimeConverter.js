import mongoose from "mongoose";
import paginator from "mongoose-paginate-v2";

mongoose.plugin(paginator);
const { ObjectId } = mongoose.Schema;

const AirtimeConverterSchema = new mongoose.Schema(
	{
		reference: { type: String, required: true },
		item_id: { type: String, unique: true, required: true },
		network: { type: String, required: true },
		bank_name: { type: String },
		account_number: { type: String },
		amount: { type: Number, required: true },
		returnAmount: { type: Number, required: true },
		account_name: { type: String },
		statusText: { type: String, default: "pending" },
		status: { type: Boolean, default: false },
		reason: { type: String, default: "" },
		number_sent_to: { type: String, default: "" },
		credit_mode: { type: String, default: "bank" },
		user: {
			type: ObjectId,
			ref: "User",
			index: true,
		},
		domain: { type: String, default: "live" },
		channel: { type: String, default: "auth" },
		authorizer: { type: ObjectId, ref: "User" },
	},
	{ timestamps: true }
);

export default mongoose.model("AirtimeConverter", AirtimeConverterSchema);
