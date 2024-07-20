import mongoose from "mongoose";

const { ObjectId } = mongoose.Types;

const DataBundleSchema = new mongoose.Schema(
	{
		planId: { type: String, required: true },
		providerPlanId: { type: String, required: true },
		providerNetworkId: { type: String, required: true },
		network: { type: String, required: true },
		size: { type: String, default: "" },
		price: { type: String, required: true },
		provider_price: { type: String, required: true },
		resellerPrice: { type: String, default: "" },
		standalonePrice: { type: String, default: "" },
		apiPrice: { type: String, default: "" },
		topuserPrice: { type: String, default: "" },
		validity: { type: String, default: "" },
		allowance: { type: String, default: "" },
		enabler: { type: String, default: "enable" },
		available: { type: Boolean, default: false },
		category: { type: ObjectId, ref: "Category", required: true },
		biller: { type: ObjectId, ref: "Biller" },
		billerList: {
			type: [
				{
					biller: { type: ObjectId, ref: "Biller" },
					price: { type: ObjectId, ref: "DataPrice" },
				},
			],
		},
	},
	{ timestamps: true }
);

export default mongoose.model("DataBundle", DataBundleSchema);
