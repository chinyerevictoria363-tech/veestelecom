import mongoose from "mongoose";

const FaqSchema = new mongoose.Schema(
	{
		details: {
			type: String,
			required: true,
			trim: true,
		},
		summary: {
			type: String,
			required: true,
			trim: true,
		},
		type: {
			type: String,
			default: "faq",
		},
	},
	{ timestamps: true }
);

export default mongoose.model("Faq", FaqSchema);
