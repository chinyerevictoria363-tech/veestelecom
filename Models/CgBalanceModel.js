import mongoose from "mongoose";
import autopopulate from "mongoose-autopopulate";

mongoose.plugin(autopopulate);
const { ObjectId } = mongoose.Types;

const CgBalanceSchema = new mongoose.Schema(
	{
		volume: { type: Number },
		category: {
			type: ObjectId,
			ref: "Category",
			autopopulate: { select: "name categoryId" },
		},
		network: {
			type: ObjectId,
			ref: "Network",
			autopopulate: { select: "name image" },
		},
		user: { type: ObjectId, ref: "User" },
		size: { type: String, default: "GB" },
	},
	{ timestamps: true }
);

export default mongoose.model("CgBalance", CgBalanceSchema);
