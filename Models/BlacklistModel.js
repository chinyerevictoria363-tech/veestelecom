import mongoose from "mongoose";
import paginator from "mongoose-paginate-v2";

mongoose.plugin(paginator);
const { ObjectId } = mongoose.Schema;

const BlacklistSchema = new mongoose.Schema(
	{
		reference: {
			type: String,
			required: true,
			trim: true,
			unique: true,
		},
		type: {
			type: String,
			required: true,
			trim: true,
			index: true,
		},
		user: {
			type: ObjectId,
			ref: "User",
		},
		updatedUser: {
			type: ObjectId,
			ref: "User",
		},
	},
	{ timestamps: true }
);

export default mongoose.model("Blacklist", BlacklistSchema);
