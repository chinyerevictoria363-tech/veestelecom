import mongoose from "mongoose";

const { ObjectId } = mongoose.Types;

const SliderSchema = new mongoose.Schema(
	{
		title: {
			type: String,
			required: true,
		},
		description: {
			type: String,
			default: "",
		},
		image: {
			type: ObjectId,
			ref: "Content",
			autopopulate: { select: "url type format name" },
		},
		enabler: {
			type: String,
			default: "enable",
		},
		linkURL: {
			type: String,
			default: "",
		},
	},
	{ timestamps: true }
);

export default mongoose.model("Slider", SliderSchema);
