import mongoose from "mongoose";
import autopopulate from "mongoose-autopopulate";

mongoose.plugin(autopopulate);
const { ObjectId } = mongoose.Types;

const ServiceIconSchema = new mongoose.Schema(
	{
		title: {
			type: String,
			required: true,
			trim: true,
		},
		image: {
			type: ObjectId,
			ref: "Content",
			autopopulate: { select: "url type format name" },
		},
		navigationTitle: {
			type: String,
			required: true,
			trim: true,
		},
		webNavigationTitle: {
			type: String,
			required: true,
			trim: true,
		},
	},
	{ timestamps: true }
);

export default mongoose.model("ServiceIcon", ServiceIconSchema);
