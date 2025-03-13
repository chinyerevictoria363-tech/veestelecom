import mongoose from "mongoose";
import slug from "mongoose-slug-updater";

mongoose.plugin(slug);

const BillerSchema = new mongoose.Schema(
	{
		name: {
			type: String,
			trim: true,
			required: true,
			unique: true,
		},
		billerId: {
			type: String,
			trim: true,
			required: true,
			unique: true,
		},
		slug: {
			type: String,
			slug: "name",
			unique: true,
			slugPaddingSize: 7,
		},
		apiKey: { type: String, default: "" },
		secondApiKey: { type: String, default: "" },
		thirdApiKey: { type: String, default: "" },
		email: { type: String, default: "" },
		password: { type: String, default: "" },
		token: { type: String },
	},
	{ timestamps: true }
);

export default mongoose.model("Biller", BillerSchema);
