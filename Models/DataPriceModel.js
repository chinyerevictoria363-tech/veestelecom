import mongoose from "mongoose";

const { ObjectId } = mongoose.Types;

const DataPriceSchema = new mongoose.Schema(
	{
		providerPlanId: { type: String, required: true },
		providerNetworkId: { type: String, required: true },
		price: { type: String, required: true },
		provider_price: { type: String, required: true },
		apiPrice: { type: String, default: "" },
		resellerPrice: { type: String, default: "" },
		standalonePrice: { type: String, default: "" },
		topuserPrice: { type: String, default: "" },
		biller: { type: ObjectId, ref: "Biller" },
		dataplan: { type: ObjectId, ref: "DataBundle" },
		category: { type: ObjectId, ref: "Category" },
	},
	{ timestamps: true }
);

export default mongoose.model("DataPrice", DataPriceSchema);
