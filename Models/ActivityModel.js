import mongoose from "mongoose";
import paginator from "mongoose-paginate-v2";

mongoose.plugin(paginator);
const { ObjectId } = mongoose.Types;

const ActivitySchema = new mongoose.Schema(
	{
		user: {
			type: ObjectId,
			ref: "User",
			index: true,
		},
		message: {
			type: String,
			required: true,
		},
		domain: { type: String, default: "live" },
		reference: { type: ObjectId, refPath: "IdPath" },
		IdPath: { type: String, default: "DataPlan" },
		title: { type: String, default: "" },
		deviceProperties: { type: Object, default: null },
		data: { type: Object, default: null },
		isAdmin: { type: Boolean, default: true, index: true },
	},
	{ timestamps: true }
);

export default mongoose.model("Activity", ActivitySchema);
