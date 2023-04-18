import mongoose from "mongoose";

const { ObjectId } = mongoose.Types;

const ActivitySchema = new mongoose.Schema(
	{
		user: {
			type: ObjectId,
			ref: "User",
		},
		message: {
			type: String,
			required: true,
		},
		domain: { type: String, default: "live" },
		reference: { type: ObjectId, refPath: "IdPath" },
		IdPath: { type: String, default: "DataPlan" },
		data: { type: Object, default: null },
	},
	{ timestamps: true }
);

export default mongoose.model("Activity", ActivitySchema);
