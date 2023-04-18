import mongoose from "mongoose";
import slug from "mongoose-slug-updater";

mongoose.plugin(slug);
const { ObjectId } = mongoose.Types;

const CategorySchema = new mongoose.Schema(
	{
		name: {
			type: String,
			trim: true,
			required: true,
			unique: true,
		},
		categoryId: {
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
		enabler: { type: String, default: "enable" },
		product: { type: ObjectId, ref: "Product", required: true },
		biller: { type: ObjectId, ref: "Biller" },
		billerList: { type: [{ type: ObjectId, ref: "Biller" }] },
	},
	{ timestamps: true }
);

export default mongoose.model("Category", CategorySchema);
