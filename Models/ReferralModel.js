import mongoose from "mongoose";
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
		},
	},
	{ timestamps: true }
);

export default mongoose.model("Referral", ReferralSchema);
