import mongoose from "mongoose";
import slug from "mongoose-slug-updater";
import autopopulate from "mongoose-autopopulate";

mongoose.plugin(autopopulate);
mongoose.plugin(slug);
const { ObjectId } = mongoose.Types;

const ProductSchema = new mongoose.Schema(
	{
		name: {
			type: String,
			trim: true,
			required: true,
		},
		slug: {
			type: String,
			slug: "name",
			unique: true,
			slugPaddingSize: 7,
		},
		enabler: { type: String, default: "enable" },
		subCategory: {
			type: [
				{
					type: ObjectId,
					ref: "Category",
					// autopopulate: { select: "name" },
				},
			],
		},
	},
	{ timestamps: true }
);

export default mongoose.model("Product", ProductSchema);
