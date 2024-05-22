import mongoose from "mongoose";
import paginator from "mongoose-paginate-v2";

mongoose.plugin(paginator);
const { ObjectId } = mongoose.Schema;

const ReferralSchema = new mongoose.Schema(
	{
		user: {
			type: ObjectId,
			ref: "User",
			unique: true,
		},
		referee: {
			type: ObjectId,
			ref: "User",
			index: true,
		},
	},
	{ timestamps: true }
);

export default mongoose.model("Referral", ReferralSchema);
