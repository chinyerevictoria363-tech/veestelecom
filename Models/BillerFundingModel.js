import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema;

const BillerFundingSchema = new mongoose.Schema(
	{
		user: { type: ObjectId, ref: "User", required: true },
		biller: { type: ObjectId, ref: "Biller", required: true },
		billerId: { type: String, required: true },
		amount: { type: Number, required: true },
		deviceProperties: { type: Object, default: null },
	},
	{ timestamps: true }
);

export default mongoose.model("BillerFunding", BillerFundingSchema);
