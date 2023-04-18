import mongoose from "mongoose";

const { ObjectId } = mongoose.Types;

const NetworkSchema = new mongoose.Schema(
	{
		name: { type: String, required: true, unique: true },
		image: {
			type: ObjectId,
			ref: "Content",
			autopopulate: { select: "url type format name" },
		},
	},
	{ timestamps: true }
);

export default mongoose.model("Network", NetworkSchema);
