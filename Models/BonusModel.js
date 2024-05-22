import mongoose from "mongoose";
import paginator from "mongoose-paginate-v2";

mongoose.plugin(paginator);
const { ObjectId } = mongoose.Schema;

const BonusSchema = new mongoose.Schema(
	{
		user: { type: ObjectId, ref: "User" },
		recipients: {
			type: [
				{
					type: ObjectId,
					ref: "User",
				},
			],
		},
		title: { type: String, required: true },
		amount: { type: Number, required: true },
		description: { type: String, default: "" },
		type: { type: String, default: "credit", index: true },
		domain: { type: String, default: "live" },
		channel: { type: String, default: "auth" },
		category: { type: String, default: "all" },
		deviceProperties: { type: Object, default: null },
		authorizer: { type: ObjectId, ref: "User" },
	},
	{ timestamps: true }
);

export default mongoose.model("Bonus", BonusSchema);
