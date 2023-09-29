import mongoose from "mongoose";
import autopopulate from "mongoose-autopopulate";

mongoose.plugin(autopopulate);
const { ObjectId } = mongoose.Types;

const CgWalletSchema = new mongoose.Schema(
	{
		amount: { type: Number, required: true },
		volume: { type: Number, required: true },
		size: { type: String, required: true },
		enabler: { type: String, default: "enable" },
		category: { type: ObjectId, ref: "Category", autopopulate:{select:"name categoryId"} },
		network: { type: ObjectId, ref: "Network", autopopulate:{select:"name image"} },
	},
	{ timestamps: true }
);

export default mongoose.model("CgWallet", CgWalletSchema);
