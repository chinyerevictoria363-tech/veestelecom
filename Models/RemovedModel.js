import mongoose from "mongoose";

const RemovedSchema = new mongoose.Schema(
	{
		bonusHistory: {
			type: Array,
			default: [],
		},
		removedHistory: {
			type: Number,
			default: 0,
		},
	},
	{ timestamps: true }
);

export default mongoose.model("Removed", RemovedSchema);
