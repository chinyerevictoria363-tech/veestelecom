import mongoose from "mongoose";

const { ObjectId } = mongoose.Types;

const ElectricitySchema = new mongoose.Schema(
	{
		disco: { type: String, required: true, unique: true },
		fullname: { type: String, required: true },
		image: {
			type: ObjectId,
			ref: "Content",
			autopopulate: { select: "url type format name" },
		},
		enabler: { type: String, default: "enable" },
		category: { type: ObjectId, ref: "Category", required: true },
	},
	{ timestamps: true }
);

export default mongoose.model("Electricity", ElectricitySchema);
