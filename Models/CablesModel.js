import mongoose from "mongoose";

const { ObjectId } = mongoose.Types;

const CablesSchema = new mongoose.Schema(
	{
		name: { type: String, required: true, unique: true },
		image: {
			type: ObjectId,
			ref: "Content",
			autopopulate: { select: "url type format name" },
		},
		category: { type: ObjectId, ref: "Category", required: true },
	},
	{ timestamps: true }
);

export default mongoose.model("Cables", CablesSchema);
